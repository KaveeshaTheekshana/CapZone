#!/usr/bin/env python3
"""
CapZone Studio Speech & Subtitle Engine (Gemini Multimodal + Silero VAD Time-Anchoring)
- Auto-detects spoken languages directly from audio (Sinhala, Singlish, Tamil, Hindi, English, etc.)
- Uses Silero VAD local timestamps + crisp 24kHz 48kbps MP3 chunks for maximum consonant & pillam clarity
- Preserves spoken English words in standard English script while enforcing strict Sinhala Unicode spelling.
"""

import base64
from concurrent.futures import ThreadPoolExecutor, as_completed
import ctypes
import gc
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")

if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
SAMPLE_RATE = 16000
VAD_FRAME_MS = 20
VAD_FRAME_SAMPLES = int(SAMPLE_RATE * VAD_FRAME_MS / 1000)

GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models"
GEMINI_PRIMARY_MODEL = "gemini-3-flash-preview"
GEMINI_FALLBACK_MODEL = "gemini-3.1-flash-lite"
GEMINI_EXTRA_FALLBACK_MODEL = "gemini-2.5-flash"
GEMINI_LITE_TRANSLATE_BATCH = 100

INDIC_NON_SI_RE = re.compile(r"[\u0900-\u0D7F\u0E00-\u0FFF]")
INVISIBLE_ZW_RE = re.compile(r"[\u200B\u200C\u200E\u200F\uFEFF]")
EMOJI_RE = re.compile(r"[\U00010000-\U0010FFFF\u2600-\u27BF\uFE0F]", flags=re.UNICODE)
SYMS_REMOVE_RE = re.compile(
    r"[★☆♪♫♬♩•∙‣◦●○◆◇■□¤¶§†‡※✓✔✕✖❌✅“”\"~^`_*#<>|{}\[\]()\\/=+@$%&\u2013\u2014\u2015\u2026\uFFFD]"
)

ISO_STREAM_LANG_MAP = {
    "tam": "ta", "ta": "ta", "sin": "si", "si": "si", "eng": "en", "en": "en",
    "hin": "hi", "hi": "hi", "tel": "te", "te": "te", "mal": "ml", "ml": "ml",
    "kan": "kn", "kn": "kn", "kor": "ko", "ko": "ko", "jpn": "ja", "ja": "ja",
    "chi": "zh", "zho": "zh", "zh": "zh", "spa": "es", "es": "es", "fra": "fr",
    "fr": "fr", "deu": "de", "de": "de", "ara": "ar", "ar": "ar", "rus": "ru",
    "ben": "bn", "bn": "bn",
}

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


class GeminiAuthOrQuotaError(RuntimeError):
    def __init__(self, message, status_code=400, quota_status="error"):
        super().__init__(message)
        self.status_code = status_code
        self.quota_status = quota_status


def log_step(msg):
    sys.stderr.write(f"{msg}\n")
    sys.stderr.flush()


def release_memory():
    gc.collect()
    if os.name != "nt":
        try:
            ctypes.CDLL("libc.so.6").malloc_trim(0)
        except Exception:
            pass


def is_sinhala_code(lang_code):
    low = str(lang_code or "").lower()
    return low in ("si", "sinhala", "si-unicode", "si-legacy", "sin_sinh") or "sinhala" in low


def format_srt_time(seconds):
    ms_total = max(0, int(round(seconds * 1000)))
    hrs = ms_total // 3600000
    mins = (ms_total % 3600000) // 60000
    secs = (ms_total % 60000) // 1000
    ms = ms_total % 1000
    return f"{hrs:02d}:{mins:02d}:{secs:02d},{ms:03d}"


def resolve_ffmpeg_candidates(ffmpeg_cmd="ffmpeg"):
    cands = [ffmpeg_cmd, os.path.join(BASE_DIR, "node_modules", "ffmpeg-static", "ffmpeg.exe"), shutil.which("ffmpeg"), "ffmpeg"]
    seen = []
    for c in cands:
        if c and c not in seen and (os.path.isfile(c) or shutil.which(c)):
            seen.append(c)
    return seen or ["ffmpeg"]


def load_gemini_api_key():
    """Read Gemini API key strictly from runtime environment or local .env (never hardcoded)."""
    k = (os.environ.get("GEMINI_API_KEY") or "").strip().strip('"').strip("'")
    if k:
        return k
    env_p = os.path.join(BASE_DIR, ".env")
    if os.path.isfile(env_p):
        try:
            with open(env_p, "r", encoding="utf-8", errors="ignore") as f:
                for raw in f:
                    ln = raw.strip()
                    if not ln or ln.startswith("#") or "=" not in ln:
                        continue
                    name, val = ln.split("=", 1)
                    if name.strip() == "GEMINI_API_KEY" and val.strip():
                        return val.strip().strip('"').strip("'")
        except Exception:
            pass
    return ""


def probe_media_duration(media_path, ffmpeg_cmd="ffmpeg"):
    for ff in resolve_ffmpeg_candidates(ffmpeg_cmd):
        try:
            p = subprocess.run([ff, "-i", media_path], capture_output=True, text=True, timeout=12)
            m = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", p.stderr or "")
            if m:
                return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))
        except Exception:
            pass
    return 0.0


def extract_pcm_wav(media_path, out_wav_path, ffmpeg_cmd="ffmpeg", sample_rate=24000):
    last_err = None
    for ff in resolve_ffmpeg_candidates(ffmpeg_cmd):
        try:
            proc = subprocess.run(
                [ff, "-y", "-i", media_path, "-vn", "-ac", "1", "-ar", str(sample_rate), "-acodec", "pcm_s16le", out_wav_path],
                stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, timeout=600,
            )
            if proc.returncode == 0 and os.path.exists(out_wav_path) and os.path.getsize(out_wav_path) > 44:
                return
            last_err = proc.stderr.decode("utf-8", errors="replace")[-300:]
        except Exception as exc:
            last_err = str(exc)
    raise RuntimeError(f"Audio extraction failed: {last_err}")


def _get_wav_data_bounds(wav_path):
    """Locate actual PCM 'data' chunk offset & byte size (handles ffmpeg LIST/INFO headers safely)."""
    file_size = os.path.getsize(wav_path)
    if file_size < 12:
        return 44, 0
    with open(wav_path, "rb") as wf:
        hdr = wf.read(min(file_size, 4096))
    if hdr[:4] != b"RIFF" or hdr[8:12] != b"WAVE":
        return 44, max(0, file_size - 44)
    pos = 12
    while pos + 8 <= len(hdr):
        chunk_id = hdr[pos:pos + 4]
        chunk_sz = int.from_bytes(hdr[pos + 4:pos + 8], "little")
        if chunk_id == b"data":
            data_off = pos + 8
            data_sz = min(chunk_sz, max(0, file_size - data_off)) if chunk_sz > 0 else max(0, file_size - data_off)
            return data_off, data_sz
        step = 8 + chunk_sz + (chunk_sz & 1)
        if step <= 8:
            break
        pos += step
    return 44, max(0, file_size - 44)


def encode_wav_segment(source_path, start_sec, end_sec, out_path=None, ffmpeg_cmd="ffmpeg", wav_pcm_path=None, wav_sample_rate=24000, boost_audio=False):
    """Slice exact timeline window directly from decoded PCM WAV in memory -> crisp normalized 24kHz 48kbps MP3 bytes."""
    dur = max(0.3, float(end_sec) - float(start_sec))
    ff = resolve_ffmpeg_candidates(ffmpeg_cmd)[0]
    af_chain = (
        "highpass=f=75,dynaudnorm=f=120:g=15:p=0.92:m=30,volume=1.6"
        if boost_audio
        else "highpass=f=75,dynaudnorm=f=150:g=15:p=0.9:m=20"
    )

    if wav_pcm_path and os.path.exists(wav_pcm_path):
        data_off, data_sz = _get_wav_data_bounds(wav_pcm_path)
        start_samp = max(0, int(round(float(start_sec) * wav_sample_rate)))
        byte_off = data_off + start_samp * 2
        byte_len = min(max(0, (data_off + data_sz) - byte_off), max(1600, int(round(dur * wav_sample_rate)) * 2))
        with open(wav_pcm_path, "rb") as wf:
            wf.seek(byte_off)
            pcm_bytes = wf.read(byte_len) if byte_len > 0 else b""
        if pcm_bytes:
            for af in (af_chain, "highpass=f=70"):
                proc = subprocess.run(
                    [ff, "-y", "-f", "s16le", "-ar", str(wav_sample_rate), "-ac", "1", "-i", "pipe:0",
                     "-af", af, "-c:a", "libmp3lame", "-b:a", "48k", "-f", "mp3", "pipe:1"],
                    input=pcm_bytes, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=90,
                )
                if proc.returncode == 0 and len(proc.stdout) >= 100:
                    return proc.stdout, "audio/mp3"

    # Fallback direct seek if no PCM WAV cache exists
    for af in (af_chain, "highpass=f=70"):
        proc = subprocess.run(
            [
                ff, "-y", "-ss", f"{start_sec:.3f}", "-t", f"{dur:.3f}", "-i", source_path,
                "-vn", "-ac", "1", "-ar", "24000", "-af", af,
                "-c:a", "libmp3lame", "-b:a", "48k", "-f", "mp3", "pipe:1",
            ],
            stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=120,
        )
        if proc.returncode == 0 and len(proc.stdout) >= 100:
            return proc.stdout, "audio/mp3"
    raise RuntimeError("Failed encoding audio chunk")


def measure_wav_signal_stats(wav_path, wav_sample_rate=24000):
    """Measure peak amplitude & 90th-percentile 20ms frame RMS on decoded PCM WAV."""
    import numpy as np
    if not wav_path or not os.path.exists(wav_path):
        return {"total_sec": 0.0, "peak_abs": 0.0, "peak90_rms": 0.0, "rms_max": 0.0}
    data_off, data_sz = _get_wav_data_bounds(wav_path)
    total_samples = max(0, data_sz // 2)
    total_sec = total_samples / float(wav_sample_rate)
    if total_samples <= 0:
        return {"total_sec": total_sec, "peak_abs": 0.0, "peak90_rms": 0.0, "rms_max": 0.0}
    frame_samples = max(160, int(round(wav_sample_rate * (VAD_FRAME_MS / 1000.0))))
    mmap_pcm = np.memmap(wav_path, dtype=np.int16, mode="r", offset=data_off, shape=(total_samples,))
    n_frames = total_samples // frame_samples
    if n_frames <= 0:
        peak_abs = float(np.max(np.abs(mmap_pcm.astype(np.float32))))
        del mmap_pcm
        return {"total_sec": total_sec, "peak_abs": peak_abs, "peak90_rms": peak_abs, "rms_max": peak_abs}
    rms_parts = []
    peak_abs = 0.0
    step_frames = 30000
    for start_f in range(0, n_frames, step_frames):
        end_f = min(n_frames, start_f + step_frames)
        blk = mmap_pcm[start_f * frame_samples : end_f * frame_samples].reshape(-1, frame_samples).astype(np.float32)
        b_peak = float(np.max(np.abs(blk)))
        if b_peak > peak_abs:
            peak_abs = b_peak
        rms_parts.append(np.sqrt(np.mean(blk * blk, axis=1) + 1e-6))
    del mmap_pcm
    frame_rms = np.concatenate(rms_parts)
    nz = frame_rms[frame_rms > 2.0]
    peak90 = float(np.percentile(nz if len(nz) else frame_rms, 90))
    rms_max = float(np.max(frame_rms)) if len(frame_rms) else 0.0
    return {"total_sec": total_sec, "peak_abs": peak_abs, "peak90_rms": peak90, "rms_max": rms_max}


def scan_silero_windows(wav_path, max_win_sec=11.0, merge_gap_sec=0.36, wav_sample_rate=24000):
    """
    Hybrid streaming VAD across full timeline with auto-gain normalization for distant/soft room speech:
    - <= 10 min clips: Silero ONNX VAD (gain-normalized + threshold 0.28) + RMS/full-clip rescue on low coverage
    - > 10 min movies: Vectorized NumPy memmap RMS gate (~1.8-2.5s for 2 hours, <20MB RAM)
    """
    import numpy as np

    data_off, data_sz = _get_wav_data_bounds(wav_path)
    total_samples = max(0, data_sz // 2)
    total_sec = total_samples / float(wav_sample_rate)
    if total_sec < 0.25:
        return [], total_sec

    raw_spans = []
    used_silero = False
    if total_sec <= 600.0:
        try:
            from faster_whisper.vad import VadOptions, get_speech_timestamps
            vad_opts = VadOptions(
                threshold=0.28,
                min_speech_duration_ms=160,
                min_silence_duration_ms=340,
                speech_pad_ms=260,
            )
            with open(wav_path, "rb") as f:
                f.seek(data_off)
                arr = np.frombuffer(f.read(total_samples * 2), np.int16).astype(np.float32) / 32768.0
            if wav_sample_rate != 16000 and len(arr) > 3:
                out_len = int(round(len(arr) * (16000.0 / wav_sample_rate)))
                arr = np.interp(
                    np.linspace(0, len(arr) - 1, out_len, dtype=np.float32),
                    np.arange(len(arr), dtype=np.float32),
                    arr,
                ).astype(np.float32)
            # Auto-normalize soft room-mic audio in-memory so distant speakers are not dropped by Silero VAD
            arr_peak = float(np.max(np.abs(arr))) if len(arr) else 0.0
            if 0.002 <= arr_peak < 0.28:
                gain = min(22.0, 0.70 / arr_peak)
                arr = np.clip(arr * gain, -1.0, 1.0)
            if len(arr) >= 512:
                stamps = get_speech_timestamps(arr, vad_opts)
                for st in stamps:
                    s_t = max(0.0, st["start"] / 16000.0)
                    e_t = min(total_sec, st["end"] / 16000.0)
                    if (e_t - s_t) >= 0.16:
                        raw_spans.append([s_t, e_t])
            used_silero = True
        except Exception:
            used_silero = False

    silero_cov = sum(max(0.0, e - s) for s, e in raw_spans)
    need_rms_fallback = (
        not used_silero
        or not raw_spans
        or (total_sec <= 120.0 and silero_cov < max(1.2, total_sec * 0.22))
    )
    if need_rms_fallback:
        frame_samples = max(160, int(round(wav_sample_rate * (VAD_FRAME_MS / 1000.0))))
        mmap_pcm = np.memmap(wav_path, dtype=np.int16, mode="r", offset=data_off, shape=(total_samples,))
        n_frames = total_samples // frame_samples
        if n_frames <= 0:
            return [], total_sec
        rms_parts = []
        peak_abs = 0.0
        step_frames = 30000
        for start_f in range(0, n_frames, step_frames):
            end_f = min(n_frames, start_f + step_frames)
            blk = mmap_pcm[start_f * frame_samples : end_f * frame_samples].reshape(-1, frame_samples).astype(np.float32)
            b_peak = float(np.max(np.abs(blk)))
            if b_peak > peak_abs:
                peak_abs = b_peak
            rms_parts.append(np.sqrt(np.mean(blk * blk, axis=1) + 1e-6))
        del mmap_pcm
        frame_rms = np.concatenate(rms_parts)
        nz = frame_rms[frame_rms > 3.0]
        floor = float(np.percentile(nz if len(nz) else frame_rms, 12))
        peak90 = float(np.percentile(nz if len(nz) else frame_rms, 90))
        thresh = max(25.0, min(floor * 1.65, peak90 * 0.36)) if peak90 > 30.0 else max(10.0, floor * 1.45)
        active = frame_rms >= thresh
        padded = np.concatenate(([False], active, [False]))
        diffs = np.diff(padded.astype(np.int8))
        starts = np.where(diffs == 1)[0]
        ends = np.where(diffs == -1)[0]
        sec_per_frame = VAD_FRAME_MS / 1000.0
        rms_spans = []
        for sf, ef in zip(starts.tolist(), ends.tolist()):
            sp_s = max(0.0, sf * sec_per_frame - 0.20)
            sp_e = min(total_sec, ef * sec_per_frame + 0.24)
            if (sp_e - sp_s) >= 0.16:
                rms_spans.append([sp_s, sp_e])
        rms_cov = sum(max(0.0, e - s) for s, e in rms_spans)
        if rms_cov > silero_cov:
            raw_spans = rms_spans
        if total_sec <= 65.0 and (not raw_spans or sum(e - s for s, e in raw_spans) < total_sec * 0.35) and (peak_abs >= 60.0 or peak90 >= 8.0):
            raw_spans = [[0.0, total_sec]]
        elif not raw_spans and (peak_abs >= 60.0 or peak90 >= 12.0):
            raw_spans = [[0.0, total_sec]]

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


def pack_vad_chunks(windows, total_sec):
    """
    Group speech windows into speed & quota-optimal timeline batches:
    - <= 10 min clip -> ~160s max span / <= 32 windows
    - <= 2 hour movie -> ~300s max span / <= 45 windows / split at >= 10s silence
      (~16-24 chunks processed concurrently in 2-3 fast parallel waves!)
    """
    if not windows:
        return []
    max_span = 160.0 if total_sec <= 600.0 else 300.0
    max_wins = 32 if total_sec <= 600.0 else 45
    silent_split_gap = 10.0

    chunks = []
    cur = [windows[0]]
    for w in windows[1:]:
        prev_e = cur[-1][1]
        gap = w[0] - prev_e
        new_span = w[1] - cur[0][0]
        if (gap >= silent_split_gap and len(cur) >= 6) or new_span > max_span or len(cur) >= max_wins:
            chunks.append(cur)
            cur = [w]
        else:
            cur.append(w)
    if cur:
        chunks.append(cur)
    return chunks


def clean_sinhala_akshara_rules(text):
    """Enforce crisp Sri Lankan Sinhala alphabet orthography, pillam & ZWJ conjuncts without Indic leaks."""
    if not text:
        return ""
    s = INVISIBLE_ZW_RE.sub("", str(text).strip())
    # Remove accidental non-Sinhala Indic characters (Hindi/Bengali/Tamil/Telugu leaks)
    s = INDIC_NON_SI_RE.sub("", s)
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
    s = SYMS_REMOVE_RE.sub(" ", s)
    if is_sinhala_code(language):
        s = clean_sinhala_akshara_rules(s)
        s = re.sub(r"[^A-Za-z0-9\u0D80-\u0DFF\u200D\s'\-?!.,]", " ", s)
        s = re.sub(r"([A-Za-z0-9])([\u0D80-\u0DFF])", r"\1 \2", s)
        s = re.sub(r"([\u0D80-\u0DFF])([A-Za-z0-9])", r"\1 \2", s)
    else:
        s = re.sub(r"[^\w\s'\-?!.,:;]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def _parse_json_lenient(raw_txt):
    """Parse JSON object/array cleanly and rescue complete items if output hits token edge."""
    s = str(raw_txt or "").strip()
    s = re.sub(r"^```[a-zA-Z]*\s*|\s*```$", "", s).strip()
    try:
        return json.loads(s)
    except Exception:
        pass
    m_obj = re.search(r"(\{[\s\S]*\}|\[[\s\S]*\])", s)
    if m_obj:
        try:
            return json.loads(m_obj.group(1))
        except Exception:
            pass
    # Rescue valid completed `{...}` objects from truncated JSON array
    rescued = []
    for m in re.finditer(r"\{[^{}]*\}", s):
        try:
            obj = json.loads(m.group(0))
            if isinstance(obj, dict):
                rescued.append(obj)
        except Exception:
            pass
    return rescued if rescued else None


def call_gemini_api(parts, api_key, system_instruction="", max_output_tokens=16384, timeout_sec=75.0, usage_tracker=None, thinking_level="low", temperature=0.0):
    """
    Execute a Gemini API generateContent call with model fallback (gemini-3-flash-preview -> gemini-3.1-flash-lite -> gemini-2.5-flash),
    Gemini 3 thinkingLevel support, rate-limit retry, and exact token/request tracking.
    """
    if not api_key:
        raise GeminiAuthOrQuotaError("Gemini API Key එක සපයා නැත. කරුණාකර ඔබගේ Profile හි API Key එක add කරන්න.", 400, "missing_key")

    models_to_try = [GEMINI_PRIMARY_MODEL, GEMINI_FALLBACK_MODEL, GEMINI_EXTRA_FALLBACK_MODEL]
    last_err = None

    for m_idx, model in enumerate(models_to_try):
        url = f"{GEMINI_API_BASE}/{model}:generateContent?key={urllib.parse.quote(api_key, safe='')}"
        include_thinking = True

        for attempt in range(3):
            gen_cfg = {
                "temperature": float(temperature),
                "maxOutputTokens": max_output_tokens,
                "responseMimeType": "application/json",
            }
            if include_thinking:
                if "3" in model:
                    gen_cfg["thinkingConfig"] = {"thinkingLevel": thinking_level or "low"}
                elif "2.5" in model:
                    gen_cfg["thinkingConfig"] = {"thinkingBudget": 0 if thinking_level in ("minimal", "low") else 256}

            payload = {
                "contents": [{"role": "user", "parts": parts}],
                "generationConfig": gen_cfg,
            }
            if system_instruction:
                payload["systemInstruction"] = {"parts": [{"text": system_instruction}]}

            body_bytes = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            if usage_tracker is not None:
                wait_for = float(usage_tracker.get("cooldown_until", 0.0) or 0.0) - time.time()
                if wait_for > 0:
                    time.sleep(min(wait_for, 12.0))
            req = urllib.request.Request(url, data=body_bytes, headers={"Content-Type": "application/json"})
            try:
                with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
                    body = json.loads(resp.read().decode("utf-8", "replace"))
                usage = body.get("usageMetadata") or {}
                tot_tok = int(usage.get("totalTokenCount") or 0)
                if usage_tracker is not None:
                    with usage_tracker["lock"]:
                        usage_tracker["requests"] += 1
                        usage_tracker["tokens"] += tot_tok
                        usage_tracker["model"] = model
                cands = body.get("candidates") or []
                if not cands:
                    raise RuntimeError("Empty Gemini candidate response")
                resp_parts = (cands[0].get("content") or {}).get("parts", [])
                non_thought = [p.get("text", "") for p in resp_parts if not p.get("thought") and p.get("text")]
                raw_txt = "".join(non_thought) if non_thought else "".join(p.get("text", "") for p in resp_parts)
                parsed = _parse_json_lenient(raw_txt)
                if parsed is not None:
                    return parsed, model
                last_err = RuntimeError("Invalid JSON structure from Gemini")
            except urllib.error.HTTPError as he:
                err_body = he.read().decode("utf-8", "replace")
                msg_l = err_body.lower()
                if he.code in (400, 401, 403) and ("api key" in msg_l or "permission" in msg_l or "unauthenticated" in msg_l):
                    raise GeminiAuthOrQuotaError("ඔබගේ Gemini API Key එක වලංගු නැත හෝ කල් ඉකුත් වී ඇත.", he.code, "invalid_key")
                if he.code == 400 and include_thinking and ("thinking" in msg_l or "budget" in msg_l or "level" in msg_l):
                    include_thinking = False
                    continue
                if he.code == 404:
                    last_err = RuntimeError(f"Gemini model {model} unavailable (404)")
                    break
                if he.code == 429:
                    last_err = GeminiAuthOrQuotaError(
                        "ඔබගේ Gemini API Free Quota / වේග සීමාව තාවකාලිකව පිරී ඇත. තත්පර කිහිපයකින් නැවත උත්සාහ කරන්න.",
                        429, "rate_limited",
                    )
                    wait_s = 3.0 * (attempt + 1)
                    if usage_tracker is not None:
                        with usage_tracker["lock"]:
                            usage_tracker["cooldown_until"] = max(float(usage_tracker.get("cooldown_until", 0.0) or 0.0), time.time() + wait_s)
                    if attempt < 2:
                        time.sleep(wait_s)
                        continue
                    break
                last_err = RuntimeError(f"Gemini HTTP {he.code}: {err_body[:200]}")
                if he.code >= 500 and attempt < 2:
                    time.sleep(1.5)
                    continue
                break
            except Exception as exc:
                last_err = exc
                if attempt < 2:
                    time.sleep(1.2)
                    continue
                break

    if isinstance(last_err, GeminiAuthOrQuotaError):
        raise last_err
    raise RuntimeError(f"Gemini engine error: {last_err}")


def _load_urllib_parse():
    return urllib


def _parse_cue_time(val, default_val=0.0):
    if val is None or isinstance(val, bool):
        return float(default_val)
    if isinstance(val, (int, float)):
        return float(val)
    s = str(val).strip().lower().rstrip("s").replace(",", ".")
    if not s:
        return float(default_val)
    if ":" in s:
        parts = s.split(":")
        try:
            if len(parts) == 2:
                return float(parts[0]) * 60.0 + float(parts[1])
            if len(parts) == 3:
                return float(parts[0]) * 3600.0 + float(parts[1]) * 60.0 + float(parts[2])
        except ValueError:
            return float(default_val)
    try:
        return float(s)
    except ValueError:
        return float(default_val)


def _transcribe_gemini_chunk(chunk_idx, total_chunks, media_src_path, chunk_wins, target_language, api_key, ffmpeg_cmd, usage_tracker, wav_pcm_path=None, boost_audio=False, thinking_level="low", rescue_mode=False):
    _load_urllib_parse()
    c_start = max(0.0, chunk_wins[0][0] - 0.15)
    c_end = chunk_wins[-1][1] + 0.15
    rel_dur = max(0.5, c_end - c_start)

    mp3_bytes, mime = encode_wav_segment(
        media_src_path, c_start, c_end, ffmpeg_cmd=ffmpeg_cmd,
        wav_pcm_path=wav_pcm_path, wav_sample_rate=24000, boost_audio=boost_audio
    )
    b64 = base64.b64encode(mp3_bytes).decode("ascii")
    del mp3_bytes

    vad_lines = "\n".join(f"W{i}: {max(0.0, ws - c_start):.2f}->{max(0.1, we - c_start):.2f}" for i, (ws, we) in enumerate(chunk_wins))
    target_is_si = is_sinhala_code(target_language)
    rescue_note = (
        "\nIMPORTANT AUDIO RECOVERY NOTE: This clip may have soft, distant phone-mic, or reverberant speech. "
        "Listen very carefully and transcribe ALL audible spoken dialogue.\n"
        if rescue_mode else ""
    )

    if target_is_si:
        sys_inst = (
            "You are an elite verbatim Sri Lankan Sinhala & English subtitle transcriber. "
            "Listen with extreme precision to EVERY spoken syllable, consonant, vowel, and English word.\n"
            "CRITICAL ACCURACY RULES:\n"
            "1. TRANSCRIBE REAL SPEECH ACCURATELY: Transcribe ALL clearly audible human speech (including soft, distant phone recordings or reading aloud). "
            "Only return empty cues {\"lang\":\"none\",\"cues\":[]} if there is genuinely NO spoken dialogue at all (pure silence or music only).\n"
            "2. 100% PERFECT SINHALA ORTHOGRAPHY: Use ONLY authentic Sinhala Unicode letters (අ-ෆ) with EXACT පිල්ලම් (ඇලපිල්ල ා, ඇදය ැ/ෑ, ඉස්පිල්ල ි/ී, පාපිල්ල ු/ූ, කොම්බුව ෙ/ේ/ෛ/ො/ෝ, හල් කිරීම ්, රකාරාංශය ්‍ර, යංශය ්‍ය, අනුස්වාරය ං, සංඥක අකුරු ඟ/ඳ/ඬ/ඹ). Verify short/long vowels, ණ/න, ළ/ල, ශ/ෂ/ස (e.g., ඉංග්‍රීසි, විෂයට, ප්‍රශ්න, කොට්ඨාස, සුවිශේෂී, සාමකාමීව). NEVER write garbled phonetic guesses.\n"
            "3. MANDATORY ENGLISH-IN-ENGLISH RULE: Whenever the speaker speaks ANY English word, phrase, brand, subject, or interjection (even with a Sri Lankan accent, e.g., same, Champions, English, right, OK, class, paper, teacher, school, phone, WhatsApp, YouTube, TikTok, Facebook, video, audio, channel, download, upload, quality, link, update, online, software, actually, but, so, part, number), write that English word accurately in plain ENGLISH letters (Latin script, e.g. \"ඒ same Champions\", \"මගේ YouTube channel එක\", \"නැත්තේ නැහැ. right?\") — NEVER transliterate English words into Sinhala script (NEVER write චමින්පස්, සේම්, රයිට්, ඊපැ, වීඩියෝ, පේපර්, ක්ලාස්)!\n"
            "4. Conversational Tone & Timing: Keep natural everyday spoken Sri Lankan Sinhala and map timestamps strictly inside the clip timeline."
            + rescue_note
        )
        prompt = (
            f"Clip duration: {rel_dur:.2f}s. Detected speech windows in seconds:\n{vad_lines}\n\n"
            "Return ONLY valid JSON object:\n"
            '{"lang":"<detected iso code e.g. si|en|ta|hi|none>","cues":[{"s":float_start,"e":float_end,"t":"verbatim caption"}]}\n'
            "Split ALL spoken dialogue into concise natural subtitle cues with accurate start->end seconds."
        )
    else:
        sys_inst = (
            "You are an elite verbatim multilingual movie & video subtitler. Listen carefully to every spoken word "
            "(even soft, distant, or phone-recorded voices in Sinhala, English, Tamil, Hindi, etc.), "
            "auto-detect spoken language(s), and transcribe or translate accurately into natural conversational English subtitles.\n"
            "Only return {\"lang\":\"none\",\"cues\":[]} if there is genuinely zero spoken dialogue at all."
            + rescue_note
        )
        prompt = (
            f"Clip duration: {rel_dur:.2f}s. Detected speech windows in seconds:\n{vad_lines}\n\n"
            "Return ONLY valid JSON object:\n"
            '{"lang":"<detected iso code>","cues":[{"s":float_start,"e":float_end,"t":"English subtitle"}]}\n'
            "Transcribe/translate all spoken speech accurately into concise cues with start->end seconds."
        )

    parts = [{"inlineData": {"mimeType": mime, "data": b64}}, {"text": prompt}]
    parsed, model_used = call_gemini_api(
        parts, api_key, system_instruction=sys_inst, max_output_tokens=16384,
        timeout_sec=85.0, usage_tracker=usage_tracker,
        thinking_level=thinking_level, temperature=(0.1 if rescue_mode else 0.0),
    )

    if isinstance(parsed, dict):
        raw_cues = parsed.get("cues") or parsed.get("subtitles") or parsed.get("segments") or parsed.get("items") or []
        if not raw_cues and ("t" in parsed or "text" in parsed):
            raw_cues = [parsed]
        det_lang = str(parsed.get("lang", "")).lower().strip()
    elif isinstance(parsed, list):
        raw_cues = parsed
        det_lang = ""
    else:
        raw_cues = []
        det_lang = ""

    clean_cues = []
    clean_lang = "Sinhala" if target_is_si else "English"
    for item in raw_cues:
        if not isinstance(item, dict):
            continue
        raw_text = item.get("t") or item.get("text") or item.get("caption") or item.get("subtitle") or item.get("translation") or ""
        txt = sanitize_caption_text(str(raw_text), clean_lang)
        if not txt:
            continue
        rs = _parse_cue_time(item.get("s") if item.get("s") is not None else (item.get("start") if item.get("start") is not None else item.get("startTime")), 0.0)
        re_t = _parse_cue_time(item.get("e") if item.get("e") is not None else (item.get("end") if item.get("end") is not None else item.get("endTime")), rs + 1.5)
        rs = max(0.0, min(rel_dur, rs))
        re_t = max(rs + 0.18, min(rel_dur + 0.15, re_t))
        abs_s = round(c_start + rs, 3)
        abs_e = round(c_start + re_t, 3)
        clean_cues.append({"start": abs_s, "end": abs_e, "text": txt})

    # Re-anchor boundaries tightly onto verified local Silero VAD range
    if clean_cues:
        vad_min, vad_max = chunk_wins[0][0], chunk_wins[-1][1]
        for q in clean_cues:
            q["start"] = round(max(vad_min, min(vad_max - 0.15, q["start"])), 3)
            q["end"] = round(max(q["start"] + 0.18, min(vad_max + 0.12, q["end"])), 3)

    return chunk_idx, det_lang, clean_cues, model_used


def cues_to_words_and_srt(cues, target_language="Sinhala", words_limit=1):
    words = []
    for c in cues:
        toks = [t for t in str(c["text"]).split() if t.strip()]
        if not toks:
            continue
        s, e = float(c["start"]), max(float(c["start"]) + 0.18, float(c["end"]))
        weights = [max(1.5, float(len(re.sub(r"[^A-Za-z0-9\u0D85-\u0DC6]", "", t)))) for t in toks]
        tot_w = sum(weights) or 1.0
        cur_w = 0.0
        for tok, w in zip(toks, weights):
            f0 = cur_w / tot_w
            cur_w += w
            f1 = cur_w / tot_w
            ws = round(s + f0 * (e - s), 3)
            we = round(max(ws + 0.08, s + f1 * (e - s)), 3)
            words.append({"word": tok, "start": ws, "end": we})

    for i in range(1, len(words)):
        prev, curr = words[i - 1], words[i]
        if prev["end"] >= curr["start"]:
            prev["end"] = max(prev["start"] + 0.05, round(curr["start"] - 0.02, 3))
        if curr["end"] <= curr["start"]:
            curr["end"] = round(curr["start"] + 0.14, 3)

    cards = []
    cur, c_start, c_end = [], None, None
    w_lim = max(1, int(words_limit or 1))
    for w_obj in words:
        w_txt, ws, we = w_obj["word"], w_obj["start"], w_obj["end"]
        gap = (ws - c_end) if c_end is not None else 0.0
        cur_chars = sum(len(x) for x in cur) + max(0, len(cur) - 1)
        if cur and (len(cur) >= w_lim or (len(cur) >= 2 and cur_chars >= 32) or gap > 0.48 or (we - c_start) > 4.2):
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
    return words, "\n\n".join(entries)


def transcribe_and_align(media_path, target_language="Sinhala", words_limit=1, ffmpeg_cmd="ffmpeg", api_key=None):
    gemini_key = (api_key or "").strip() or load_gemini_api_key()
    if not gemini_key:
        raise GeminiAuthOrQuotaError("Gemini API Key එකක් Add කර නැත. කරුණාකර Profile වෙත ගොස් ඔබගේ Gemini API Key එක Save කරන්න.", 400, "missing_key")

    fd, tmp_wav = tempfile.mkstemp(prefix="cz_aud_", suffix=".wav")
    os.close(fd)
    usage_tracker = {"requests": 0, "tokens": 0, "model": GEMINI_PRIMARY_MODEL, "lock": threading.Lock(), "cooldown_until": 0.0}
    try:
        log_step(f"[STEP] Audio extract from {os.path.basename(media_path)}...")
        extract_pcm_wav(media_path, tmp_wav, ffmpeg_cmd=ffmpeg_cmd, sample_rate=24000)

        sig_stats = measure_wav_signal_stats(tmp_wav, wav_sample_rate=24000)
        has_audible_signal = (sig_stats["total_sec"] >= 0.30) and (sig_stats["peak_abs"] >= 45.0 or sig_stats["peak90_rms"] >= 5.0)
        log_step(f"[STEP] Audio signal stats: dur={sig_stats['total_sec']:.2f}s peak={sig_stats['peak_abs']:.0f} rms90={sig_stats['peak90_rms']:.1f}")

        windows, total_sec = scan_silero_windows(tmp_wav, max_win_sec=8.0, merge_gap_sec=0.32, wav_sample_rate=24000)
        log_step(f"[STEP] Speech scan found {len(windows)} voice sections across {round(total_sec, 1)}s.")
        if not windows and total_sec >= 0.30 and total_sec <= 90.0 and has_audible_signal:
            windows = [[0.0, total_sec]]
            log_step("[STEP] Speech scan using full short-clip window fallback.")
        if not windows:
            return {
                "srt": "", "en_srt": "", "si_srt": "", "words": [],
                "reason": "no_audio_signal" if not has_audible_signal else "no_speech_in_audio",
                "api_requests_used": 0, "tokens_used": 0,
            }

        chunks = pack_vad_chunks(windows, total_sec)
        total_chunks = len(chunks)
        log_step(f"[STEP] Language profile ready (Auto language detection across {total_chunks} smart audio batch{'es' if total_chunks > 1 else ''})...")
        log_step(f"[STEP] Stage 1 Speech listening ({total_chunks} smart chunks)...")

        results_by_idx = {}
        lang_votes = {}
        done_cnt = 0
        max_workers = min(8, total_chunks)
        with ThreadPoolExecutor(max_workers=max_workers) as pool:
            futs = [
                pool.submit(_transcribe_gemini_chunk, idx, total_chunks, media_path, cw, target_language, gemini_key, ffmpeg_cmd, usage_tracker, tmp_wav)
                for idx, cw in enumerate(chunks)
            ]
            for fut in as_completed(futs):
                c_idx, det_lang, cues, _ = fut.result()
                results_by_idx[c_idx] = cues
                if det_lang:
                    lang_votes[det_lang] = lang_votes.get(det_lang, 0) + max(1, len(cues))
                done_cnt += 1
                log_step(f"[STEP] Stage 1 Speech {done_cnt}/{total_chunks}...")

        all_cues = []
        for idx in range(total_chunks):
            all_cues.extend(results_by_idx.get(idx, []))

        # Boosted Full-Timeline Rescue Pass when Stage 1 produces 0 cues despite non-silent audio
        if not all_cues and has_audible_signal and total_sec <= 240.0:
            log_step("[WARN] Stage 1 returned 0 cues; running boosted full-clip speech rescue pass...")
            rescue_wins = []
            cur_t = 0.0
            while cur_t < total_sec - 0.15:
                nxt_t = min(total_sec, cur_t + 9.5)
                rescue_wins.append([cur_t, nxt_t])
                cur_t = nxt_t
            if rescue_wins:
                rescue_chunks = pack_vad_chunks(rescue_wins, total_sec)
                for r_idx, r_cw in enumerate(rescue_chunks):
                    _, det_lang, r_cues, _ = _transcribe_gemini_chunk(
                        r_idx, len(rescue_chunks), media_path, r_cw, target_language,
                        gemini_key, ffmpeg_cmd, usage_tracker, tmp_wav,
                        boost_audio=True, thinking_level="medium", rescue_mode=True,
                    )
                    all_cues.extend(r_cues)
                    if det_lang:
                        lang_votes[det_lang] = lang_votes.get(det_lang, 0) + max(1, len(r_cues))

        all_cues.sort(key=lambda x: x["start"])
        for i in range(1, len(all_cues)):
            if all_cues[i - 1]["end"] > all_cues[i]["start"]:
                all_cues[i - 1]["end"] = max(all_cues[i - 1]["start"] + 0.12, round(all_cues[i]["start"] - 0.02, 3))

        target_is_si = is_sinhala_code(target_language)
        words, out_srt = cues_to_words_and_srt(all_cues, target_language=target_language, words_limit=words_limit)
        det_main = max(lang_votes.items(), key=lambda x: x[1])[0] if lang_votes else ("si" if target_is_si else "en")

        log_step(f"[STEP] Sync ready: {len(words)} words synchronized ({usage_tracker['requests']} API calls).")
        return {
            "srt": out_srt,
            "si_srt": out_srt if target_is_si else "",
            "en_srt": out_srt if not target_is_si else "",
            "words": words,
            "reason": "ok" if out_srt else ("no_audio_signal" if not has_audible_signal else "no_speech_in_audio"),
            "detected_language": det_main,
            "api_requests_used": usage_tracker["requests"],
            "tokens_used": usage_tracker["tokens"],
            "model_used": usage_tracker["model"],
            "duration_sec": round(total_sec, 2),
        }
    finally:
        try:
            if tmp_wav and os.path.exists(tmp_wav):
                os.remove(tmp_wav)
        except Exception:
            pass
        release_memory()
        try:
            if os.path.exists(tmp_wav):
                os.remove(tmp_wav)
        except Exception:
            pass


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


def _maybe_convert_fm_abhaya_lines(lines):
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
                if re.search(r"[A-Za-z]", conv) or re.match(r"^[\u0DCA-\u0DDF\u200D]", conv):
                    toks.append(tok)
                    continue
            toks.append(_fm_convert_chunk(tok))
        out_lines.append(" ".join(toks))
    return out_lines


def _translate_batch_gemini(batch_items, tgt_name, tgt_is_si, api_key, usage_tracker):
    _load_urllib_parse()
    if tgt_is_si:
        sys_inst = (
            "You are an expert Sri Lankan movie & video subtitle translator. "
            "Translate subtitle lines into natural, relatable everyday spoken Sri Lankan Sinhala "
            "(like Facebook/Messenger spoken Sri Lankan Sinhala, never stiff textbook phrasing).\n"
            "STRICT RULES:\n"
            "1. Use ONLY valid Sinhala Unicode alphabet (අ-ෆ with exact පිල්ලම්: ි/ී/ු/ූ/ැ/ෑ/ෙ/ේ/ො/ෝ/්/්‍ර/්‍ය/ං like ප්‍රශ්න, මිත්‍රයා, විශ්වනාත්, කොට්ඨාස). NEVER use Hindi, Devanagari, Tamil, or Telugu characters.\n"
            "2. Keep modern tech/common everyday English words & names (e.g. same, Champions, phone, school, online, update, software, OK, police, office, hospital, YouTube, WhatsApp, TikTok, download, right, class, paper, channel) in English letters when spoken or natural.\n"
            '3. Return ONLY strict JSON: {"items":[{"id":int,"out":str}]} with exact 1-to-1 id mapping.'
        )
    else:
        sys_inst = (
            f"Translate each subtitle item accurately into concise, natural conversational {tgt_name}. "
            'Return ONLY strict JSON: {"items":[{"id":int,"out":str}]} with exact 1-to-1 id mapping.'
        )
    prompt = "Translate these subtitle lines:\n" + json.dumps(batch_items, ensure_ascii=False)
    parsed, model_used = call_gemini_api([{"text": prompt}], api_key, system_instruction=sys_inst, max_output_tokens=16384, timeout_sec=75.0, usage_tracker=usage_tracker)
    items_list = parsed.get("items", []) if isinstance(parsed, dict) else (parsed if isinstance(parsed, list) else [])
    out_map = {}
    for it in items_list:
        if isinstance(it, dict) and "id" in it and "out" in it:
            out_map[int(it["id"])] = str(it["out"]).strip()
    return out_map, model_used


def translate_srt_file(input_srt_path, target_language="Sinhala", api_key=None):
    gemini_key = (api_key or "").strip() or load_gemini_api_key()
    if not gemini_key:
        raise GeminiAuthOrQuotaError("Gemini API Key එකක් Add කර නැත. කරුණාකර Profile වෙත ගොස් ඔබගේ Gemini API Key එක Save කරන්න.", 400, "missing_key")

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

    raw_lines = _maybe_convert_fm_abhaya_lines([b["text"] for b in parsed])
    tgt_is_si = is_sinhala_code(target_language)
    tgt_low = str(target_language or "Sinhala").lower().strip()
    tgt_name = "Sinhala" if tgt_is_si else ("Tamil" if ("ta" in tgt_low) else "English")

    items = [{"id": idx, "src": ln} for idx, ln in enumerate(raw_lines)]
    batches = [items[i:i + GEMINI_LITE_TRANSLATE_BATCH] for i in range(0, len(items), GEMINI_LITE_TRANSLATE_BATCH)]
    usage_tracker = {"requests": 0, "tokens": 0, "model": GEMINI_PRIMARY_MODEL, "lock": threading.Lock()}

    log_step(f"[STEP] Stage 2 Preparing {tgt_name} subtitle translation ({len(batches)} batches)...")
    merged_map = {}
    with ThreadPoolExecutor(max_workers=min(3, len(batches))) as pool:
        futs = [pool.submit(_translate_batch_gemini, b, tgt_name, tgt_is_si, gemini_key, usage_tracker) for b in batches]
        done_b = 0
        for fut in as_completed(futs):
            b_map, _ = fut.result()
            merged_map.update(b_map)
            done_b += 1
            log_step(f"[STEP] Stage 2 Sinhala correction {done_b}/{len(batches)}...")

    clean_lang = "Sinhala" if tgt_is_si else ("Tamil" if tgt_name == "Tamil" else "English")
    out_blocks = []
    for idx, (blk, src_txt) in enumerate(zip(parsed, raw_lines)):
        tr_raw = merged_map.get(idx, src_txt)
        clean_t = sanitize_caption_text(tr_raw, clean_lang) or src_txt or blk["text"]
        out_blocks.append(f"{idx + 1}\n{blk['timeRange']}\n{clean_t}")

    return {
        "success": True,
        "srt": "\n\n".join(out_blocks),
        "blocks": len(out_blocks),
        "api_requests_used": usage_tracker["requests"],
        "tokens_used": usage_tracker["tokens"],
        "model_used": usage_tracker["model"],
    }


if __name__ == "__main__":
    if len(sys.argv) >= 2 and sys.argv[1] == "--translate":
        if len(sys.argv) < 3:
            print(json.dumps({"success": False, "error": "Missing SRT path"}, ensure_ascii=False))
            sys.exit(1)
        srt_path = sys.argv[2]
        t_lang = sys.argv[3] if len(sys.argv) > 3 else "Sinhala"
        try:
            print(json.dumps(translate_srt_file(srt_path, t_lang), ensure_ascii=False))
        except GeminiAuthOrQuotaError as exc:
            print(json.dumps({"success": False, "error": str(exc), "quota_status": exc.quota_status, "code": exc.status_code}, ensure_ascii=False))
            sys.exit(1)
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
    except GeminiAuthOrQuotaError as exc:
        print(json.dumps({"error": str(exc), "quota_status": exc.quota_status, "code": exc.status_code, "srt": "", "words": []}, ensure_ascii=False))
        sys.exit(1)
    except Exception as exc:
        print(json.dumps({"error": str(exc), "srt": "", "words": []}, ensure_ascii=False))
        sys.exit(1)
