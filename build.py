#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Build 归家 into a single offline HTML file."""

from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
DIST = ROOT / "dist"

SCRIPT_ORDER = ["core.js", "views.js", "sheets.js", "app.js"]


def read(name: str) -> str:
    path = SRC / name
    if not path.exists():
        raise SystemExit(f"缺少文件: {path}")
    return path.read_text(encoding="utf-8")


def main() -> int:
    template = read("index.html")
    if "<!--STYLE-->" not in template or "<!--SCRIPT-->" not in template:
        raise SystemExit("index.html 缺少 <!--STYLE--> 或 <!--SCRIPT--> 占位符")

    css = read("styles.css")
    js_parts = []
    for name in SCRIPT_ORDER:
        js_parts.append(f"/* ===== {name} ===== */\n" + read(name).strip())
    js = "\n\n".join(js_parts)

    html = template.replace("<!--STYLE-->", "<style>\n" + css.strip() + "\n</style>")
    html = html.replace("<!--SCRIPT-->", "<script>\n" + js + "\n</script>")

    DIST.mkdir(exist_ok=True)
    out = DIST / "index.html"
    out.write_text(html, encoding="utf-8")

    size = out.stat().st_size / 1024
    print(f"built {out}  ({size:.1f} KB)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
