#!/usr/bin/env python3
"""Render extension/icons/icon.svg into crisp 16, 32, 48, and 128px PNGs."""

from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
ICONS_DIR = ROOT / "extension" / "icons"
SVG_PATH = ICONS_DIR / "icon.svg"
TMP_256_PATH = ICONS_DIR / "_tmp_icon256.png"
SIZES = [16, 32, 48, 128]


def main() -> None:
    if not SVG_PATH.exists():
        raise FileNotFoundError(f"Missing SVG icon at {SVG_PATH}")

    svg_markup = SVG_PATH.read_text(encoding="utf-8")
    html = f"""<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  html, body {{
    margin: 0;
    padding: 0;
    width: 256px;
    height: 256px;
    background: transparent;
    overflow: hidden;
  }}
  svg {{
    display: block;
    width: 256px;
    height: 256px;
  }}
</style>
</head>
<body>{svg_markup}</body>
</html>"""

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 256, "height": 256}, device_scale_factor=1)
        page.set_content(html, wait_until="load")
        page.screenshot(path=str(TMP_256_PATH), omit_background=True)
        browser.close()

    with Image.open(TMP_256_PATH) as base_img:
        rgba = base_img.convert("RGBA")
        for size in SIZES:
            resized = rgba.resize((size, size), Image.Resampling.LANCZOS)
            out_path = ICONS_DIR / f"icon{size}.png"
            resized.save(out_path, format="PNG", optimize=True)
            print(f"Generated {out_path} ({size}x{size})")

    TMP_256_PATH.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
