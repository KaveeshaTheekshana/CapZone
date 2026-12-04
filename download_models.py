#!/usr/bin/env python3
"""
KaveezCloud / CapZone - Offline Speech & Sinhala Orthography Asset Pre-Downloader
Caches all free local models & Sinhala/English word-frequency dictionaries cleanly in low RAM.
"""

import ctypes
import gc
import os
import urllib.request

os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
BASE_DIR = os.path.dirname(os.path.abspath(__file__))


def cleanup():
    gc.collect()
    if os.name != "nt":
        try:
            ctypes.CDLL("libc.so.6").malloc_trim(0)
        except Exception:
            pass


print("==========================================================")
print("Caching KaveezCloud / CapZone Offline Speech & Lexicon Assets...")
print("==========================================================")

from faster_whisper import WhisperModel
from huggingface_hub import snapshot_download
import transformers

from mms_engine import (
    EN_DICT_PATH,
    NLLB_CT2_REPO,
    NLLB_TOK_REPO,
    SI_DICT_PATH,
    SINHASPEECH_CT2_DIR,
    WHISPER_BASE_REPO,
    WHISPER_EN_REPO,
    WHISPER_SMALL_REPO,
    load_w2v_sinhala_onnx,
)

print("[1/4] Downloading Sinhala & English Word-Frequency Dictionaries...")
os.makedirs(os.path.join(BASE_DIR, "dicts"), exist_ok=True)
if not os.path.exists(SI_DICT_PATH):
    urllib.request.urlretrieve(
        "https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/si/si_full.txt",
        SI_DICT_PATH,
    )
if not os.path.exists(EN_DICT_PATH):
    urllib.request.urlretrieve(
        "https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/en/en_50k.txt",
        EN_DICT_PATH,
    )

print("[2/4] Ensuring Sinhala Speech ONNX INT8 & SinhaSpeech CT2 Assets...")
sess, proc = load_w2v_sinhala_onnx()
del sess, proc
if os.path.isfile(os.path.join(SINHASPEECH_CT2_DIR, "model.bin")):
    print(f"      SinhaSpeech CT2 INT8 found at {SINHASPEECH_CT2_DIR}")
else:
    print(f"      [WARN] SinhaSpeech CT2 INT8 not found at {SINHASPEECH_CT2_DIR} (using ONNX CTC + Whisper).")
cleanup()

print("[3/4] Caching Fast Multilingual & Bilingual Speech Models (base.en, base, small)...")
for repo in (WHISPER_EN_REPO, WHISPER_BASE_REPO, WHISPER_SMALL_REPO):
    m = WhisperModel(repo, device="cpu", compute_type="int8")
    del m
    cleanup()

print("[4/4] Caching Sinhala Correction & Translation Assets...")
snapshot_download(NLLB_CT2_REPO)
transformers.AutoTokenizer.from_pretrained(NLLB_TOK_REPO)

print("==========================================================")
print("All CapZone Studio Speech & Sinhala Assets Ready!")
print("==========================================================")
