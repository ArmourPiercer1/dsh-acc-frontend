#!/usr/bin/env python3
"""Validate a generated PNG and build a bounded thumbnail.

This helper only reads a path validated by the Node host and writes the
requested thumbnail; it never fetches URLs or evaluates content. Pillow does
the actual decode, so corrupt image data is rejected instead of trusted from
the PNG header alone.
"""
from __future__ import annotations

import argparse
import json
import sys

# Keep Pillow's own decompression guard aligned with the host-side limits.
MAX_PIXELS = 36_000_000


def fail(code: str, message: str) -> dict:
    return {"ok": False, "error": {"code": code, "message": message}}


def inspect_and_thumb(path: str, out: str, max_side: int) -> dict:
    from PIL import Image

    Image.MAX_IMAGE_PIXELS = MAX_PIXELS
    try:
        with Image.open(path) as first:
            if first.format != "PNG":
                return fail("ARTIFACT_TYPE_INVALID", "The image is not a PNG.")
            first.verify()
        with Image.open(path) as image:
            image.load()
            width, height = image.size
            mode = image.mode
            if width <= 0 or height <= 0:
                return fail("IMAGE_DIMENSIONS_INVALID", "The PNG declares an empty image.")
            thumb = image.copy()
        thumb.thumbnail((max_side, max_side), Image.Resampling.LANCZOS)
        if thumb.mode not in ("RGB", "RGBA"):
            thumb = thumb.convert("RGBA" if "A" in thumb.getbands() else "RGB")
        thumb.save(out, format="PNG", optimize=True)
        return {
            "ok": True,
            "width": width,
            "height": height,
            "mode": mode,
            "thumbnail": {"width": thumb.size[0], "height": thumb.size[1]},
        }
    except Exception as exc:  # noqa: BLE001 - reported as a typed refusal, no traceback to the caller
        return fail("IMAGE_DECODE_FAILED", f"{type(exc).__name__}: {exc}")


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--path", required=True)
    parser.add_argument("--out", required=True)
    parser.add_argument("--max", type=int, default=320)
    args = parser.parse_args(argv)
    payload = inspect_and_thumb(args.path, args.out, max(32, min(512, args.max)))
    print(json.dumps(payload, ensure_ascii=False))
    return 0 if payload.get("ok") else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
