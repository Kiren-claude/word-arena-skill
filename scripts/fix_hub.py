#!/usr/bin/env python3
"""Add an explicit --hub override to build.py."""
from pathlib import Path

p = Path(__file__).resolve().parent / "build.py"
s = p.read_text(encoding="utf-8")
if '"--hub"' not in s:
    needle = '    ap.add_argument("--dump-json", action="store_true", help="also write a cleaned .json next to --out")'
    add = '    ap.add_argument("--hub", default="", help="override the 基地 link, e.g. ./译林版整合.html")\n'
    if needle not in s:
        raise SystemExit("dump-json arg missing")
    s = s.replace(needle, add + needle, 1)
if "if args.hub:" not in s:
    needle = '    html = re.sub(r\'<base\\s+href="[^"]*">\', \'<base href="./">\', html, count=1)'
    add = '''    if args.hub:
        html = html.replace(
            'const href = onDoubao ? "https://4mfh55wbxs1ku.doubao.link/app/app_17keann35e6" : "./index.html";',
            'const href = ' + json.dumps(args.hub, ensure_ascii=False) + ';')
'''
    if needle not in s:
        raise SystemExit("base line missing")
    s = s.replace(needle, add + needle, 1)
p.write_text(s, encoding="utf-8")
print("hub arg ok")
