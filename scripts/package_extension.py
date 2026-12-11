#!/usr/bin/env python3
"""Package extension/ cleanly into dist/clipwise-extension.zip."""

import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXT_DIR = ROOT / "extension"
DIST_DIR = ROOT / "dist"
OUT_ZIP = DIST_DIR / "clipwise-extension.zip"

EXCLUDED_NAMES = {".DS_Store", "Thumbs.db"}
EXCLUDED_SUFFIXES = {".tmp", ".swp", ".bak"}


def main() -> None:
    if not (EXT_DIR / "manifest.json").exists():
        raise FileNotFoundError(f"Missing manifest.json inside {EXT_DIR}")

    DIST_DIR.mkdir(parents=True, exist_ok=True)
    if OUT_ZIP.exists():
        OUT_ZIP.unlink()

    file_count = 0
    with zipfile.ZipFile(OUT_ZIP, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for path in sorted(EXT_DIR.rglob("*")):
            if path.is_dir():
                continue
            if path.name in EXCLUDED_NAMES or path.suffix in EXCLUDED_SUFFIXES or path.name.startswith("_tmp_"):
                continue
            arcname = path.relative_to(EXT_DIR).as_posix()
            zf.write(path, arcname=arcname)
            file_count += 1

    size_kb = OUT_ZIP.stat().st_size / 1024
    print(f"Packaged {file_count} files into {OUT_ZIP} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    main()
