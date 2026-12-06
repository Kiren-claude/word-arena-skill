#!/usr/bin/env python3
"""Refresh the arena skill from the published AI build."""
from pathlib import Path
from urllib.request import Request, urlopen
import json, re

URL = "https://4mfh55wbxs1ku.doubao.link/app/app_17kcr7pkg3x"
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "word-arena.template.html"
DATA = ROOT / "data" / "yilin-words.clean.json"

html = urlopen(Request(URL, headers={"User-Agent": "word-arena-skill-sync/1.0"}), timeout=120).read().decode("utf-8")
data_line = next((x for x in html.splitlines() if x.startswith("const DATA = ") and x.rstrip().endswith(";")), None)
if not data_line:
    raise SystemExit("DATA constant missing")
data = json.loads(data_line[len("const DATA = "):].rstrip(";"))
DATA.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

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

bp = ROOT / "scripts" / "build.py"
s = bp.read_text(encoding="utf-8")
s = s.replace('DEFAULT_TEMPLATE = os.path.join(ROOT, "templates", "template.html")',
              'DEFAULT_TEMPLATE = os.path.join(ROOT, "assets", "word-arena.template.html")')
s = s.replace('ap.add_argument("--template", default=DEFAULT_TEMPLATE, help="template HTML")',
              'ap.add_argument("--template", default=DEFAULT_TEMPLATE, help="full-game template HTML")')
if 'const DATA = __DATA__;' not in s:
    start = s.index('    data = {"themes": themes}\n')
    end = s.index('    out_dir = os.path.dirname(os.path.abspath(args.out))', start)
    new = '''    data = {"themes": themes}\n    try:\n        tpl = open(args.template, encoding="utf-8").read()\n    except OSError as e:\n        sys.exit("missing template file: " + str(e))\n    if "const DATA = __DATA__;" not in tpl:\n        sys.exit("template does not contain const DATA = __DATA__;")\n\n    html = tpl.replace("const DATA = __DATA__;",\n                       "const DATA = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";")\n    html = (html.replace("__TOTAL_WORDS__", str(total_words))\n                .replace("__TOTAL_INFL__", str(total_infl))\n                .replace("__TITLE__", args.title))\n\n'''
    s = s[:start] + new + s[end:]
bp.write_text(s, encoding="utf-8")

(RH := ROOT / "agents").mkdir(exist_ok=True)
(RH / "doubao.yaml").write_text("interface:\n  display_name: 单词竞技场\n", encoding="utf-8")
(RH / "openai.yaml").write_text("interface:\n  display_name: 单词竞技场\n", encoding="utf-8")

sp = ROOT / "SKILL.md"
t = sp.read_text(encoding="utf-8")
if "display_name: 单词竞技场" not in t:
    t = t.replace("name: word-arena\n", "name: word-arena\ndisplay_name: 单词竞技场\n", 1)
t = re.sub(r"^# .+$", "# 单词竞技场", t, count=1, flags=re.M)
if "**AI 出题**" not in t:
    t = t.replace("- **双人同屏**：A/B 两块答题板，先答对先出兵，适合课堂投屏。",
                  "- **双人同屏**：A/B 两块答题板，先答对先出兵，适合课堂投屏。\n- **AI 出题**：右下角「⚡ AI 出题」默认关闭；可接硅基流动、智谱、百度千帆、本地模拟或自定义 OpenAI 兼容接口。API Key 只存本机浏览器，对局中按钮自动隐藏。\n- **基地入口**：首页底部「🏠 基地」跳回词库整合页。", 1)
t = t.replace("在线榜端点在 `src/game.js` 顶部：", "在线榜端点在模板内联脚本顶部：")
t = t.replace("`templates/template.html`", "`assets/word-arena.template.html`")
t = t.replace("`src/style.css`、`src/game.js`", "`assets/word-arena.template.html`")
sp.write_text(t, encoding="utf-8")
print(f"template={OUT.stat().st_size} data={DATA.stat().st_size} skill={sp.stat().st_size}")
