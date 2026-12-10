import gc
import os
import sys

# Ensure rembg always resolves the pre-cached model directory without redundant downloads
os.environ.setdefault("U2NET_HOME", os.path.expanduser("~/.u2net"))

import onnxruntime as ort
from PIL import Image, ImageFilter, ImageOps
from rembg import remove, new_session


def _get_available_ram_mb():
    """Read MemAvailable from /proc/meminfo on Linux so model selection never triggers OOM."""
    try:
        if os.path.exists("/proc/meminfo"):
            with open("/proc/meminfo", "r", encoding="utf-8", errors="ignore") as f:
                for line in f:
                    if line.startswith("MemAvailable:"):
                        kb = float(line.split()[1])
                        return kb / 1024.0
    except Exception:
        pass
    return 4096.0


def _build_low_mem_session_options():
    opts = ort.SessionOptions()
    opts.enable_cpu_mem_arena = False
    opts.enable_mem_pattern = False
    opts.intra_op_num_threads = 1
    opts.inter_op_num_threads = 1
    return opts


def _select_model_tier():
    avail_mb = _get_available_ram_mb()
    if avail_mb >= 1500.0:
        return "isnet-general-use", 1024, ("silueta", "u2netp", "u2net")
    if avail_mb >= 950.0:
        return "silueta", 640, ("u2netp", "u2net")
    return "u2netp", 768, ("silueta",)


def _get_session(primary_model, fallbacks):
    print("[*] Detecting subject edges...", flush=True)
    sess_opts = _build_low_mem_session_options()
    providers = ["CPUExecutionProvider"]
    for name in (primary_model, *fallbacks):
        try:
            return new_session(name, sess_options=sess_opts, providers=providers), name
        except Exception as e:
            print(f"[*] Session fallback notice ({name}): {e}", flush=True)
    return new_session("u2net", sess_options=sess_opts, providers=providers), "u2net"


def _clean_alpha_halo(rgba_img):
    """Suppress faint <6 alpha background dust while preserving crisp semi-transparent hair edges."""
    r, g, b, a = rgba_img.split()
    lut = [0 if i < 6 else (255 if i > 249 else i) for i in range(256)]
    a = a.point(lut)
    rgba_img.putalpha(a)
    return rgba_img


def remove_background(input_path, output_path):
    print("[*] Processing image...", flush=True)
    session = None
    try:
        raw_img = Image.open(input_path)
        raw_img = ImageOps.exif_transpose(raw_img)

        orig_rgba = raw_img.convert("RGBA")
        orig_w, orig_h = orig_rgba.size

        primary_model, max_dim, fallbacks = _select_model_tier()

        infer_rgb = orig_rgba.convert("RGB")
        if max(orig_w, orig_h) > max_dim:
            infer_rgb.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)

        session, active_model = _get_session(primary_model, fallbacks)
        print(f"[*] Removing background ({active_model})...", flush=True)

        # Skip pymatting CPU memory spike (post_process_mask=False) and refine edges cleanly with Pillow
        mask = remove(infer_rgb, session=session, only_mask=True, post_process_mask=False)
        del infer_rgb, session
        session = None
        gc.collect()

        if mask.mode != "L":
            mask = mask.convert("L")
        mask = mask.filter(ImageFilter.GaussianBlur(radius=0.55))
        if mask.size != (orig_w, orig_h):
            mask = mask.resize((orig_w, orig_h), Image.Resampling.LANCZOS)

        orig_rgba.putalpha(mask)
        del mask
        out_img = _clean_alpha_halo(orig_rgba)

        print("[*] Finalizing image...", flush=True)
        out_img.save(output_path, "PNG", compress_level=6)
        del out_img, orig_rgba
        gc.collect()
        print(f"RESULT:{output_path}", flush=True)
    except Exception as e:
        print(f"RESULT:Error: {str(e)}", flush=True)
    finally:
        if session is not None:
            del session
        gc.collect()


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("RESULT:Error: Missing input or output path", flush=True)
        sys.exit(1)

    remove_background(sys.argv[1], sys.argv[2])
