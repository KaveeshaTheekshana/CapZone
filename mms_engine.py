#!/usr/bin/env python3
"""
KaveezCloud / CapZone Studio - 2-Stage Speech & Sinhala Orthography Engine

Stage 1 (Speech Recognition - Streaming Silero VAD + Language-Aware Decoding):
  - Isolates true human speech (skipping BGM/music/silence across 3-hour films in < 50 MB RAM).
  - Routes Sinhala/Bilingual dialogue -> Wav2Vec2-Sinhala ONNX + English consonant-skeleton resolver.
  - Routes Tamil / Hindi / Telugu / Malayalam / Foreign films -> multilingual speech-to-English
    translation (eliminating false Sinhala gibberish on Tamil/Hindi films).
  - Strictly filters low-confidence & repetitive segments so words are never invented from noise.

Stage 2 (Sinhala Correction & Orthography - Peak-Memory-Isolated Subprocess):
  - Translates foreign/English dialogue segments into accurate Sinhala while preserving technical terms.
  - Validates Sinhala Unicode akshara / pillam sequences & dictionary orthography without adding filler.
  - Emits synchronized word blocks plus full Unicode Sinhala & English SRT tracks.
"""

import ctypes
from difflib import SequenceMatcher
import gc
import json
import os
import queue
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
import warnings

os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
os.environ.setdefault("MALLOC_ARENA_MAX", "2")
os.environ.setdefault("OMP_NUM_THREADS", "2")
warnings.filterwarnings("ignore")

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
W2V_SI_REPO = "janiduchamika/wav2vec2-xls-r-300m-sinhala-general-185k"
W2V_ONNX_DIR = os.path.join(BASE_DIR, "models", "w2v_si_onnx")
W2V_ONNX_FILE = os.path.join(W2V_ONNX_DIR, "model_int8.onnx")
SINHASPEECH_CT2_DIR = os.path.join(BASE_DIR, "models", "sinhaspeech_small_int8")

WHISPER_EN_REPO = "Systran/faster-whisper-base.en"
WHISPER_BASE_REPO = "Systran/faster-whisper-base"
WHISPER_SMALL_REPO = "Systran/faster-whisper-small"
NLLB_CT2_REPO = "JustFrederik/nllb-200-distilled-600M-ct2-int8"
NLLB_TOK_REPO = "facebook/nllb-200-distilled-600M"

SI_DICT_PATH = os.path.join(BASE_DIR, "dicts", "si_full.txt")
EN_DICT_PATH = os.path.join(BASE_DIR, "dicts", "en_50k.txt")

SAMPLE_RATE = 16000
VAD_FRAME_MS = 20
VAD_FRAME_SAMPLES = int(SAMPLE_RATE * VAD_FRAME_MS / 1000)
CPU_THREADS = min(4, max(2, (os.cpu_count() or 2) // 2))

# Spoken English loanwords/slang commonly heard inside Sinhala dialogue that stay in English
SINHALA_TO_ENGLISH_PHRASES = [
    (r"(?:නිව්|නිවු|නියු|නෙව්|news)[\s\u200D]*ස(?:ි|ා|ී|ාඉ|ායි)?(?:ග්|ක්|ග|ක)?ම[ාය]?|නව\s+සංගම", "new sigma"),
    (r"(?:නිව්|නිවු|නියු|නෙව්)[\s\u200D]*සා?[ඉය]ි?(?:ග්|ක්|ග|ක)?ම[ාය]?", "new sigma"),
    (r"යූ\s*ටියුබ්\s+චැනල්|යූටියුබ්\s+චනල", "YouTube channel"),
    (r"සැබසකා\s*රැබ්|සබ්ස්ක්‍රයිබ්|සබ්ස්ක්‍රයිප්", "subscribe"),
    (r"යූ\s*ටියුබ්|යූටියුබ්", "YouTube"),
    (r"ෆේස්\s*බුක්|ෆේස්බුක්", "Facebook"),
    (r"ටික්\s*ටොක්|ටික්ටොක්", "TikTok"),
    (r"වට්ස්\s*ඇප්|වට්සැප්", "WhatsApp"),
    (r"ඉන්ස්ටග්‍රෑම්", "Instagram"),
    (r"ඩවුන්\s*ලෝඩ්|ඩවුන්ලෝඩ්", "download"),
    (r"අප්\s*ලෝඩ්|අප්ලෝඩ්", "upload"),
    (r"අප්\s*ඩේට්|අප්ඩේට්|අප්ටේට්", "update"),
    (r"සොෆ්ට්\s*වෙයාර්?|සොෆ්ට්වෙයා", "software"),
    (r"ස්ටුඩියෝ|ස්ටුටියෝ", "studio"),
    (r"සිග්මා|සා?[ඉය]ි?(?:ග්|ක්|ග|ක)?ම[ාය]?", "sigma"),
    (r"කැප්\s*සෝන්|කැප්සෝන්", "CapZone"),
    (r"කැප්\s*කට්|කැප්කට්", "CapCut"),
    (r"ස්කූල්", "school"),
]

PROTECTED_ENGLISH_TERMS = [
    "CapZone", "KaveezCloud", "YouTube", "Facebook", "TikTok", "WhatsApp", "Instagram",
    "new sigma", "sigma", "software", "download", "upload", "subscribe", "video", "studio",
]

VALID_1CHAR_SI = {"ඒ", "ඕ", "ද", "ම", "ය", "ව", "ල"}

EXTRA_SI_CORE_WORDS = {
    "ආයුබෝවන්": 55000, "යාළුවනේ": 45000, "යාලුවනේ": 45000, "යාළුවන්": 40000,
    "ඔයාලට": 45000, "ඔයාලා": 45000, "ඔයා": 55000, "ඔය": 35000, "අලුත්ම": 35000,
    "බලන්න": 40000, "කරන්න": 45000, "යනවා": 40000, "යන්නේ": 42000, "එනවා": 35000,
    "එන්නේ": 35000, "වෙනවා": 40000, "තියෙනවා": 40000, "ගන්නවා": 30000,
    "ලස්සනයි": 35000, "හොඳයි": 40000, "චිත්‍රපටිය": 30000, "උපසිරැසි": 30000,
    "වීඩියෝ": 35000, "වීඩියෝව": 25000, "ඉස්කෝලේ": 30000, "හැමෝටම": 35000,
    "පුළුවන්": 40000, "දන්නවා": 35000, "කියන්නේ": 35000, "ගොඩක්": 40000,
    "කොහොමද": 40000, "කොහෙද": 45000, "කොහේද": 45000, "කොහේ": 35000, "මෙතන": 25000,
    "වැඩසටහන": 32000, "වැඩසටහන්": 32000, "වැඩසටහනක්": 32000,
    "මොකද": 40000, "මොකක්ද": 40000, "නැහැ": 45000, "නෑ": 45000, "ඔව්": 40000, "හරි": 45000,
    "ගෙදර": 45000, "පාසල": 30000, "රට": 35000, "ගම": 30000, "අම්මා": 40000, "තාත්තා": 40000,
    "මල්ලි": 30000, "අයියා": 30000, "අක්කා": 30000, "නංගි": 30000, "ලෝකය": 30000, "වතුර": 30000, "දවස": 40000,
    "මේක": 60000, "තමයි": 50000, "අලුත්": 40000, "අද": 55000, "හෙට": 35000, "ඊයේ": 35000,
    "මම": 60000, "එක": 55000, "එකක්": 40000, "එකේ": 40000, "එකට": 40000,
    "ගැන": 45000, "නිසා": 40000, "වගේ": 45000, "ඔබ": 40000, "අපි": 50000,
    "ඔයාලත්": 40000, "නැතුව": 40000, "දෙන්නම": 35000, "දුවයි": 30000, "පුතයි": 30000,
    "ඉංග්‍රීසි": 40000, "විෂයට": 32000, "විෂය": 35000, "පන්තිය": 35000, "මහගෙදර": 28000,
    "කියලා": 48000, "ඒක": 50000, "මේ": 55000, "එන්න": 45000, "ඉන්න": 45000,
    "වෙලා": 42000, "කරලා": 42000, "බලලා": 35000, "දීලා": 38000, "ගෙන": 38000,
    "ගියා": 42000, "ආවා": 40000, "හිටියා": 36000, "ඕනේ": 45000, "ඕන": 45000,
    "එපා": 42000, "දැන්": 50000, "තාම": 38000, "විතරයි": 38000, "හින්දා": 40000,
    "එක්ක": 45000, "පස්සේ": 40000, "කලින්": 40000, "ටිකක්": 38000, "හරියට": 38000,
    "ඇත්තටම": 38000, "පළවෙනි": 35000, "පොලිසියට": 30000, "බය": 35000,
    "ආරච්චි": 28000, "සූරියආරච්චි": 28000, "සුසන්ත": 30000, "මහගෙදරේ": 28000,
}

SI_PRODUCTIVE_SUFFIXES = (
    "වලට", "වලින්", "වල", "කින්", "ගේ", "නේ", "න්නේ", "න්න", "නවා",
    "ක්", "ත්", "ද", "ම", "ට", "ක", "ව", "යි", "ය", "ල", "න්"
)

COMMON_EN_NOISE_STOPWORDS = {
    "a", "i", "to", "it", "on", "at", "in", "is", "be", "of", "or",
    "the", "my", "you", "we", "me", "he", "no", "so", "by", "as",
    "may", "can", "and", "are", "was", "for", "an", "do", "go", "oh",
    "win", "see", "say", "tea", "man", "son", "sun", "igor", "ten",
}

SI_TO_LATIN_CONS = {
    "ක": "k", "ඛ": "k", "ග": "k", "ඝ": "k", "ඟ": "k",
    "ච": "j", "ඡ": "j", "ජ": "j", "ඣ": "j",
    "ට": "t", "ඨ": "t", "ඩ": "t", "ඪ": "t", "ඬ": "t",
    "ත": "t", "ථ": "t", "ද": "t", "ධ": "t", "ඳ": "t",
    "න": "n", "ණ": "n", "ඤ": "n",
    "ප": "p", "ඵ": "p", "බ": "b", "භ": "b", "ඹ": "b", "ම": "m",
    "ය": "y", "ර": "r", "ල": "l", "ළ": "l", "ව": "b", "ෆ": "f",
    "ස": "s", "ශ": "s", "ෂ": "s", "හ": "h",
}

SI_PHONETIC_TRANS = str.maketrans({
    "ඛ": "ක", "ඝ": "ග", "ඟ": "ග", "ඡ": "ච", "ඣ": "ජ", "ඤ": "න",
    "ඨ": "ට", "ඪ": "ඩ", "ඬ": "ඩ", "ථ": "ත", "ධ": "ද", "ඳ": "ද",
    "ඵ": "ප", "භ": "බ", "ඹ": "බ", "ණ": "න", "ළ": "ල", "ශ": "ස", "ෂ": "ස",
    "ආ": "අ", "ඈ": "ඇ", "ඊ": "ඉ", "ඌ": "උ", "ඒ": "එ", "ඕ": "ඔ",
    "ී": "ි", "ූ": "ු", "ෑ": "ැ", "ේ": "ෙ", "ෝ": "ො", "ෞ": "ො",
})

SI_LATIN_ONSET = {
    "ක": "kg", "ඛ": "kg", "ග": "kg", "ඝ": "kg", "ඟ": "kg",
    "ච": "cj", "ඡ": "cj", "ජ": "cj", "ඣ": "cj",
    "ට": "td", "ඨ": "td", "ඩ": "td", "ඪ": "td", "ත": "td", "ථ": "td", "ද": "td", "ධ": "td",
    "න": "nm", "ණ": "nm", "ම": "mn", "ඹ": "mbp",
    "ප": "pbf", "ඵ": "pbf", "බ": "pbf", "භ": "pbf", "ෆ": "fph",
    "ය": "y", "ර": "r", "ල": "lr", "ළ": "lr", "ව": "vw",
    "ස": "scz", "ශ": "scz", "ෂ": "scz", "හ": "haeiou",
    "අ": "aeiou", "ආ": "aeiou", "ඇ": "ae", "ඈ": "ae", "ඉ": "iey", "ඊ": "iey",
    "උ": "uo", "ඌ": "uo", "එ": "ea", "ඒ": "ea", "ඔ": "ou", "ඕ": "ou",
}

ISO_STREAM_LANG_MAP = {
    "tam": "ta", "ta": "ta",
    "sin": "si", "si": "si",
    "eng": "en", "en": "en",
    "hin": "hi", "hi": "hi",
    "tel": "te", "te": "te",
    "mal": "ml", "ml": "ml",
    "kan": "kn", "kn": "kn",
    "kor": "ko", "ko": "ko",
    "jpn": "ja", "ja": "ja",
    "chi": "zh", "zho": "zh", "zh": "zh",
    "spa": "es", "es": "es",
    "fra": "fr", "fre": "fr", "fr": "fr",
    "deu": "de", "ger": "de", "de": "de",
    "ara": "ar", "ar": "ar",
    "rus": "ru", "ru": "ru",
    "ben": "bn", "bn": "bn",
}

HALLUCINATION_RE = re.compile(
    r"^(?:"
    r"thank\s*you(?:\s+(?:very\s+much\s+)?for\s+(?:watching|listening))?|"
    r"thanks\s+for\s+(?:watching|listening)|"
    r"please\s+subscribe(?:\s+to\s+our\s+channel)?|"
    r"subtitles?\s+by\b.*|"
    r"captioned\s+by\b.*|"
    r"transcribed\s+by\b.*|"
    r"amara\.org\b.*|"
    r"all\s+rights\s+reserved|"
    r"music\s+playing|"
    r"applause|"
    r"bye+[\s!\.]*"
    r")[\.!?,]*$",
    flags=re.IGNORECASE,
)

SYMS_REMOVE_RE = re.compile(
    r"[★☆♪♫♬♩•∙‣◦●○◆◇■□¤¶§†‡※✓✔✕✖❌✅“”\"~^`_*#<>|{}\[\]()\\/=+@$%&\u2013\u2014\u2015\u2026\uFFFD]"
)
INVISIBLE_ZW_RE = re.compile(r"[\u200B\u200C\u200E\u200F\uFEFF]")
EMOJI_RE = re.compile(r"[\U00010000-\U0010FFFF\u2600-\u27BF\uFE0F]", flags=re.UNICODE)


def log_step(msg):
    print(msg, file=sys.stderr, flush=True)


def release_memory():
    gc.collect()
    if os.name != "nt":
        try:
            ctypes.CDLL("libc.so.6").malloc_trim(0)
        except Exception:
            pass


def is_sinhala_code(lang_code):
    tl = str(lang_code or "").lower().strip()
    return tl in ("sinhala", "si") or tl.startswith("si-") or "sinhala" in tl


def format_srt_time(seconds):
    seconds = max(0.0, float(seconds))
    total_ms = int(round(seconds * 1000.0))
    hrs = total_ms // 3600000
    mins = (total_ms % 3600000) // 60000
    secs = (total_ms % 60000) // 1000
    ms = total_ms % 1000
    return f"{hrs:02d}:{mins:02d}:{secs:02d},{ms:03d}"


def resolve_ffmpeg_candidates(ffmpeg_cmd="ffmpeg"):
    candidates = []
    if ffmpeg_cmd and ffmpeg_cmd != "ffmpeg" and os.path.exists(ffmpeg_cmd):
        candidates.append(ffmpeg_cmd)
    bin_names = ["ffmpeg.exe", "ffmpeg"] if os.name == "nt" else ["ffmpeg", "ffmpeg.exe"]
    for b_name in bin_names:
        for base_dir in (BASE_DIR, os.path.dirname(BASE_DIR)):
            p = os.path.join(base_dir, "node_modules", "ffmpeg-static", b_name)
            if os.path.exists(p):
                candidates.append(p)
    candidates.append("ffmpeg")
    return candidates


def probe_stream_language(media_path, ffmpeg_cmd="ffmpeg"):
    """Detect container audio track language tag (e.g. 'tam' -> 'ta') using ffmpeg stderr."""
    for ff in resolve_ffmpeg_candidates(ffmpeg_cmd):
        try:
            p = subprocess.run([ff, "-hide_banner", "-i", media_path], capture_output=True, text=True, timeout=15)
            info = (p.stderr or "") + "\n" + (p.stdout or "")
            m = re.search(r"Stream\s+#\d+:\d+[^:\n]*\(([a-zA-Z]{2,3})\)[^:\n]*:\s*Audio:", info, re.IGNORECASE)
            if m:
                tag = m.group(1).lower().strip()
                if tag in ISO_STREAM_LANG_MAP:
                    return ISO_STREAM_LANG_MAP[tag]
            break
        except Exception:
            continue
    return ""


def extract_pcm_wav(media_path, out_wav_path, ffmpeg_cmd="ffmpeg"):
    """Decode any video/audio stream once into clean 16kHz mono s16le WAV."""
    last_err = None
    for ff in resolve_ffmpeg_candidates(ffmpeg_cmd):
        try:
            subprocess.check_call(
                [ff, "-y", "-nostdin", "-threads", "0", "-i", media_path,
                 "-vn", "-ac", "1", "-ar", str(SAMPLE_RATE), "-c:a", "pcm_s16le", out_wav_path],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            if os.path.exists(out_wav_path) and os.path.getsize(out_wav_path) > 44:
                return out_wav_path
        except Exception as exc:
            last_err = exc
    raise RuntimeError(f"Audio extraction failed: {last_err}")


def read_wav_slice(wav_path, start_sec, end_sec):
    """Stream float32 normalized slice [start_sec, end_sec] from 16kHz PCM WAV."""
    import numpy as np
    with open(wav_path, "rb") as f:
        f.seek(0, os.SEEK_END)
        total_bytes = max(0, f.tell() - 44)
        start_smp = max(0, int(round(start_sec * SAMPLE_RATE)))
        end_smp = min(total_bytes // 2, int(round(end_sec * SAMPLE_RATE)))
        if end_smp <= start_smp:
            return np.zeros(0, dtype=np.float32)
        f.seek(44 + start_smp * 2)
        raw = f.read((end_smp - start_smp) * 2)
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0


def pack_windows(windows, max_win_sec=26.0, merge_gap_sec=1.65):
    """Pack sparse dialogue windows into longer context chunks (up to 26s) for 4x faster speech decoding."""
    if not windows:
        return []
    packed = []
    for s, e in windows:
        if packed and (s - packed[-1][1]) <= merge_gap_sec and (e - packed[-1][0]) <= max_win_sec:
            packed[-1][1] = max(packed[-1][1], e)
        else:
            cur = s
            while (e - cur) > max_win_sec:
                packed.append([cur, cur + max_win_sec])
                cur += max_win_sec - 0.25
            packed.append([cur, e])
    return packed


def scan_silero_windows(wav_path, max_win_sec=16.0, merge_gap_sec=0.40):
    """
    Scan entire WAV (up to 3-hour films) in streaming 15-min chunks via Silero VAD
    to isolate true human speech and filter out songs/BGM/silence (< 60 MB RAM).
    """
    import numpy as np

    file_size = os.path.getsize(wav_path)
    total_samples = max(0, (file_size - 44) // 2)
    total_sec = total_samples / SAMPLE_RATE
    if total_sec < 0.25:
        return [], total_sec

    raw_spans = []
    used_silero = False
    try:
        from faster_whisper.vad import VadOptions, get_speech_timestamps
        vad_opts = VadOptions(
            threshold=0.45,
            min_speech_duration_ms=220,
            min_silence_duration_ms=340,
            speech_pad_ms=240,
        )
        chunk_samples = 900 * SAMPLE_RATE
        with open(wav_path, "rb") as f:
            f.seek(44)
            offset_sec = 0.0
            while True:
                buf = f.read(chunk_samples * 2)
                if not buf:
                    break
                arr = np.frombuffer(buf, np.int16).astype(np.float32) / 32768.0
                if len(arr) >= 512:
                    stamps = get_speech_timestamps(arr, vad_opts)
                    for st in stamps:
                        s_t = max(0.0, offset_sec + st["start"] / SAMPLE_RATE)
                        e_t = min(total_sec, offset_sec + st["end"] / SAMPLE_RATE)
                        if (e_t - s_t) >= 0.18:
                            raw_spans.append([s_t, e_t])
                offset_sec += len(arr) / SAMPLE_RATE
        used_silero = True
    except Exception:
        used_silero = False

    if not used_silero or (not raw_spans and total_sec <= 60.0):
        # Fallback streaming RMS scan if Silero unavailable or short quiet clip
        frame_rms = []
        chunk_bytes = 3000 * VAD_FRAME_SAMPLES * 2
        with open(wav_path, "rb") as f:
            f.seek(44)
            while True:
                buf = f.read(chunk_bytes)
                if not buf:
                    break
                arr = np.frombuffer(buf, np.int16).astype(np.float32)
                usable = (len(arr) // VAD_FRAME_SAMPLES) * VAD_FRAME_SAMPLES
                if usable <= 0:
                    break
                frames = arr[:usable].reshape(-1, VAD_FRAME_SAMPLES)
                frame_rms.append(np.sqrt(np.mean(frames * frames, axis=1)) / 32768.0)
        if frame_rms:
            rms_all = np.concatenate(frame_rms)
            peak_rms = float(np.percentile(rms_all, 98)) if len(rms_all) > 20 else float(np.max(rms_all))
            noise_floor = float(np.percentile(rms_all, 15)) if len(rms_all) > 20 else 0.0
            thresh = max(0.0055, noise_floor * 2.2, peak_rms * 0.09)
            active = rms_all >= thresh
            in_seg = False
            seg_start = 0
            for idx, flag in enumerate(active):
                if flag and not in_seg:
                    in_seg = True
                    seg_start = idx
                elif not flag and in_seg:
                    in_seg = False
                    s_t = max(0.0, seg_start * VAD_FRAME_MS / 1000.0 - 0.2)
                    e_t = min(total_sec, idx * VAD_FRAME_MS / 1000.0 + 0.2)
                    if (e_t - s_t) >= 0.20:
                        raw_spans.append([s_t, e_t])
            if in_seg:
                raw_spans.append([max(0.0, seg_start * VAD_FRAME_MS / 1000.0 - 0.2), total_sec])

    if not raw_spans:
        return [], total_sec

    merged = []
    for s, e in raw_spans:
        if merged and (s - merged[-1][1]) <= merge_gap_sec and (e - merged[-1][0]) <= max_win_sec:
            merged[-1][1] = max(merged[-1][1], e)
        else:
            cur = s
            while (e - cur) > max_win_sec:
                merged.append([cur, cur + max_win_sec])
                cur += max_win_sec - 0.25
            merged.append([cur, e])
    return merged, total_sec


def sinhala_phonetic_key(word):
    """Fold Sinhala aspirates, sibilants, nasals, and long/short vowels into a canonical key."""
    s = word.replace("\u200D", "").translate(SI_PHONETIC_TRANS)
    s = re.sub(r"[\u0DCF\u0DD0\u0DD1\u0DDF\u0DF2\u0DF3]", "", s)
    s = re.sub(r"\u0DCA+", "\u0DCA", s)
    return s


def sinhala_consonant_skeleton(word):
    """Pure consonant + leading-vowel skeleton ignoring Sinhala vowel signs and anusvara."""
    s = word.replace("\u200D", "").translate(SI_PHONETIC_TRANS)
    return re.sub(r"[\u0D82\u0D83\u0DCA-\u0DDF\u0DF2\u0DF3]", "", s)


def load_lexicons():
    """Load Sinhala & English word-frequency lexicons and build multi-tier phonetic repair indexes."""
    si_freq = dict(EXTRA_SI_CORE_WORDS)
    if os.path.exists(SI_DICT_PATH):
        with open(SI_DICT_PATH, encoding="utf-8", errors="ignore") as f:
            for ln in f:
                pts = ln.strip().split()
                if pts and re.fullmatch(r"[\u0D80-\u0DFF\u200D]+", pts[0]):
                    w = pts[0]
                    freq = int(pts[1]) if len(pts) > 1 and pts[1].isdigit() else 1
                    if freq < 6:
                        continue
                    if len(w) == 1 and w not in VALID_1CHAR_SI:
                        continue
                    si_freq[w] = max(si_freq.get(w, 0), freq)

    en_freq = {}
    if os.path.exists(EN_DICT_PATH):
        with open(EN_DICT_PATH, encoding="utf-8", errors="ignore") as f:
            for rank, ln in enumerate(f, 1):
                pts = ln.strip().split()
                if pts and pts[0].isalpha():
                    en_freq[pts[0].lower()] = rank

    phon_idx = {}
    for w, freq in si_freq.items():
        if freq < 6 and len(w) < 3:
            continue
        sk = sinhala_phonetic_key(w)
        if sk:
            b = phon_idx.setdefault(sk, [])
            if len(b) < 8:
                b.append((w, freq))
        ck = sinhala_consonant_skeleton(w)
        if len(ck) >= 2:
            cb = phon_idx.setdefault("C:" + ck, [])
            if len(cb) < 10:
                cb.append((w, freq))
            if freq >= 80 and len(w) >= 2:
                hb = phon_idx.setdefault("H:" + ck[0], [])
                hb.append((w, freq))
    for k in phon_idx:
        phon_idx[k].sort(key=lambda x: -x[1])
        if k.startswith("H:") and len(phon_idx[k]) > 180:
            phon_idx[k] = phon_idx[k][:180]

    return si_freq, en_freq, phon_idx


def clean_sinhala_akshara_rules(text):
    """Fix impossible Sinhala alphabet/pillam combinations while preserving valid ligatures."""
    if not text:
        return ""
    s = INVISIBLE_ZW_RE.sub("", text.strip())
    s = re.sub(r"\u0DCA\s+\u200D([රය])", "\u0DCA\u200D\\1", s)
    s = re.sub(r"\u0DCA\s+([රය])(?=[ාැෑිීුූෙේොෝ])", "\u0DCA\u200D\\1", s)
    s = re.sub(r"(?<!\u0DCA)\u200D", "", s)
    s = re.sub(r"\u0DCA{2,}", "\u0DCA", s)
    s = re.sub(r"([\u0DCF-\u0DDF\u0DF2\u0DF3])\1+", r"\1", s)
    s = re.sub(r"(^|\s)[\u0DCA-\u0DDF\u0DF2\u0DF3\u0D82\u0D83]+", r"\1", s)
    s = re.sub(r"([\u0DD2-\u0DD6])[\u0DD8-\u0DDF]+", r"\1", s)
    s = re.sub(r"([ක-ෆ])\1{2,}", r"\1", s)
    s = re.sub(r"(?<![A-Za-z\u0D80-\u0DFF])ඉග(?:්\u200D?ර|\u0DD2ර|\u0DD3ර|\u0DCAර)[\u0DD2\u0DD3]?ස[\u0DD2\u0DD3\u0DCA]?(?![A-Za-z\u0D80-\u0DFF])", "ඉංග්‍රීසි", s)
    return re.sub(r"\s+", " ", s).strip()


def sanitize_caption_text(text, language="Sinhala"):
    if not text or not isinstance(text, str):
        return ""
    s = EMOJI_RE.sub("", INVISIBLE_ZW_RE.sub("", text.strip()))
    s = re.sub(r"<[^>]+>", " ", s)
    s = re.sub(r"\[(?:music|laughter|applause|sound|sfx|noise|silence)[^\]]*\]", "", s, flags=re.IGNORECASE)
    s = re.sub(r"\((?:music|laughter|applause|sound|sfx|noise|silence)[^)]*\)", "", s, flags=re.IGNORECASE)
    s = re.sub(r"\b\d{1,2}:\d{2}(?::\d{2})?(?:[.,:]\d{1,3})?\b", "", s)
    s = SYMS_REMOVE_RE.sub(" ", s)

    if is_sinhala_code(language):
        s = clean_sinhala_akshara_rules(s)
        s = re.sub(r"[^A-Za-z0-9\u0D80-\u0DFF\u200D\s'\-?!.,]", " ", s)
        s = re.sub(r"([A-Za-z0-9])([\u0D80-\u0DFF])", r"\1 \2", s)
        s = re.sub(r"([\u0D80-\u0DFF]+)[a-zA-Z]+", r"\1", s)
        s = re.sub(r"[\-\s'\u200D]+$", "", s)
        s = re.sub(r"^[\-\s'.,?!]+", "", s)
    else:
        s = re.sub(r"[^A-Za-z0-9\s\u0D80-\u0DFF\u0B80-\u0BFF'\-\?!.,]", " ", s)
        s = re.sub(r"[.,:;!?\-\s]+$", "", s)
    return re.sub(r"\s+", " ", s).strip()


def is_valid_sinhala_word(word, si_freq):
    clean_w = word.strip(".,?!'\"")
    if not clean_w:
        return False
    if len(clean_w) == 1 and clean_w not in VALID_1CHAR_SI:
        return False
    if clean_w in si_freq:
        return True
    for suf in SI_PRODUCTIVE_SUFFIXES:
        if len(clean_w) > len(suf) + 1 and clean_w.endswith(suf):
            stem = clean_w[:-len(suf)]
            if (stem in si_freq or (stem + "්") in si_freq
                    or (stem + "ා") in si_freq or (stem + "ේ") in si_freq):
                return True
    return False


def repair_sinhala_word(word, si_freq, phon_idx, strict_match=True):
    """
    Correct genuine CTC Sinhala spelling errors conservatively so rare spoken words/names
    matching audio are never swapped for unrelated dictionary words.
    """
    clean_w = word.strip(".,?!'\"")
    if not clean_w or is_valid_sinhala_word(clean_w, si_freq):
        return clean_w, True
    if not re.search(r"[\u0D80-\u0DFF]", clean_w):
        return clean_w, False

    sk = sinhala_phonetic_key(clean_w)
    ck = sinhala_consonant_skeleton(clean_w)
    cands = []
    seen = set()
    for src_key in (sk, sk[:-1] if sk.endswith("\u0DCA") else sk + "\u0DCA", "C:" + ck):
        for cand, freq in phon_idx.get(src_key, []):
            if cand not in seen:
                seen.add(cand)
                cands.append((cand, freq, 0))
    if not strict_match and 3 <= len(clean_w) <= 10 and ck:
        for cand, freq in phon_idx.get("H:" + ck[0], []):
            if cand not in seen and abs(len(cand) - len(clean_w)) <= 1:
                seen.add(cand)
                cands.append((cand, freq, 1))

    best_w, best_score = clean_w, 0.0
    for cand, freq, tier in cands:
        cand_ck = sinhala_consonant_skeleton(cand)
        if not ck or not cand_ck or ck[0] != cand_ck[0]:
            continue
        sim = SequenceMatcher(None, clean_w, cand).ratio()
        min_req = 0.70 if tier == 0 else 0.78
        if sim >= min_req and sim > best_score:
            best_w, best_score = cand, sim
    if best_score >= 0.70:
        return best_w, True
    return clean_w, False


def en_phonetic_compatible(si_oov, en_word):
    if not si_oov or not en_word:
        return False
    ch = si_oov[0]
    allowed = SI_LATIN_ONSET.get(ch, "")
    el = en_word.lower()
    if not allowed:
        return True
    return (el[0] in allowed) or (el[:2] in ("sc", "sk", "st", "sp") and ch in ("ස", "ශ", "ෂ", "ඉ", "එ"))


def si_to_latin_consonants(si_word):
    out = []
    for c in si_word:
        if c in SI_TO_LATIN_CONS:
            ch = SI_TO_LATIN_CONS[c]
            if not out or out[-1] != ch:
                out.append(ch)
    return "".join(out)


def en_to_consonants(en_word):
    s = re.sub(r"[^a-z]", "", en_word.lower())
    s = s.replace("sch", "sk").replace("sc", "sk").replace("ck", "k").replace("qu", "k")
    s = s.replace("ph", "f").replace("sh", "s").replace("ch", "j").replace("th", "t")
    s = re.sub(r"([a-z])\1+", r"\1", s)
    out = []
    for idx, c in enumerate(s):
        if c in "aeiou":
            continue
        if c == "h" and idx > 0:
            continue
        if c in ("c", "q", "g"):
            c = "k"
        elif c in ("d", "t"):
            c = "t"
        elif c in ("v", "w"):
            c = "b"
        elif c == "z":
            c = "s"
        if not out or out[-1] != c:
            out.append(c)
    return "".join(out)


def en_phonetic_skeleton_score(si_oov, en_word, prob):
    if not si_oov or not en_word:
        return 0.0
    if not en_phonetic_compatible(si_oov, en_word):
        return 0.0
    si_c = si_to_latin_consonants(si_oov)
    en_c = en_to_consonants(en_word)
    if not si_c or not en_c:
        return prob * 0.5
    skel_sim = SequenceMatcher(None, si_c, en_c).ratio()
    return 0.65 * skel_sim + 0.35 * min(1.0, max(0.0, prob))


def apply_sinhala_loanword_english(text):
    if not text:
        return ""
    s = text
    for pat, repl in SINHALA_TO_ENGLISH_PHRASES:
        s = re.sub(pat, repl, s, flags=re.IGNORECASE)
    return re.sub(r"\s+", " ", s).strip()


def postprocess_sinhala_orthography(si_line, en_source="", si_freq=None):
    """
    Stage 2 Sinhala Orthography Cleaner:
    Fixes akshara/pillam defects, heals BPE split rakaransha/yansha ('මිත් රයා' -> 'මිත්‍රයා'),
    removes NLLB repetition loops, and guards against invented filler words.
    """
    if not si_line:
        return ""
    s = clean_sinhala_akshara_rules(si_line)
    # Remove stray translation markers / unmatched brackets
    s = re.sub(r"[\[\]{}()<>_*~`\"#]", "", s)
    s = re.sub(r"\s+([.,?!])", r"\1", s)
    toks = [t for t in s.split() if t]
    # Heal BPE-split Sinhala conjuncts (e.g. 'මිත්' + 'රයා' -> 'මිත්‍රයා', 'ප්' + 'රශ්න' -> 'ප්‍රශ්න')
    healed = []
    idx_t = 0
    while idx_t < len(toks):
        cur_t = toks[idx_t]
        if (idx_t + 1) < len(toks) and cur_t.endswith("\u0DCA"):
            nxt_t = toks[idx_t + 1]
            cur_bare = cur_t.strip(".,?!'\"")
            nxt_bare = nxt_t.strip(".,?!'\"")
            cur_is_valid = si_freq is not None and is_valid_sinhala_word(cur_bare, si_freq)
            if nxt_bare.startswith(("ර", "ය")) and (not cur_is_valid or len(cur_bare) <= 2):
                joined = cur_t + "\u200D" + nxt_t
                if cur_bare in ("මිත්", "ප්", "ක්", "ත්", "ශ්", "විශ්", "චිත්", "අප්", "ප්‍ර", "ක්‍ර", "ශ්‍ර") or (si_freq and is_valid_sinhala_word((cur_bare + "\u200D" + nxt_bare), si_freq)) or not cur_is_valid:
                    healed.append(joined)
                    idx_t += 2
                    continue
        healed.append(cur_t)
        idx_t += 1

    # Collapse 3+ consecutive duplicate words (NLLB decoding stutter)
    dedup = []
    for tok in healed:
        if len(dedup) >= 2 and dedup[-1] == tok and dedup[-2] == tok:
            continue
        dedup.append(tok)
    if en_source:
        en_cnt = max(1, len(en_source.split()))
        max_allowed = max(12, en_cnt * 4)
        if len(dedup) > max_allowed:
            dedup = dedup[:max_allowed]
    return " ".join(dedup).strip()


def is_hallucinated_segment(text, no_speech_prob=0.0, avg_logprob=0.0, compression_ratio=1.0):
    t = str(text or "").strip()
    if not t or len(re.sub(r"[^\w\u0D80-\u0DFF]", "", t)) == 0:
        return True
    if no_speech_prob > 0.68:
        return True
    if avg_logprob < -1.18:
        return True
    if compression_ratio > 2.45:
        return True
    if HALLUCINATION_RE.match(t):
        return True
    return False


def load_w2v_sinhala_onnx():
    """Load pre-exported Sinhala CTC INT8 model (~0.87s), exporting once from HF if needed."""
    import onnxruntime as ort
    from transformers import AutoProcessor

    if not os.path.exists(W2V_ONNX_FILE):
        import torch
        from onnxruntime.quantization import QuantType, quantize_dynamic
        from transformers import AutoModelForCTC

        log_step("[STEP] Stage 1 Speech setup...")
        os.makedirs(W2V_ONNX_DIR, exist_ok=True)
        proc = AutoProcessor.from_pretrained(W2V_SI_REPO)
        proc.save_pretrained(W2V_ONNX_DIR)
        mod = AutoModelForCTC.from_pretrained(W2V_SI_REPO).eval()
        fp32_tmp = W2V_ONNX_FILE + ".fp32.onnx"
        dummy = torch.randn(1, 16000, dtype=torch.float32)
        torch.onnx.export(
            mod, (dummy,), fp32_tmp,
            input_names=["input_values"], output_names=["logits"],
            dynamic_axes={"input_values": {1: "audio_len"}, "logits": {1: "seq_len"}},
            opset_version=14, dynamo=False,
        )
        quantize_dynamic(fp32_tmp, W2V_ONNX_FILE, op_types_to_quantize=["MatMul", "Gemm"], weight_type=QuantType.QUInt8)
        try:
            os.remove(fp32_tmp)
        except Exception:
            pass
        del mod
        release_memory()

    proc = AutoProcessor.from_pretrained(W2V_ONNX_DIR)
    so = ort.SessionOptions()
    so.intra_op_num_threads = CPU_THREADS
    so.inter_op_num_threads = 1
    sess = ort.InferenceSession(W2V_ONNX_FILE, so, providers=["CPUExecutionProvider"])
    return sess, proc


def decode_ctc_words_with_gaps(logits, tokenizer, win_start, win_dur):
    import numpy as np

    ids = np.argmax(logits[0], axis=-1).tolist()
    pad_id = tokenizer.pad_token_id if tokenizer.pad_token_id is not None else 0
    delim_tok = getattr(tokenizer, "word_delimiter_token", "|")
    delim_id = tokenizer.convert_tokens_to_ids(delim_tok) if delim_tok else pad_id

    if delim_id is not None and delim_id != pad_id:
        patched = list(ids)
        last_char_idx = -1
        saw_delim = False
        for idx, tid in enumerate(ids):
            if tid == delim_id:
                saw_delim = True
            elif tid != pad_id:
                if last_char_idx != -1 and not saw_delim and (idx - last_char_idx) >= 22:
                    mid = (last_char_idx + idx) // 2
                    patched[mid] = delim_id
                last_char_idx = idx
                saw_delim = False
        ids = patched

    decoded = tokenizer.decode(ids, output_word_offsets=True)
    dt = win_dur / max(1, len(ids))
    out = []
    for wo in (getattr(decoded, "word_offsets", None) or []):
        w_txt = clean_sinhala_akshara_rules(wo["word"])
        if not w_txt:
            continue
        s_t = round(win_start + wo["start_offset"] * dt, 3)
        e_t = round(max(s_t + 0.08, win_start + wo["end_offset"] * dt), 3)
        out.append({"word": w_txt, "start": s_t, "end": e_t})
    return out


def refine_sinhala_window_words(raw_words, si_freq, phon_idx):
    if not raw_words:
        return []

    merged = [dict(x) for x in raw_words]
    for _ in range(2):
        next_merged = []
        i = 0
        while i < len(merged):
            cur = dict(merged[i])
            if (i + 1) < len(merged):
                nxt = merged[i + 1]
                gap = nxt["start"] - cur["end"]
                cur_valid = is_valid_sinhala_word(cur["word"], si_freq)
                nxt_valid = is_valid_sinhala_word(nxt["word"], si_freq)
                cur_weak = (not cur_valid) or (len(cur["word"]) == 1 and cur["word"] not in VALID_1CHAR_SI)
                nxt_weak = (not nxt_valid) or (len(nxt["word"]) == 1)
                can_try_merge = (
                    (cur_weak and gap <= (0.42 if len(cur["word"]) <= 2 else 0.28))
                    or (nxt_weak and len(nxt["word"]) <= 2 and gap <= 0.32 and not (cur_valid and nxt["word"] in VALID_1CHAR_SI and len(cur["word"]) >= 2))
                )
                if can_try_merge:
                    joined_direct = cur["word"] + nxt["word"]
                    joined_rep, ok_j = repair_sinhala_word(joined_direct, si_freq, phon_idx)
                    if not ok_j and not (len(cur["word"]) == 1 and cur["word"] not in VALID_1CHAR_SI and len(nxt["word"]) > 2 and is_valid_sinhala_word(nxt["word"], si_freq)):
                        for br in ("ු", "ි", "ෙ", "ා"):
                            cand_b, ok_b = repair_sinhala_word(cur["word"] + br + nxt["word"], si_freq, phon_idx)
                            if ok_b:
                                joined_rep, ok_j = cand_b, True
                                break
                    if ok_j:
                        next_merged.append({"word": joined_rep, "start": cur["start"], "end": nxt["end"], "in_si": True})
                        i += 2
                        continue
            next_merged.append(cur)
            i += 1
        merged = next_merged

    refined = []
    for item in merged:
        w = item["word"]
        ws, we = item["start"], item["end"]
        rep_w, is_si = repair_sinhala_word(w, si_freq, phon_idx)
        if is_si:
            refined.append({"word": rep_w, "start": ws, "end": we, "in_si": True})
            continue

        did_split = False
        dur = max(0.12, we - ws)
        if len(w) >= 4:
            for k in range(1, len(w) - 1):
                left, right = w[:k], w[k:]
                if is_valid_sinhala_word(left, si_freq) and is_valid_sinhala_word(right, si_freq):
                    mid = round(ws + dur * (k / len(w)), 3)
                    refined.append({"word": left, "start": ws, "end": mid, "in_si": True})
                    refined.append({"word": right, "start": round(mid + 0.01, 3), "end": we, "in_si": True})
                    did_split = True
                    break
            if not did_split:
                for k in range(1, len(w) - 2):
                    left, right = w[:k], w[k:]
                    if right in si_freq and si_freq[right] >= 500 and len(right) >= 3:
                        mid = round(ws + dur * (k / len(w)), 3)
                        refined.append({"word": left, "start": ws, "end": mid, "in_si": False})
                        refined.append({"word": right, "start": round(mid + 0.01, 3), "end": we, "in_si": True})
                        did_split = True
                        break
        if not did_split:
            refined.append({"word": w, "start": ws, "end": we, "in_si": False})

    return refined


def transcribe_sinhala_whisper_windows(wav_path, windows):
    """
    Listen to Silero-isolated Sinhala speech slices using fine-tuned SinhaSpeech Small (CT2 INT8).
    Runs with word_timestamps=False, temperature=[0.0], & beam_size=2 to avoid memory spikes,
    fallback re-decode stalls, and silence hallucinations, releasing model RAM immediately after.
    """
    if not windows or not os.path.isfile(os.path.join(SINHASPEECH_CT2_DIR, "model.bin")):
        return {}

    from faster_whisper import WhisperModel
    wh_si_by_win = {}
    wm_si = WhisperModel(SINHASPEECH_CT2_DIR, device="cpu", compute_type="int8", cpu_threads=CPU_THREADS, local_files_only=True)
    try:
        total_w = len(windows)
        log_step(f"[STEP] Stage 1 Speech fine-pass ({total_w} Sinhala sections)...")
        for idx, (ws, we) in enumerate(windows):
            sl = read_wav_slice(wav_path, ws, we)
            if len(sl) < 1600:
                continue
            segs, _ = wm_si.transcribe(
                sl,
                language="si",
                task="transcribe",
                beam_size=2,
                best_of=1,
                temperature=[0.0],
                vad_filter=False,
                word_timestamps=False,
                condition_on_previous_text=False,
                repetition_penalty=1.20,
                no_repeat_ngram_size=3,
                no_speech_threshold=0.58,
                log_prob_threshold=-1.15,
                compression_ratio_threshold=2.2,
                max_new_tokens=min(96, max(20, int((we - ws) * 8) + 8)),
            )
            parts = []
            last_seg = ""
            for s in segs:
                raw_t = str(s.text or "").replace("\ufffd", "").strip()
                if not raw_t:
                    continue
                nsp = float(getattr(s, "no_speech_prob", 0.0) or 0.0)
                lp = float(getattr(s, "avg_logprob", 0.0) or 0.0)
                cr = float(getattr(s, "compression_ratio", 1.0) or 1.0)
                if is_hallucinated_segment(raw_t, nsp, lp, cr):
                    continue
                norm_k = raw_t.strip(".,?! ")
                if norm_k and norm_k == last_seg:
                    continue
                last_seg = norm_k
                cleaned = clean_sinhala_akshara_rules(raw_t)
                if cleaned:
                    parts.append(cleaned)
            if parts:
                wh_si_by_win[idx] = re.sub(r"\s+", " ", " ".join(parts)).strip()
            if (idx + 1) % 6 == 0 or idx + 1 == total_w:
                log_step(f"[STEP] Stage 1 Speech fine-pass {idx + 1}/{total_w}...")
    finally:
        del wm_si
        release_memory()
    return wh_si_by_win


def resolve_code_switched_english(wav_path, win_word_lists, windows, en_freq, si_freq, phon_idx, en_hints_out=None, wh_si_by_win=None):
    """Keep spoken English inside Sinhala speech verbatim without translating it to fake Sinhala."""
    need_en = False
    win_modes = []
    for w_idx, win_words in enumerate(win_word_lists):
        wh_txt = (wh_si_by_win or {}).get(w_idx, "")
        wh_has_latin = bool(re.search(r"[A-Za-z]{2,}", wh_txt))
        if not win_words:
            win_modes.append("mixed" if wh_has_latin else "empty")
            if wh_has_latin:
                need_en = True
            continue
        si_cnt = sum(1 for x in win_words if x.get("in_si"))
        oov_items = [x for x in win_words if not x.get("in_si")]
        if si_cnt == 0 and len(win_words) >= 2:
            win_modes.append("full_en")
            need_en = True
        elif oov_items or wh_has_latin:
            win_modes.append("mixed")
            need_en = True
        else:
            win_modes.append("pure_si")

    if not need_en:
        return win_word_lists, win_modes

    log_step("[STEP] Resolving bilingual English & Sinhala terms...")
    wm_en = load_whisper_cached(WHISPER_SMALL_REPO, cpu_threads=CPU_THREADS)
    try:
        for w_idx, (mode, (ws_win, we_win)) in enumerate(zip(win_modes, windows)):
            if mode == "pure_si" or mode == "empty":
                continue

            sl = read_wav_slice(wav_path, ws_win, we_win)
            segs, _ = wm_en.transcribe(
                sl, language="en", task="transcribe", beam_size=1, best_of=1, temperature=[0.0],
                vad_filter=False, word_timestamps=True, repetition_penalty=1.20, no_repeat_ngram_size=3,
                no_speech_threshold=0.72, log_prob_threshold=-0.95, compression_ratio_threshold=2.1,
                condition_on_previous_text=False, max_new_tokens=min(64, max(16, int((we_win - ws_win) * 5) + 6))
            )
            full_en_words = []
            for s in segs:
                if getattr(s, "no_speech_prob", 0.0) > 0.72:
                    continue
                for ww in (s.words or []):
                    tok = re.sub(r"[^A-Za-z0-9'\-]", "", ww.word).strip()
                    low = re.sub(r"[^a-z]", "", tok.lower())
                    prob = float(getattr(ww, "probability", 0.0) or 0.0)
                    rank = en_freq.get(low, 999999)
                    if tok and len(low) >= 2 and prob >= 0.45 and rank <= 30000 and not HALLUCINATION_RE.match(tok):
                        full_en_words.append({
                            "word": tok, "low": low, "prob": prob, "rank": rank,
                            "start": round(ws_win + ww.start, 3),
                            "end": round(max(ws_win + ww.start + 0.08, ws_win + ww.end), 3),
                        })

            if mode == "full_en" and full_en_words:
                real_tokens = [x for x in full_en_words if x["rank"] <= 25000 and x["prob"] >= 0.62]
                mean_prob = sum(x["prob"] for x in full_en_words) / len(full_en_words)
                real_ratio = len(real_tokens) / len(full_en_words)
                if mean_prob >= 0.65 and real_ratio >= 0.65 and len(real_tokens) >= 2:
                    win_word_lists[w_idx] = [{
                        "word": x["word"], "start": x["start"], "end": x["end"],
                        "in_si": False, "is_en": True,
                    } for x in full_en_words if x["prob"] >= 0.55]
                    if en_hints_out is not None:
                        en_hints_out[w_idx] = " ".join(x["word"] for x in win_word_lists[w_idx])
                    continue

            cur_list = win_word_lists[w_idx]
            new_list = []
            consumed_until = -1.0
            last_picked_low = ""
            oov_hint_words = []
            for item in cur_list:
                if item.get("in_si"):
                    new_list.append(item)
                    continue
                if consumed_until > 0:
                    ov = min(item["end"], consumed_until) - item["start"]
                    dur_it = max(0.05, item["end"] - item["start"])
                    if item["end"] <= consumed_until + 0.08 or (ov / dur_it >= 0.45) or (last_picked_low and item["start"] <= consumed_until + 0.14 and en_phonetic_skeleton_score(item["word"], last_picked_low, 0.8) >= 0.45):
                        # Drop split second half / tail of a CTC token already replaced by an overlapping English word
                        continue

                mapped_phrase = apply_sinhala_loanword_english(item["word"])
                if re.search(r"[A-Za-z]{2,}", mapped_phrase) and not re.search(r"[\u0D80-\u0DFF]", mapped_phrase):
                    new_list.append({"word": mapped_phrase, "start": item["start"], "end": item["end"], "in_si": False, "is_en": True})
                    oov_hint_words.append(mapped_phrase)
                    continue

                sp_s, sp_e = item["start"] - 0.18, item["end"] + 0.18
                overlaps = [ew for ew in full_en_words if ew["end"] >= sp_s and ew["start"] <= sp_e]
                picked = []
                for ew in overlaps:
                    low, prob, rank = ew["low"], ew["prob"], ew["rank"]
                    if rank > 25000 or not low:
                        continue
                    score = en_phonetic_skeleton_score(item["word"], low, prob)
                    if low in COMMON_EN_NOISE_STOPWORDS:
                        if prob >= 0.90 and score >= 0.80:
                            picked.append(ew)
                    elif (prob >= 0.72 and score >= 0.62) or (prob >= 0.84 and en_phonetic_compatible(item["word"], low) and rank <= 12000):
                        picked.append(ew)
                    elif prob >= 0.65 and score >= 0.56 and ew["word"] not in oov_hint_words:
                        oov_hint_words.append(ew["word"])

                if picked:
                    for ew in picked:
                        new_list.append({"word": ew["word"], "start": ew["start"], "end": ew["end"], "in_si": False, "is_en": True})
                        if ew["word"] not in oov_hint_words:
                            oov_hint_words.append(ew["word"])
                        if ew["end"] > consumed_until:
                            consumed_until = ew["end"]
                            last_picked_low = ew["low"]
                else:
                    rep, _ = repair_sinhala_word(item["word"], si_freq, phon_idx, strict_match=True)
                    new_list.append({"word": apply_sinhala_loanword_english(rep), "start": item["start"], "end": item["end"], "in_si": True})
            if en_hints_out is not None and oov_hint_words:
                en_hints_out[w_idx] = " ".join(oov_hint_words)
            win_word_lists[w_idx] = new_list
    finally:
        del wm_en
        release_memory()

    return win_word_lists, win_modes


def detect_audio_mode(wav_path, windows, stream_lang, si_freq):
    """
    Accurately route audio to:
      - ('foreign_translate', src_lang): Tamil/Hindi/Telugu/Malayalam/Korean/etc. films
      - ('english_native', 'en'): Pure English speech
      - ('sinhala_bilingual', 'si'): Sinhala or mixed Sinhala+English speech ("school යනවා")
    """
    from faster_whisper import WhisperModel

    foreign_tags = {"ta", "hi", "te", "ml", "kn", "ko", "ja", "zh", "es", "fr", "de", "ru", "ar", "bn"}
    if stream_lang in foreign_tags:
        log_step(f"[STEP] Language profile ready ({stream_lang.upper()} dialogue detected)...")
        return "foreign_translate", stream_lang

    # Pick up to 4 sample windows spread across speech timeline & build continuous probe audio
    import numpy as np
    if len(windows) <= 4:
        sample_wins = windows
    else:
        picks = [max(0, int(len(windows) * r)) for r in (0.10, 0.35, 0.60, 0.82)]
        sample_wins = [windows[min(len(windows) - 1, p)] for p in sorted(set(picks))]

    votes = {}
    wm = load_whisper_cached(WHISPER_BASE_REPO, cpu_threads=CPU_THREADS)
    try:
        chunks = []
        total_probe_s = 0.0
        for ws, we in sample_wins:
            take = min(we, ws + 6.0)
            sl = read_wav_slice(wav_path, ws, take)
            if len(sl) >= 1600:
                chunks.append(sl)
                total_probe_s += len(sl) / SAMPLE_RATE
                if total_probe_s >= 14.0:
                    break
        if chunks:
            merged_probe = np.concatenate(chunks)[:SAMPLE_RATE * 14]
            _, info_full = wm.transcribe(
                merged_probe, beam_size=1, best_of=1, temperature=[0.0],
                vad_filter=False, condition_on_previous_text=False, max_new_tokens=32
            )
            lg_f = str(getattr(info_full, "language", "") or "").lower().strip()
            pr_f = float(getattr(info_full, "language_probability", 0.0) or 0.0)
            if lg_f:
                votes[lg_f] = votes.get(lg_f, 0.0) + pr_f * 2.0
        if not votes or max(votes.values()) < 1.15:
            for ws, we in sample_wins[:2]:
                sl = read_wav_slice(wav_path, ws, min(we, ws + 6.0))
                if len(sl) >= 1600:
                    _, info = wm.transcribe(
                        sl, beam_size=1, best_of=1, temperature=[0.0],
                        vad_filter=False, condition_on_previous_text=False, max_new_tokens=20
                    )
                    lg = str(getattr(info, "language", "") or "").lower().strip()
                    prob = float(getattr(info, "language_probability", 0.0) or 0.0)
                    if lg:
                        votes[lg] = votes.get(lg, 0.0) + prob
    finally:
        del wm
        release_memory()

    best_lang = max(votes.items(), key=lambda x: x[1])[0] if votes else ""
    total_vote_w = sum(votes.values()) if votes else 0.0
    avg_prob = (votes.get(best_lang, 0.0) / max(1.0, total_vote_w)) * min(1.0, total_vote_w / 2.0) if best_lang else 0.0

    # Strict Sinhala lexical anchor verification (prevents Tamil/English short homophones matching as Sinhala)
    si_hit_ratio = 0.0
    anchor_hits = 0
    if best_lang != "si":
        sess, proc = load_w2v_sinhala_onnx()
        try:
            tot_tok = 0
            for ws, we in sample_wins[:2]:
                sl = read_wav_slice(wav_path, ws, min(we, ws + 10.0))
                if len(sl) < 1600:
                    continue
                inp = proc(sl, sampling_rate=SAMPLE_RATE, return_tensors="np").input_values.astype("float32")
                logits = sess.run(["logits"], {"input_values": inp})[0]
                raw = decode_ctc_words_with_gaps(logits, proc.tokenizer, ws, min(we, ws + 10.0) - ws)
                for w in raw:
                    tot_tok += 1
                    wt = w["word"]
                    if wt in EXTRA_SI_CORE_WORDS or (len(wt) >= 4 and si_freq.get(wt, 0) >= 800):
                        anchor_hits += 1
            si_hit_ratio = (anchor_hits / tot_tok) if tot_tok > 0 else 0.0
        finally:
            del sess, proc
            release_memory()

    has_si_anchors = (anchor_hits >= 2 and si_hit_ratio >= 0.22) or (anchor_hits >= 1 and best_lang == "" and total_vote_w < 0.5)
    if has_si_anchors or best_lang == "si" or stream_lang == "si":
        log_step("[STEP] Language profile ready (Sinhala bilingual dialogue detected)...")
        return "sinhala_bilingual", "si"
    if best_lang == "en" and (avg_prob >= 0.45 or anchor_hits == 0):
        log_step("[STEP] Language profile ready (English dialogue detected)...")
        return "english_native", "en"
    if best_lang in foreign_tags or anchor_hits == 0:
        lang_out = best_lang if (best_lang in foreign_tags and avg_prob >= 0.55) else None
        log_step(f"[STEP] Language profile ready ({(best_lang or 'foreign').upper()} dialogue detected)...")
        return "foreign_translate", lang_out
    return "sinhala_bilingual", "si"


def load_whisper_cached(repo, cpu_threads=None):
    """Load faster-whisper from local cache first so DNS/Hub stalls never delay runs."""
    from faster_whisper import WhisperModel
    threads = cpu_threads or CPU_THREADS
    try:
        return WhisperModel(repo, device="cpu", compute_type="int8", cpu_threads=threads, local_files_only=True)
    except Exception:
        return WhisperModel(repo, device="cpu", compute_type="int8", cpu_threads=threads, local_files_only=False)


def load_nllb_translator():
    import ctranslate2
    import transformers
    from huggingface_hub import snapshot_download
    log_step("[STEP] Stage 2 Preparing Sinhala orthography & translation engine...")
    try:
        model_dir = snapshot_download(NLLB_CT2_REPO, local_files_only=True)
        tokenizer = transformers.AutoTokenizer.from_pretrained(NLLB_TOK_REPO, local_files_only=True)
    except Exception:
        model_dir = snapshot_download(NLLB_CT2_REPO)
        tokenizer = transformers.AutoTokenizer.from_pretrained(NLLB_TOK_REPO)
    translator = ctranslate2.Translator(model_dir, device="cpu", compute_type="int8", intra_threads=2)
    return translator, tokenizer


def map_lang_to_nllb(code):
    c = str(code or "").lower().strip()
    mapping = {
        "si": "sin_Sinh", "sinhala": "sin_Sinh", "si-unicode": "sin_Sinh", "si-legacy": "sin_Sinh",
        "en": "eng_Latn", "english": "eng_Latn",
        "ta": "tam_Taml", "tamil": "tam_Taml",
        "hi": "hin_Deva", "hindi": "hin_Deva",
        "es": "spa_Latn", "fr": "fra_Latn", "de": "deu_Latn", "ja": "jpn_Jpan",
        "ko": "kor_Hang", "zh": "zho_Hans", "ar": "arb_Arab", "ml": "mal_Mlym",
        "te": "tel_Telu", "bn": "ben_Beng",
    }
    return mapping.get(c, "eng_Latn")


def detect_text_nllb_lang(lines):
    joined = " ".join(lines[:15])
    if re.search(r"[\u0D80-\u0DFF]", joined):
        return "sin_Sinh"
    if re.search(r"[\u0B80-\u0BFF]", joined):
        return "tam_Taml"
    if re.search(r"[\u0900-\u097F]", joined):
        return "hin_Deva"
    return "eng_Latn"


def nllb_translate_lines(lines, src_nllb, tgt_nllb, translator=None, tokenizer=None, preserve_english_terms=True):
    if not lines or src_nllb == tgt_nllb:
        return lines

    own_loaded = translator is None or tokenizer is None
    if own_loaded:
        translator, tokenizer = load_nllb_translator()
    si_freq = load_lexicons()[0] if tgt_nllb == "sin_Sinh" else None

    protected_maps = []
    prepped = []
    for ln in lines:
        mp = {}
        cur = ln
        if preserve_english_terms and tgt_nllb == "sin_Sinh":
            for t_idx, term in enumerate(PROTECTED_ENGLISH_TERMS):
                rx = re.compile(r"\b" + re.escape(term) + r"\b", flags=re.IGNORECASE)
                if rx.search(cur):
                    token_tag = f"ZTERM{t_idx}Z"
                    mp[token_tag] = term
                    cur = rx.sub(token_tag, cur)
        protected_maps.append(mp)
        prepped.append(cur)

    out_lines = []
    batch_sz = 16
    tokenizer.src_lang = src_nllb
    total_l = len(prepped)
    for i in range(0, total_l, batch_sz):
        batch = prepped[i:i + batch_sz]
        tok_inputs = [tokenizer.convert_ids_to_tokens(tokenizer.encode(t)) for t in batch]
        res = translator.translate_batch(
            tok_inputs,
            target_prefix=[[tgt_nllb]] * len(batch),
            beam_size=3,
            no_repeat_ngram_size=3,
            repetition_penalty=1.15,
            max_decoding_length=128,
        )
        for j, r in enumerate(res):
            hyp = r.hypotheses[0] if r.hypotheses else []
            if hyp and hyp[0] == tgt_nllb:
                hyp = hyp[1:]
            dec = tokenizer.decode(tokenizer.convert_tokens_to_ids(hyp), skip_special_tokens=True)
            mp = protected_maps[i + j]
            for tag, orig in mp.items():
                m_idx = tag.replace("ZTERM", "").replace("Z", "")
                dec = re.sub(rf"Z\s*TERM\s*{re.escape(m_idx)}\s*Z", orig, dec, flags=re.IGNORECASE)
            if tgt_nllb == "sin_Sinh":
                dec = postprocess_sinhala_orthography(dec, lines[i + j], si_freq=si_freq)
            out_lines.append(dec.strip() or lines[i + j])
        if (i + len(batch)) % 32 == 0 or (i + len(batch)) >= total_l:
            log_step(f"[STEP] Stage 2 Sinhala correction {min(total_l, i + len(batch))}/{total_l}...")

    if own_loaded:
        del translator, tokenizer
        release_memory()
    return out_lines


def run_nllb_subprocess(lines, src_nllb, tgt_nllb, preserve_english_terms=True):
    """Run NLLB translation in an isolated child process so VPS peak RSS stays <= 680 MB."""
    if not lines:
        return []
    fd_in, in_json = tempfile.mkstemp(prefix="cz_nllb_in_", suffix=".json")
    fd_out, out_json = tempfile.mkstemp(prefix="cz_nllb_out_", suffix=".json")
    os.close(fd_in)
    os.close(fd_out)
    try:
        with open(in_json, "w", encoding="utf-8") as f:
            json.dump({"lines": lines, "src": src_nllb, "tgt": tgt_nllb, "protect": preserve_english_terms}, f, ensure_ascii=False)
        env = dict(os.environ, PYTHONIOENCODING="utf-8", MALLOC_ARENA_MAX="2", OMP_NUM_THREADS="2")
        p = subprocess.run([sys.executable, "-u", os.path.abspath(__file__), "--nllb-batch", in_json, out_json], env=env)
        if p.returncode == 0 and os.path.exists(out_json):
            with open(out_json, "r", encoding="utf-8") as f:
                data = json.load(f)
            return data.get("lines", lines)
        return nllb_translate_lines(lines, src_nllb, tgt_nllb, preserve_english_terms=preserve_english_terms)
    finally:
        for fp in (in_json, out_json):
            try:
                if os.path.exists(fp):
                    os.remove(fp)
            except Exception:
                pass


AGY_DEFAULT_MODEL = os.environ.get("CAPZONE_AGY_MODEL", "gemini-3.8-flash-low").strip() or "gemini-3.8-flash-low"
NVIDIA_NIM_MODEL = os.environ.get("CAPZONE_NVIDIA_MODEL", "nvidia/nemotron-3.5-bolt-e4b").strip() or "nvidia/nemotron-3.5-bolt-e4b"
NVIDIA_NIM_URL = "https://integrate.api.nvidia.com/v1/chat/completions"
AGY_BATCH_SCHEMA = json.dumps({
    "type": "object",
    "properties": {
        "items": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {"id": {"type": "integer"}, "out": {"type": "string"}},
                "required": ["id", "out"],
            },
        }
    },
    "required": ["items"],
})


def find_agy_executable():
    candidates = []
    env_bin = os.environ.get("CAPZONE_AGY_BIN", "").strip()
    if env_bin:
        candidates.append(env_bin)
    which_bin = shutil.which("agy")
    if which_bin:
        candidates.append(which_bin)
    home = os.path.expanduser("~")
    if os.name == "nt":
        local_app = os.environ.get("LOCALAPPDATA", os.path.join(home, "AppData", "Local"))
        candidates.extend([
            os.path.join(local_app, "agy", "bin", "agy.exe"),
            os.path.join(home, ".gemini", "bin", "agy.exe"),
        ])
    else:
        candidates.extend([
            os.path.join(home, ".local", "bin", "agy"),
            "/usr/local/bin/agy",
            "/root/.local/bin/agy",
        ])
    for path_cand in candidates:
        if path_cand and os.path.isfile(path_cand):
            return path_cand
    return None


def _agy_subprocess_env():
    env = dict(os.environ)
    env.setdefault("PYTHONIOENCODING", "utf-8")
    if os.name != "nt":
        env.setdefault("HOME", os.path.expanduser("~") or "/root")
        uid = os.getuid() if hasattr(os, "getuid") else 0
        runtime_dir = env.get("XDG_RUNTIME_DIR") or f"/run/user/{uid}"
        bus_sock = os.path.join(runtime_dir, "bus")
        if os.path.exists(bus_sock):
            env.setdefault("XDG_RUNTIME_DIR", runtime_dir)
            env.setdefault("DBUS_SESSION_BUS_ADDRESS", f"unix:path={bus_sock}")
    return env


def _clean_agy_text_line(raw_txt, src_hint=""):
    s = str(raw_txt or "").strip()
    s = re.sub(r"```[a-zA-Z]*|```", "", s).strip()
    if len(s) >= 2 and ((s[0] == '"' and s[-1] == '"') or (s[0] == "'" and s[-1] == "'")):
        s = s[1:-1].strip()
    if not re.match(r"^\s*\d+\b", str(src_hint or "")):
        s = re.sub(r"^\s*\d+\s*[\.\):\-]\s+", "", s)
    return re.sub(r"\s+", " ", s).strip()


def load_nvidia_api_key():
    """Load NVIDIA NIM API key cleanly from env or .env files without logging secrets."""
    k = os.environ.get("NVIDIA_API_KEY", "").strip()
    if k:
        return k.strip('"').strip("'")
    for env_path in (
        os.path.join(BASE_DIR, ".env"),
        os.path.join(os.path.expanduser("~"), ".env"),
    ):
        if os.path.isfile(env_path):
            try:
                with open(env_path, "r", encoding="utf-8", errors="ignore") as f:
                    for raw_ln in f:
                        ln = raw_ln.strip()
                        if not ln or ln.startswith("#") or "=" not in ln:
                            continue
                        name, val = ln.split("=", 1)
                        if name.strip() == "NVIDIA_API_KEY" and val.strip():
                            return val.strip().strip('"').strip("'")
            except Exception:
                pass
    return ""


def _parse_json_items_from_text(raw_txt):
    parsed_items = None
    txt = str(raw_txt or "").strip()
    m_json = re.search(r"\{[\s\S]*\}", txt)
    if m_json:
        try:
            parsed_items = json.loads(m_json.group(0)).get("items")
        except Exception:
            parsed_items = None
    return parsed_items if isinstance(parsed_items, list) else None


def _collect_items_into_map(parsed_items, out_map):
    if not isinstance(parsed_items, list):
        return 0
    added = 0
    for entry in parsed_items:
        if isinstance(entry, dict) and "id" in entry and "out" in entry:
            try:
                out_map[int(entry["id"])] = str(entry["out"])
                added += 1
            except Exception:
                pass
    return added


def run_nvidia_nim_batch_structured(items, prompt_builder_fn, system_prompt, batch_size=35, timeout_per_batch=35.0):
    """
    Fast batch word translator/editor backed by NVIDIA NIM (`nvidia/nemotron-3.5-bolt-e4b`).
    Benchmarked ~1.5-2.7s per batch with crisp Sinhala ZWJ conjuncts and loanword retention.
    """
    results = {}
    api_key = load_nvidia_api_key()
    if not items or not api_key:
        return results

    total_n = len(items)
    log_step("[STEP] Stage 2 Preparing Sinhala wording & timing alignment...")
    for start_i in range(0, total_n, batch_size):
        batch = items[start_i:start_i + batch_size]
        payload = {
            "model": NVIDIA_NIM_MODEL,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": prompt_builder_fn(batch)},
            ],
            "temperature": 0.1,
            "max_tokens": 2048,
            "stream": False,
        }
        req_bytes = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        batch_ok = False
        for attempt in range(3):
            req = urllib.request.Request(
                NVIDIA_NIM_URL,
                data=req_bytes,
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            )
            try:
                with urllib.request.urlopen(req, timeout=timeout_per_batch) as resp:
                    body = json.loads(resp.read().decode("utf-8", "replace"))
                msg = (body.get("choices") or [{}])[0].get("message") or {}
                parsed_items = _parse_json_items_from_text(msg.get("content") or "")
                if _collect_items_into_map(parsed_items, results) > 0:
                    batch_ok = True
                    break
            except urllib.error.HTTPError as he:
                if he.code in (429, 500, 502, 503, 504) and attempt < 2:
                    time.sleep(1.6 * (attempt + 1))
                    continue
                log_step(f"[WARN] Cloud NIM HTTP {he.code}; switching remaining lines to fallback.")
                break
            except Exception as exc:
                if attempt < 2:
                    time.sleep(1.2 * (attempt + 1))
                    continue
                log_step(f"[WARN] Cloud NIM error ({exc}); switching remaining lines to fallback.")
                break

        if not batch_ok:
            break
        done_cnt = min(total_n, start_i + len(batch))
        log_step(f"[STEP] Stage 2 Sinhala correction {done_cnt}/{total_n}...")
        if total_n > batch_size * 5 and done_cnt < total_n:
            time.sleep(1.3)
    return results


def run_agy_batch_structured(items, prompt_builder_fn, batch_size=45, timeout_per_batch=90.0):
    """
    Secondary word-engine using persistent Antigravity CLI (`stream-json`) worker when available.
    """
    results = {}
    if not items:
        return results
    agy_bin = find_agy_executable()
    if not agy_bin:
        return results

    tmp_cwd = tempfile.mkdtemp(prefix="cz_agy_")
    cmd = [
        agy_bin,
        "--input-format", "stream-json",
        "--output-format", "stream-json",
        "--model", AGY_DEFAULT_MODEL,
        "--effort", "low",
        "--disable-slash-commands",
        "--json-schema", AGY_BATCH_SCHEMA,
    ]
    popen_kw = {
        "stdin": subprocess.PIPE,
        "stdout": subprocess.PIPE,
        "stderr": subprocess.PIPE,
        "text": True,
        "encoding": "utf-8",
        "errors": "replace",
        "cwd": tmp_cwd,
        "env": _agy_subprocess_env(),
    }
    if os.name == "nt" and hasattr(subprocess, "CREATE_NO_WINDOW"):
        popen_kw["creationflags"] = subprocess.CREATE_NO_WINDOW

    proc = None
    try:
        proc = subprocess.Popen(cmd, **popen_kw)
        ev_q = queue.Queue()
        err_tail = []

        def _read_stdout():
            try:
                for raw in proc.stdout:
                    ev_q.put(raw)
            except Exception:
                pass
            finally:
                ev_q.put(None)

        def _drain_stderr():
            try:
                for raw in proc.stderr:
                    txt = raw.strip()
                    if txt:
                        err_tail.append(txt)
                        if len(err_tail) > 12:
                            err_tail.pop(0)
            except Exception:
                pass

        threading.Thread(target=_read_stdout, daemon=True).start()
        threading.Thread(target=_drain_stderr, daemon=True).start()

        total_n = len(items)
        log_step("[STEP] Stage 2 Preparing Sinhala wording & timing alignment...")
        for start_i in range(0, total_n, batch_size):
            batch = items[start_i:start_i + batch_size]
            turn = {"event": "user", "message": {"content": prompt_builder_fn(batch)}}
            try:
                proc.stdin.write(json.dumps(turn, ensure_ascii=False) + "\n")
                proc.stdin.flush()
            except Exception as exc:
                log_step(f"[WARN] Antigravity CLI stdin write ended ({exc}).")
                break

            turn_done = False
            turn_failed = False
            t_end = time.monotonic() + timeout_per_batch
            while True:
                rem = max(0.5, t_end - time.monotonic())
                try:
                    raw_ev = ev_q.get(timeout=rem)
                except queue.Empty:
                    log_step("[WARN] Antigravity CLI batch timed out; falling back for remaining lines.")
                    turn_failed = True
                    break
                if raw_ev is None:
                    err_hint = " | ".join(err_tail[-3:])
                    log_step(f"[WARN] Antigravity CLI exited early ({err_hint or 'EOF'}).")
                    turn_failed = True
                    break
                line_s = raw_ev.strip()
                if not line_s or not line_s.startswith("{"):
                    continue
                try:
                    ev = json.loads(line_s)
                except Exception:
                    continue
                if ev.get("event") == "result":
                    res_obj = ev.get("result") or {}
                    status = str(res_obj.get("status") or "").upper()
                    if status != "SUCCESS":
                        err_msg = res_obj.get("error") or " | ".join(err_tail[-2:]) or status
                        log_step(f"[WARN] Antigravity CLI unavailable ({err_msg}).")
                        turn_failed = True
                        break
                    so = res_obj.get("structured_output")
                    parsed_items = so.get("items") if isinstance(so, dict) else None
                    if not isinstance(parsed_items, list):
                        parsed_items = _parse_json_items_from_text(res_obj.get("response") or "")
                    _collect_items_into_map(parsed_items, results)
                    turn_done = True
                    break

            if turn_failed:
                break
            if turn_done:
                done_cnt = min(total_n, start_i + len(batch))
                log_step(f"[STEP] Stage 2 Sinhala correction {done_cnt}/{total_n}...")
    except Exception as exc:
        log_step(f"[WARN] Antigravity CLI runner error ({exc}); using fallback.")
    finally:
        if proc is not None:
            try:
                if proc.stdin:
                    proc.stdin.close()
            except Exception:
                pass
            try:
                proc.wait(timeout=3)
            except Exception:
                try:
                    proc.terminate()
                except Exception:
                    pass
                try:
                    proc.kill()
                except Exception:
                    pass
        shutil.rmtree(tmp_cwd, ignore_errors=True)
    return results


def run_cloud_word_engine(items, prompt_builder_fn, system_prompt, batch_size=35):
    """Unified Stage 2 wording dispatcher: NVIDIA NIM (bolt-e4b) first, then Antigravity CLI for missing items."""
    out_map = run_nvidia_nim_batch_structured(items, prompt_builder_fn, system_prompt, batch_size=batch_size)
    missing = [it for it in items if it["id"] not in out_map]
    if missing:
        agy_map = run_agy_batch_structured(missing, prompt_builder_fn, batch_size=45)
        out_map.update(agy_map)
    return out_map


def translate_lines_hybrid(lines, src_nllb, tgt_nllb, preserve_english_terms=True, si_freq=None):
    """
    Translate spoken subtitle lines using cloud word engine (NVIDIA NIM nemotron-3.5-bolt-e4b ->
    Antigravity CLI) with exact ID alignment, falling back to offline NLLB only for missing items.
    """
    if not lines or src_nllb == tgt_nllb:
        return lines

    tgt_is_si = (tgt_nllb == "sin_Sinh")
    tgt_name = "Sinhala" if tgt_is_si else ("Tamil" if tgt_nllb == "tam_Taml" else "English")
    items = [{"id": idx, "src": ln} for idx, ln in enumerate(lines)]
    sys_prompt = (
        "You are an expert Sri Lankan Sinhala movie subtitle translator & orthography editor. "
        'Output ONLY strict JSON {"items":[{"id":int,"out":str}]} without markdown code fences or commentary. '
        "NEVER invent extra words, NEVER drop existing dialogue lines."
    )

    def _build_tr_prompt(batch):
        if tgt_is_si:
            inst = (
                "Translate each `src` dialogue line into natural, accurate spoken Sri Lankan Sinhala subtitles (`out`) "
                "using exact Sinhala Unicode letters, pillam, and ZWJ conjuncts (e.g. `මිත්‍රයා`, `ප්‍රශ්න`, `විශ්වනාත්`).\n"
                "Rules:\n"
                "1. Translate English idioms, verbs, nouns, and adjectives completely into natural Sinhala "
                "(e.g. safest -> ආරක්ෂිතම, details -> විස්තර, play games -> සෙල්ලම් දාන්න, buddy -> මචං, surrogate -> සරගිට්).\n"
                "2. Keep genuine modern tech/everyday English loanwords (e.g. office, location, video, download, message, "
                "update, computer, software, new sigma, school, option, address, doctor, police, phone, file) in English script inside natural Sinhala.\n"
                "3. Transliterate South Asian/personal names naturally into Sinhala (e.g. Sirisha -> සිරීෂා, Vishwanath -> විශ්වනාත්)."
            )
        else:
            inst = (
                f"Translate each subtitle item `src` accurately into natural, concise {tgt_name} (`out`) "
                'matching schema {"items":[{"id":int,"out":str}]}. Return one entry per `id`; do NOT add extra dialogue.'
            )
        return inst + "\nInput JSON:\n" + json.dumps(batch, ensure_ascii=False)

    cloud_map = run_cloud_word_engine(items, _build_tr_prompt, sys_prompt, batch_size=35)
    out = [None] * len(lines)
    missing_indices = []
    for idx, src_ln in enumerate(lines):
        if idx in cloud_map:
            cleaned = _clean_agy_text_line(cloud_map[idx], src_hint=src_ln)
            if tgt_is_si:
                if preserve_english_terms:
                    cleaned = apply_sinhala_loanword_english(cleaned)
                cleaned = postprocess_sinhala_orthography(cleaned, en_source=src_ln, si_freq=si_freq)
            if cleaned:
                out[idx] = cleaned
                continue
        missing_indices.append(idx)

    if missing_indices:
        fb_lines = [lines[i] for i in missing_indices]
        fb_out = run_nllb_subprocess(fb_lines, src_nllb, tgt_nllb, preserve_english_terms=preserve_english_terms)
        for idx, fb_txt in zip(missing_indices, fb_out):
            if tgt_is_si:
                fb_txt = postprocess_sinhala_orthography(fb_txt, en_source=lines[idx], si_freq=si_freq)
            out[idx] = fb_txt.strip() or lines[idx]

    return [x if x else lines[i] for i, x in enumerate(out)]


def _eval_speech_curve(orig_items, frac):
    """Map normalized progress frac in [0, 1] strictly onto spoken CTC intervals (skipping silence gaps)."""
    f = min(1.0, max(0.0, float(frac)))
    weights = [max(2.0, float(len(re.sub(r"\s+", "", str(it.get("word") or ""))))) for it in orig_items]
    tot = sum(weights) or 1.0
    cum = 0.0
    for idx, (it, w) in enumerate(zip(orig_items, weights)):
        s_i = float(it["start"])
        e_i = max(s_i + 0.08, float(it["end"]))
        u0 = cum / tot
        cum += w
        u1 = cum / tot
        if f <= u1 or idx == len(orig_items) - 1:
            span_u = max(1e-6, u1 - u0)
            local = min(1.0, max(0.0, (f - u0) / span_u))
            return s_i + local * (e_i - s_i)
    return float(orig_items[-1]["end"])


def remap_tokens_to_word_timings(orig_items, corrected_text, is_si_target=True):
    """Map corrected words back onto Stage 1 speech timestamps accurately without spanning silence gaps."""
    if not orig_items or not corrected_text:
        return []
    raw_toks = [t for t in str(corrected_text).split() if t.strip()]
    if not raw_toks:
        return []

    aligned = []
    if len(raw_toks) == len(orig_items) and len(orig_items) > 1:
        for orig, tok in zip(orig_items, raw_toks):
            lang_t = "English" if (re.fullmatch(r"[A-Za-z0-9'\-.,?!]+", tok) or not is_si_target) else "Sinhala"
            clean_t = sanitize_caption_text(tok, lang_t)
            if clean_t:
                for sub_t in clean_t.split():
                    aligned.append({"word": sub_t, "start": orig["start"], "end": orig["end"]})
        if aligned:
            return aligned

    clean_toks = []
    for tok in raw_toks:
        lang_t = "English" if (re.fullmatch(r"[A-Za-z0-9'\-.,?!]+", tok) or not is_si_target) else "Sinhala"
        ct = sanitize_caption_text(tok, lang_t)
        if ct:
            clean_toks.extend(ct.split())
    if not clean_toks:
        return []

    tok_weights = [max(2.0, float(len(re.sub(r"[^A-Za-z0-9\u0D80-\u0DFF]", "", t)))) for t in clean_toks]
    tot_tw = sum(tok_weights) or 1.0
    cum = 0.0
    for k, tok in enumerate(clean_toks):
        f0 = cum / tot_tw
        cum += tok_weights[k]
        f1 = cum / tot_tw
        ws = round(_eval_speech_curve(orig_items, f0), 3)
        we = round(max(ws + 0.08, _eval_speech_curve(orig_items, f1)), 3)
        aligned.append({"word": tok, "start": ws, "end": we})
    return aligned


def _score_si_candidate_text(txt, si_freq):
    """Heuristic lexical quality score for offline Sinhala fallback selection."""
    toks = [t.strip(".,?!'\"") for t in str(txt or "").split() if t.strip(".,?!'\"")]
    if not toks:
        return -999.0
    valid_si = 0
    oov_si = 0
    en_toks = 0
    for t in toks:
        if re.fullmatch(r"[A-Za-z0-9'\-]+", t):
            en_toks += 1
        elif is_valid_sinhala_word(t, si_freq):
            valid_si += 1
        else:
            oov_si += 1
    return (valid_si * 2.0) + (en_toks * 1.2) - (oov_si * 1.1)


def _choose_best_offline_si_draft(ctc_txt, wh_txt, en_hint, si_freq):
    """Select cleaner Sinhala acoustic draft locally when cloud inference is unavailable."""
    if not wh_txt:
        return ctc_txt
    if not ctc_txt:
        return wh_txt
    sc_ctc = _score_si_candidate_text(ctc_txt, si_freq)
    sc_wh = _score_si_candidate_text(wh_txt, si_freq)
    chosen = wh_txt if sc_wh >= sc_ctc else ctc_txt
    if en_hint:
        low_ch = chosen.lower()
        missing_en = [w for w in en_hint.split() if w.lower() not in low_ch and len(w) >= 2]
        if missing_en and chosen == wh_txt and sc_wh <= sc_ctc + 1.5:
            # Prefer CTC skeleton if Whisper dropped an English phrase completely
            chosen = ctc_txt
    return chosen


def refine_sinhala_asr_windows_hybrid(win_word_lists, en_hints, si_freq, wh_si_by_win=None):
    """
    Fuse time-anchored CTC Sinhala (`ctc_si`), fine-tuned SinhaSpeech (`wh_si`), and confident
    English audio hints (`en_hint`) via cloud word engine (`nemotron-3.5-bolt-e4b` -> `agy`)
    with cross-window conversation context and safe local lexical fallback.
    """
    max_wins = max(len(win_word_lists), (max(wh_si_by_win.keys()) + 1) if wh_si_by_win else 0)
    payload_items = []
    for w_idx in range(max_wins):
        wl = win_word_lists[w_idx] if w_idx < len(win_word_lists) else []
        ctc_txt = " ".join(x["word"] for x in wl if x.get("word")).strip()
        wh_txt = (wh_si_by_win or {}).get(w_idx, "").strip()
        hint = (en_hints or {}).get(w_idx, "").strip()
        if not ctc_txt and not wh_txt:
            continue
        item = {"id": w_idx}
        if ctc_txt:
            item["ctc_si"] = ctc_txt
        if wh_txt:
            item["wh_si"] = wh_txt
        if hint:
            item["en_hint"] = hint
        payload_items.append(item)

    if not payload_items:
        return {}

    sys_prompt = (
        "You are an expert Sri Lankan Sinhala & bilingual Singlish subtitle transcriber and orthography editor. "
        'Output ONLY strict JSON {"items":[{"id":int,"out":str}]} without markdown fences or extra words.'
    )

    def _build_asr_prompt(batch):
        inst = (
            "Reconstruct the exact spoken Sri Lankan Sinhala / Singlish words (`out`) for each consecutive speech window.\n"
            "Inputs per window:\n"
            "- `ctc_si`: Phonetic time-anchored Sinhala acoustic draft (never drifts after English words, may misspell vowels/akshara).\n"
            "- `wh_si` (optional): Fine-tuned Sinhala Whisper draft (clean Sinhala spelling & grammar when fluent; occasionally drifts into odd gibberish right after fast English words).\n"
            "- `en_hint` (optional): High-confidence spoken English words detected in the same audio window.\n"
            "Rules:\n"
            "1. Fuse all signals using neighboring windows as conversation context: recover exact Sinhala words and Sri Lankan personal/place names from phonetic cues (`නිතසා`->`නිසා`, `ඔහුලොත්`->`ඔයාලත්`, `සසොන්ත`->`සුසන්ත`, `සුරි ආරච්චි`->`සූරියආරච්චි`, `මාගෙදරේ`->`මහගෙදර`), fixing pillam & ZWJ conjuncts (`මිත්‍රයා`, `ප්‍රශ්න`, `ඉංග්‍රීසි`). Never drop personal names clearly heard in `ctc_si`.\n"
            "2. Keep genuine spoken English code-switching confirmed by `en_hint` / phonetics (`same`, `challenges`, `school`, `new sigma`, `update`, `video`) cleanly in English inside the Sinhala sentence, and remove any half-transliterated Sinhala phonetic tail left next to it (e.g. `challenges වෙන්ජේස්` -> `challenges`).\n"
            "3. Preserve exact spoken meaning & word span; NEVER invent extra filler sentences not grounded in `ctc_si` or `wh_si`."
        )
        return inst + "\nInput JSON:\n" + json.dumps(batch, ensure_ascii=False)

    cloud_map = run_cloud_word_engine(payload_items, _build_asr_prompt, sys_prompt, batch_size=30)
    refined_text_by_win = {}
    for item in payload_items:
        w_idx = item["id"]
        ctc_txt = item.get("ctc_si", "")
        wh_txt = item.get("wh_si", "")
        hint = item.get("en_hint", "")
        src_comb = f"{ctc_txt} {wh_txt}".strip()
        if w_idx in cloud_map:
            cleaned = _clean_agy_text_line(cloud_map[w_idx], src_hint=src_comb)
            cleaned = apply_sinhala_loanword_english(cleaned)
            cleaned = postprocess_sinhala_orthography(cleaned, en_source=src_comb, si_freq=si_freq)
            if cleaned:
                refined_text_by_win[w_idx] = cleaned
                continue
        best_fb = _choose_best_offline_si_draft(ctc_txt, wh_txt, hint, si_freq)
        if best_fb:
            cleaned_fb = postprocess_sinhala_orthography(apply_sinhala_loanword_english(best_fb), en_source=src_comb, si_freq=si_freq)
            if cleaned_fb:
                refined_text_by_win[w_idx] = cleaned_fb
    return refined_text_by_win


def words_from_segments(segments, language="Sinhala"):
    words = []
    for seg in segments:
        txt = sanitize_caption_text(seg["text"], language)
        if not txt:
            continue
        toks = [t for t in txt.split() if t]
        if not toks:
            continue
        ws = float(seg["start"])
        we = max(ws + 0.12 * len(toks), float(seg["end"]))
        step = (we - ws) / len(toks)
        for k, tok in enumerate(toks):
            words.append({
                "word": tok,
                "start": round(ws + k * step, 3),
                "end": round(max(ws + k * step + 0.08, ws + (k + 0.92) * step), 3),
            })
    return words


def build_srt_from_words(aligned_words, words_limit=1):
    if not aligned_words:
        return ""
    words_copy = [dict(w) for w in aligned_words]
    words_copy.sort(key=lambda x: (x["start"], x["end"]))
    for i in range(1, len(words_copy)):
        prev, curr = words_copy[i - 1], words_copy[i]
        if prev["end"] >= curr["start"]:
            prev["end"] = max(prev["start"] + 0.05, round(curr["start"] - 0.02, 3))
        if curr["end"] <= curr["start"]:
            curr["end"] = round(curr["start"] + 0.14, 3)

    cards = []
    cur = []
    c_start = None
    c_end = None
    w_lim = max(1, int(words_limit or 1))
    for w_obj in words_copy:
        w_txt, ws, we = w_obj["word"], w_obj["start"], w_obj["end"]
        gap = (ws - c_end) if c_end is not None else 0.0
        cur_chars = sum(len(x) for x in cur) + max(0, len(cur) - 1)
        if cur and (len(cur) >= w_lim or (len(cur) >= 2 and cur_chars >= 28) or gap > 0.45 or (we - c_start) > 3.8):
            cards.append({"start": c_start, "end": c_end, "text": " ".join(cur)})
            cur, c_start, c_end = [], None, None
        if c_start is None:
            c_start = max(0.0, ws)
        cur.append(w_txt)
        c_end = we
    if cur:
        cards.append({"start": c_start, "end": c_end, "text": " ".join(cur)})

    entries = []
    for idx, b in enumerate(cards, 1):
        txt = b["text"].strip()
        if txt:
            entries.append(f"{idx}\n{format_srt_time(b['start'])} --> {format_srt_time(b['end'])}\n{txt}")
    return "\n\n".join(entries)


def run_foreign_or_english_stage1(wav_path, windows, src_lang, is_english_native):
    """
    Stage 1 (Speech Recognition): Listen to all human speech windows cleanly via Whisper INT8,
    translating Tamil/Hindi/Telugu/etc. audio directly into accurate timestamped English dialogue.
    """
    from faster_whisper import WhisperModel

    repo = WHISPER_EN_REPO if is_english_native else WHISPER_SMALL_REPO
    task_mode = "transcribe" if is_english_native else "translate"
    lang_arg = "en" if is_english_native else src_lang
    log_step(f"[STEP] Stage 1 Speech listening ({len(windows)} dialogue segments)...")

    wm = load_whisper_cached(repo, cpu_threads=CPU_THREADS)
    en_segments = []
    last_text = ""
    repeat_run = 0
    try:
        total_w = len(windows)
        for idx, (ws, we) in enumerate(windows):
            sl = read_wav_slice(wav_path, ws, we)
            if len(sl) < 1600:
                continue
            segs, _ = wm.transcribe(
                sl,
                language=lang_arg,
                task=task_mode,
                beam_size=1,
                best_of=1,
                temperature=[0.0],
                vad_filter=False,
                word_timestamps=False,
                condition_on_previous_text=False,
                repetition_penalty=1.20,
                no_repeat_ngram_size=3,
                no_speech_threshold=0.60,
                log_prob_threshold=-1.05,
                compression_ratio_threshold=2.2,
                max_new_tokens=min(140, max(24, int((we - ws) * 6) + 10)),
            )
            for s in segs:
                raw_t = str(s.text or "").strip()
                nsp = float(getattr(s, "no_speech_prob", 0.0) or 0.0)
                lp = float(getattr(s, "avg_logprob", 0.0) or 0.0)
                cr = float(getattr(s, "compression_ratio", 1.0) or 1.0)
                if is_hallucinated_segment(raw_t, nsp, lp, cr):
                    continue
                norm_key = raw_t.lower().strip(".,?! ")
                if norm_key == last_text:
                    repeat_run += 1
                    if repeat_run >= 2:
                        continue
                else:
                    last_text = norm_key
                    repeat_run = 0
                seg_s = round(ws + float(s.start), 3)
                seg_e = round(min(we + 0.15, max(seg_s + 0.25, ws + float(s.end))), 3)
                en_segments.append({"start": seg_s, "end": seg_e, "text": raw_t})
            if (idx + 1) % 5 == 0 or idx + 1 == total_w:
                log_step(f"[STEP] Stage 1 Speech {idx + 1}/{total_w}...")
    finally:
        del wm
        release_memory()

    return en_segments


def transcribe_and_align(media_path, target_language="Sinhala", words_limit=1, ffmpeg_cmd="ffmpeg"):
    fd, tmp_wav = tempfile.mkstemp(prefix="cz_aud_", suffix=".wav")
    os.close(fd)
    try:
        log_step(f"[STEP] Audio extract from {os.path.basename(media_path)}...")
        stream_lang = probe_stream_language(media_path, ffmpeg_cmd=ffmpeg_cmd)
        extract_pcm_wav(media_path, tmp_wav, ffmpeg_cmd=ffmpeg_cmd)

        # Preliminary speech scan using Silero VAD across entire timeline (works up to 3h+)
        windows, total_sec = scan_silero_windows(tmp_wav, max_win_sec=14.0, merge_gap_sec=0.42)
        log_step(f"[STEP] Speech scan found {len(windows)} voice sections across {round(total_sec, 1)}s.")
        if not windows:
            return {"srt": "", "en_srt": "", "si_srt": "", "words": []}

        si_freq, en_freq, phon_idx = load_lexicons()
        mode, src_lang = detect_audio_mode(tmp_wav, windows, stream_lang, si_freq)
        target_is_si = is_sinhala_code(target_language)

        # Path 1: Tamil / Hindi / Telugu / English / Foreign movie -> Packed dialogue chunks (4x faster) + Stage 2
        if mode in ("foreign_translate", "english_native"):
            packed_wins = pack_windows(windows, max_win_sec=26.0, merge_gap_sec=1.65)
            en_segments = run_foreign_or_english_stage1(tmp_wav, packed_wins, src_lang, is_english_native=(mode == "english_native"))
            en_words = words_from_segments(en_segments, "English")
            en_srt = build_srt_from_words(en_words, words_limit=words_limit)

            if not target_is_si:
                log_step(f"[STEP] Sync ready: {len(en_words)} English words synchronized.")
                return {"srt": en_srt, "en_srt": en_srt, "si_srt": "", "words": en_words, "detected_language": src_lang}

            # Stage 2: Antigravity CLI accurate Sinhala wording mapped onto exact Stage 1 timestamps
            src_lines = [seg["text"] for seg in en_segments]
            tr_lines = translate_lines_hybrid(src_lines, "eng_Latn", "sin_Sinh", preserve_english_terms=True, si_freq=si_freq)
            si_segments = []
            for seg, si_txt in zip(en_segments, tr_lines):
                clean_si = sanitize_caption_text(apply_sinhala_loanword_english(si_txt), "Sinhala")
                if clean_si:
                    si_segments.append({"start": seg["start"], "end": seg["end"], "text": clean_si})
            si_words = words_from_segments(si_segments, "Sinhala")
            si_srt = build_srt_from_words(si_words, words_limit=words_limit)
            log_step(f"[STEP] Sync ready: {len(si_words)} Sinhala words synchronized.")
            return {"srt": si_srt, "en_srt": en_srt, "si_srt": si_srt, "words": si_words, "detected_language": src_lang}

        # Path 2: Sinhala / Bilingual Sinhala+English speech (sequential model loading stays <700MB RSS)
        log_step(f"[STEP] Stage 1 Speech listening ({len(windows)} Sinhala sections)...")
        sess, proc = load_w2v_sinhala_onnx()
        win_word_lists = []
        try:
            total_w = len(windows)
            for idx, (ws, we) in enumerate(windows):
                sl = read_wav_slice(tmp_wav, ws, we)
                if len(sl) < 800:
                    win_word_lists.append([])
                    continue
                inp = proc(sl, sampling_rate=SAMPLE_RATE, return_tensors="np").input_values.astype("float32")
                logits = sess.run(["logits"], {"input_values": inp})[0]
                raw_w = decode_ctc_words_with_gaps(logits, proc.tokenizer, ws, we - ws)
                ref_w = refine_sinhala_window_words(raw_w, si_freq, phon_idx)
                win_word_lists.append(ref_w)
                if (idx + 1) % 8 == 0 or idx + 1 == total_w:
                    log_step(f"[STEP] Stage 1 Speech {idx + 1}/{total_w}...")
        finally:
            del sess, proc
            release_memory()

        wh_si_by_win = transcribe_sinhala_whisper_windows(tmp_wav, windows)
        en_hints = {}
        win_word_lists, _ = resolve_code_switched_english(
            tmp_wav, win_word_lists, windows, en_freq, si_freq, phon_idx,
            en_hints_out=en_hints, wh_si_by_win=wh_si_by_win
        )
        refined_win_texts = refine_sinhala_asr_windows_hybrid(win_word_lists, en_hints, si_freq, wh_si_by_win=wh_si_by_win)

        si_aligned_words = []
        si_lines_for_en = []
        si_spans_for_en = []
        for w_idx, (wl, (ws, we)) in enumerate(zip(win_word_lists, windows)):
            win_toks = []
            anchor_items = wl if wl else ([{"word": refined_win_texts[w_idx], "start": ws, "end": we}] if w_idx in refined_win_texts else [])
            if w_idx in refined_win_texts and anchor_items:
                mapped_items = remap_tokens_to_word_timings(anchor_items, refined_win_texts[w_idx], is_si_target=True)
                for m_it in mapped_items:
                    si_aligned_words.append(m_it)
                    win_toks.append(m_it["word"])
            if not win_toks:
                for item in wl:
                    txt = sanitize_caption_text(apply_sinhala_loanword_english(item["word"]), "Sinhala") if not item.get("is_en") else sanitize_caption_text(item["word"], "English")
                    if txt:
                        for sub_tok in txt.split():
                            si_aligned_words.append({"word": sub_tok, "start": item["start"], "end": item["end"]})
                            win_toks.append(sub_tok)
            if win_toks:
                si_lines_for_en.append(" ".join(win_toks))
                si_spans_for_en.append((ws, we))

        si_srt = build_srt_from_words(si_aligned_words, words_limit=words_limit)

        if target_is_si:
            log_step(f"[STEP] Sync ready: {len(si_aligned_words)} bilingual words synchronized.")
            return {"srt": si_srt, "en_srt": "", "si_srt": si_srt, "words": si_aligned_words, "detected_language": "si"}

        # If target is English on Sinhala spoken dialogue
        en_lines = translate_lines_hybrid(si_lines_for_en, "sin_Sinh", "eng_Latn", preserve_english_terms=False, si_freq=si_freq)
        en_segments = [{"start": ws, "end": we, "text": ln} for (ws, we), ln in zip(si_spans_for_en, en_lines) if ln]
        en_words = words_from_segments(en_segments, "English")
        en_srt = build_srt_from_words(en_words, words_limit=words_limit)
        log_step(f"[STEP] Sync ready: {len(en_words)} English words synchronized.")
        return {"srt": en_srt, "en_srt": en_srt, "si_srt": si_srt, "words": en_words, "detected_language": "si"}
    finally:
        try:
            if os.path.exists(tmp_wav):
                os.remove(tmp_wav)
        except Exception:
            pass


FM_LEGACY_SPECIAL_PAIRS = [
    ("fõjd`", "වේවා!"), ("wÆ;a", "අලුත්"), ("wjqreoaola", "අවුරුද්දක්"),
    ("wïud", "අම්මා"), ("wïu", "අම්ම"), ("Y%S", "ශ්‍රී"), ("Y%s", "ශ්‍රි"), ("Y%", "ශ්‍ර"),
    ("fl%da", "ක්‍රෝ"), ("fl%d", "ක්‍රො"), ("fl%a", "ක්‍රේ"), ("fl%", "ක්‍රෙ"),
    ("fm%da", "ප්‍රෝ"), ("fm%d", "ප්‍රො"), ("fma%", "ප්‍රේ"), ("fm%", "ප්‍රෙ"),
    ("f;%da", "ත්‍රෝ"), ("f;%d", "ත්‍රො"), ("f;a%", "ත්‍රේ"), ("f;%", "ත්‍රෙ"),
    ("f.%da", "ග්‍රෝ"), ("f.%d", "ග්‍රො"), ("f.a%", "ග්‍රේ"), ("f.%", "ග්‍රෙ"),
    ("fn%da", "බ්‍රෝ"), ("fn%d", "බ්‍රො"), ("fna%", "බ්‍රේ"), ("fn%", "බ්‍රෙ"),
    ("føda", "ද්‍රෝ"), ("fød", "ද්‍රො"), ("føa", "ද්‍රේ"), ("fø", "ද්‍රෙ"),
    ("fia%", "ස්‍රේ"), ("fi%", "ස්‍රෙ"), ("fÜ%", "ට්‍රේ"), ("fg%", "ට්‍රෙ"),
    ("fï", "මේ"), ("fÜ", "ටේ"), ("fõ", "වේ"), ("f¾", "රේ"),
    ("f–", "ජේ"), ("fÊ", "ජේ"), ("fè", "ධේ"), ("Ð,", "ඪී"),
    ("Ëda", "ක්‍ෂෝ"), ("Ëd", "ක්‍ෂො"), ("Ëa", "ක්‍ෂේ"), ("Ë", "ක්‍ෂ"),
    ("Ìda", "ක්‍ෂෝ"), ("Ìd", "ක්‍ෂො"), ("Ìa", "ක්‍ෂේ"), ("Ì", "ක්‍ෂ"),
    ("ft", "ඓ"), ("´", "ඕ"), ("#", "ඃ"), ("{", "ඥ"), ("}", "ඤ"), ("©", "ර්‍ය"), ("CO", "ඣ"),
    ("Æ", "ලු"), ("¨", "ලූ"), ("¢", "ඳි"), ("£", "ඳී"), ("÷", "ඳු"), ("ª", "ඳූ"),
    ("ï", "ම්"), ("ÿ", "දු"), ("È", "දි"), ("§", "දී"), ("¥", "දූ"),
    ("í", "බ්"), ("ì", "බි"), ("î", "බී"), ("ñ", "මි"), ("ó", "මී"),
    ("ò", "ඹ්"), ("ô", "ඹි"), ("ö", "ඹී"), ("ù", "වී"), ("ú", "වි"), ("õ", "ව්"),
    ("Ü", "ට්"), ("á", "ටි"), ("à", "ටී"), ("â", "ඩ්"), ("ä", "ඩි"), ("ã", "ඩී"),
    ("å", "ඬ්"), ("ç", "ඬි"), ("é", "ඬී"), ("É", "ච්"), ("Ñ", "චි"), ("Ö", "චී"),
    ("–", "ජ්"), ("Ê", "ජ්"), ("ð", "ජි"), ("Ô", "ජී"), ("„", "ජී"), ("”", "ණී"),
    ("è", "ධ්"), ("ê", "ධි"), ("ë", "ධී"), ("À", "ඨි"), ("Á", "ඨී"), ("Î", "ඪී"),
    ("Ò", "ථී"), ("Ó", "ථී"), ("Ú", "ඵී"), ("Ý", "ඵි"), ("‰", "ඡි"), ("™", "ඤු"),
    ("Ä", "ඛ්"), ("Å", "ඛි"), ("Ç", "ඛී"), ("¾", "ර්"), ("ß", "රි"), ("Í", "රී"),
    ("Ù", "ඞ්"), ("û", "ඞ්"), ("ü", "ඞී"), ("þ", "ඡ්"), ("ý", "ඡි"), ("Â", "ඡී"),
    ("re", "රු"), ("rE", "රූ"), ("wd", "ආ"), ("we", "ඇ"), ("wE", "ඈ"), ("w", "අ"),
    ("b", "ඉ"), ("B", "ඊ"), ("W!", "ඌ"), ("W", "උ"),
    ("ta", "ඒ"), ("t", "එ"), ("Ta", "ඕ"), ("T!a", "ඖ"), ("T!", "ඖ"), ("T", "ඔ"),
]

FM_LEGACY_CONS = {
    "l": "ක", "L": "ඛ", ".": "ග", ">": "ඝ", "p": "ච", "P": "ඡ", "c": "ජ", "C": "ඣ",
    "g": "ට", "G": "ඨ", "v": "ඩ", "V": "ඪ", ";": "ත", ":": "ථ", "o": "ද", "O": "ධ",
    "k": "න", "K": "ණ", "m": "ප", "M": "ඵ", "n": "බ", "N": "භ", "u": "ම", "h": "ය",
    "r": "ර", ",": "ල", "<": "ළ", "j": "ව", "i": "ස", "Y": "ශ", "I": "ෂ", "y": "හ",
    "*": "ෆ", "Õ": "ඟ", "~": "ඬ", "|": "ඳ", "[": "ඤ", "U": "ඹ", "R": "ඍ",
}


def _fm_convert_chunk(chunk):
    s = chunk
    for k, v in FM_LEGACY_SPECIAL_PAIRS:
        s = s.replace(k, v)
    for ck, sc in FM_LEGACY_CONS.items():
        s = s.replace("ff" + ck + "%", sc + "්‍රෛ")
        s = s.replace("f" + ck + "%da", sc + "්‍රෝ")
        s = s.replace("f" + ck + "%d", sc + "්‍රො")
        s = s.replace("f" + ck + "%a", sc + "්‍රේ")
        s = s.replace("f" + ck + "%", sc + "්‍රෙ")
        s = s.replace("ff" + ck, sc + "ෛ")
        s = s.replace("f" + ck + "da", sc + "ෝ")
        s = s.replace("f" + ck + "d", sc + "ො")
        s = s.replace("f" + ck + "a", sc + "ේ")
        s = s.replace("f" + ck, sc + "ෙ")
    for ck, sc in FM_LEGACY_CONS.items():
        for suf, rep in (
            ("%da", "්‍රා්"), ("%d", "්‍රා"), ("%e", "්‍රැ"), ("%E", "්‍රෑ"),
            ("%s", "්‍රි"), ("%S", "්‍රී"), ("%q", "්‍රු"), ("%Q", "්‍රූ"),
            ("%=", "්‍රු"), ("%+", "්‍රූ"), ("%a", "්‍ර්"), ("%", "්‍ර"),
            ("da", "ා්"), ("d", "ා"), ("e", "ැ"), ("E", "ෑ"),
            ("s", "ි"), ("S", "ී"), ("q", "ු"), ("Q", "ූ"),
            ("=", "ු"), ("+", "ූ"), ("a", "්"), ("H", "්‍ය"), ("", ""),
        ):
            s = s.replace(ck + suf, sc + rep)
    return s.replace("x", "ං").replace("H", "ඃ").replace("'", ".").replace("`", "!")


def _maybe_convert_fm_abhaya_lines(lines, en_freq=None):
    """Detect and convert Legacy FM-Abhaya SRT lines into Unicode Sinhala before translation."""
    joined = " ".join(lines[:20])
    if not joined or re.search(r"[\u0D80-\u0DFF\u0B80-\u0BFF\u0900-\u097F]", joined):
        return lines
    strict_fm = len(re.findall(r"[ÿÕÙÝþßÆ§¥¢£÷ªËÌÔÈÉÑÖÄÅÇÍÎÐÚðÞ]", joined))
    clusters = len(re.findall(r"[A-Za-z]\.[%A-Za-z]|[A-Za-z];[A-Za-z=+]|;=|\.=|l=|ff[.,;<]", joined))
    en_stops = len(re.findall(r"\b(?:the|is|are|was|were|you|your|and|that|this|with|for|not|have|from|they|but)\b", joined, flags=re.I))
    ascii_hints = len(re.findall(r"\b[a-z]{1,4}\.(?=\s|$)|f[.,;<][a-zA-Z]|w[dEe][a-zA-Z]", joined))
    if not (strict_fm >= 2 or clusters >= 1 or (en_stops == 0 and (strict_fm + ascii_hints) >= 2)):
        return lines

    out_lines = []
    for ln in lines:
        toks = []
        for tok in ln.split():
            m = re.match(r"^([A-Za-z]{3,})([.,?!']*)$", tok)
            if m:
                conv = _fm_convert_chunk(m.group(1))
                low = m.group(1).lower()
                if re.search(r"[A-Za-z]", conv) or re.match(r"^[\u0DCA-\u0DDF\u200D]", conv) or (en_freq and en_freq.get(low, 999999) <= 12000):
                    toks.append(tok)
                    continue
            toks.append(_fm_convert_chunk(tok))
        out_lines.append(" ".join(toks))
    return out_lines


def translate_srt_file(input_srt_path, target_language="Sinhala"):
    with open(input_srt_path, "r", encoding="utf-8-sig", errors="replace") as f:
        raw_srt = f.read()

    raw_srt = raw_srt.replace("\r\n", "\n").replace("\r", "\n").strip()
    blocks_raw = [b.strip() for b in re.split(r"\n\s*\n", raw_srt) if b.strip()]
    ts_re = re.compile(r"(\d{1,2}:\d{2}:\d{2}[.,]\d{1,3})\s*-->\s*(\d{1,2}:\d{2}:\d{2}[.,]\d{1,3})")

    parsed = []
    for blk in blocks_raw:
        t_range = ""
        txt_lines = []
        for ln in blk.splitlines():
            ls = ln.strip()
            if not ls:
                continue
            if ts_re.search(ls):
                t_range = ls
            elif not ls.isdigit():
                txt_lines.append(ls)
        if t_range and txt_lines:
            parsed.append({"timeRange": t_range, "text": " ".join(txt_lines)})

    if not parsed:
        return {"success": False, "error": "No valid SRT subtitle blocks found.", "srt": ""}

    si_freq, en_freq, _ = load_lexicons()
    raw_lines = _maybe_convert_fm_abhaya_lines([b["text"] for b in parsed], en_freq=en_freq)
    src_nllb = detect_text_nllb_lang(raw_lines)
    tgt_nllb = map_lang_to_nllb(target_language)
    is_si_target = (tgt_nllb == "sin_Sinh")
    out_texts = translate_lines_hybrid(raw_lines, src_nllb, tgt_nllb, preserve_english_terms=is_si_target, si_freq=si_freq)

    out_blocks = []
    clean_lang = "Sinhala" if tgt_nllb == "sin_Sinh" else ("Tamil" if tgt_nllb == "tam_Taml" else "English")
    for idx, (blk, src_txt, txt_tr) in enumerate(zip(parsed, raw_lines, out_texts), 1):
        clean_t = sanitize_caption_text(txt_tr, clean_lang) or src_txt or blk["text"]
        out_blocks.append(f"{idx}\n{blk['timeRange']}\n{clean_t}")

    return {"success": True, "srt": "\n\n".join(out_blocks), "blocks": len(out_blocks)}


if __name__ == "__main__":
    if len(sys.argv) >= 4 and sys.argv[1] == "--nllb-batch":
        in_p, out_p = sys.argv[2], sys.argv[3]
        with open(in_p, "r", encoding="utf-8") as f:
            payload = json.load(f)
        out_lns = nllb_translate_lines(
            payload.get("lines", []),
            payload.get("src", "eng_Latn"),
            payload.get("tgt", "sin_Sinh"),
            preserve_english_terms=bool(payload.get("protect", True)),
        )
        with open(out_p, "w", encoding="utf-8") as f:
            json.dump({"lines": out_lns}, f, ensure_ascii=False)
        sys.exit(0)

    if len(sys.argv) >= 2 and sys.argv[1] == "--translate":
        if len(sys.argv) < 3:
            print(json.dumps({"success": False, "error": "Missing SRT path"}, ensure_ascii=False))
            sys.exit(1)
        srt_path = sys.argv[2]
        t_lang = sys.argv[3] if len(sys.argv) > 3 else "Sinhala"
        try:
            print(json.dumps(translate_srt_file(srt_path, t_lang), ensure_ascii=False))
        except Exception as exc:
            print(json.dumps({"success": False, "error": str(exc)}, ensure_ascii=False))
            sys.exit(1)
        sys.exit(0)

    if len(sys.argv) < 2:
        print("Usage: python mms_engine.py <audio_or_video_file> [target_language] [words_limit] [ffmpeg_cmd]", file=sys.stderr)
        sys.exit(1)

    media_fp = sys.argv[1]
    t_lang = sys.argv[2] if len(sys.argv) > 2 else "Sinhala"
    try:
        w_lim = int(sys.argv[3]) if len(sys.argv) > 3 else 1
    except ValueError:
        w_lim = 1
    ff_bin = sys.argv[4] if len(sys.argv) > 4 else "ffmpeg"

    try:
        res = transcribe_and_align(media_fp, target_language=t_lang, words_limit=w_lim, ffmpeg_cmd=ff_bin)
        print(json.dumps(res, ensure_ascii=False))
    except Exception as exc:
        print(json.dumps({"error": str(exc), "srt": "", "words": []}, ensure_ascii=False))
        sys.exit(1)
