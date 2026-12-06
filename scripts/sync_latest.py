#!/usr/bin/env python3
"""Refresh the arena skill template from the published AI build."""
from pathlib import Path
from urllib.request import Request, urlopen
import re

URL = "https://4mfh55wbxs1ku.doubao.link/app/app_17kcr7pkg3x"
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "word-arena.template.html"

req = Request(URL, headers={"User-Agent": "word-arena-skill-sync/1.0"})
html = urlopen(req, timeout=90).read().decode("utf-8")
html, n = re.subn(r"<title>.*?</title>", "<title>__TITLE__</title>", html, count=1, flags=re.S)
lines = html.splitlines()
hit = 0
for i, line in enumerate(lines):
    if line.startswith("const DATA = ") and line.rstrip().endswith(";"):
        lines[i] = "const DATA = __DATA__;"
        hit += 1
        break
if n != 1 or hit != 1:
    raise SystemExit(f"template markers missing: title={n} data={hit}")
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text("\n".join(lines) + "\n", encoding="utf-8")
print(f"wrote {OUT} ({OUT.stat().st_size} bytes)")
