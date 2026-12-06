#!/usr/bin/env python3
"""Keep local relative hub links working after the published app's <base> tag."""
from pathlib import Path

p = Path(__file__).resolve().parent / "build.py"
s = p.read_text(encoding="utf-8")
if 'base href="./"' not in s:
    needle = '    html = (html.replace("__TOTAL_WORDS__", str(total_words))'
    insert = '    html = re.sub(r\'<base\\s+href="[^"]*">\', \'<base href="./">\', html, count=1)\n'
    if needle not in s:
        raise SystemExit("build.py html marker missing")
    s = s.replace(needle, insert + needle, 1)
    p.write_text(s, encoding="utf-8")
print("base fix ok")
