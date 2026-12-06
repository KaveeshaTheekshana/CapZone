import os
import sys

# Ensure rembg always resolves the pre-cached model directory without redundant downloads
os.environ.setdefault("U2NET_HOME", os.path.expanduser("~/.u2net"))

from PIL import Image, ImageOps
from rembg import remove, new_session

PRIMARY_MODEL = "isnet-general-use"


def _get_session():
    print("[*] Detecting subject edges...", flush=True)
    try:
        return new_session(PRIMARY_MODEL)
    except Exception as e:
        print(f"[*] Primary session notice: {e}", flush=True)
        return new_session("u2net")


def _clean_alpha_halo(rgba_img):
    """Suppress faint <5 alpha background dust while preserving crisp semi-transparent hair edges."""
    r, g, b, a = rgba_img.split()
    lut = [0 if i < 5 else (255 if i > 250 else i) for i in range(256)]
    a = a.point(lut)
    rgba_img.putalpha(a)
    return rgba_img


def remove_background(input_path, output_path):
    print("[*] Processing image...", flush=True)
    try:
        raw_img = Image.open(input_path)
        raw_img = ImageOps.exif_transpose(raw_img)

        orig_rgba = raw_img.convert("RGBA")
        orig_w, orig_h = orig_rgba.size

        # Neural mask networks operate at <= 1024px internally; keeping inference input <= 1280px
        # avoids multi-minute CPU overhead on large DSLR photos while restoring full-res RGBA output.
        infer_rgb = orig_rgba.convert("RGB")
        max_dim = 1280
        if max(orig_w, orig_h) > max_dim:
            infer_rgb.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)

        session = _get_session()
        print("[*] Removing background...", flush=True)

        mask = remove(infer_rgb, session=session, only_mask=True, post_process_mask=True)
        if mask.mode != "L":
            mask = mask.convert("L")
        if mask.size != (orig_w, orig_h):
            mask = mask.resize((orig_w, orig_h), Image.Resampling.LANCZOS)

        orig_rgba.putalpha(mask)
        out_img = _clean_alpha_halo(orig_rgba)

        print("[*] Finalizing image...", flush=True)
        out_img.save(output_path, "PNG", compress_level=6)
        print(f"RESULT:{output_path}", flush=True)
    except Exception as e:
        print(f"RESULT:Error: {str(e)}", flush=True)


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("RESULT:Error: Missing input or output path", flush=True)
        sys.exit(1)

    remove_background(sys.argv[1], sys.argv[2])
