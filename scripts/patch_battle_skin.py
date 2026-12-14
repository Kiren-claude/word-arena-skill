#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""给 WORD ARENA 单文件 HTML 追加「战场皮肤」：战斗音效引擎 + 战场背景 + 城堡血量。

适用对象：由本 Skill 模板（assets/word-arena.template.html）生成的竞技场，含 RANK_KEY 等
本册配置的成品也能直接打，不会改动题库、数值、排行榜键、双人触控补丁。

用法：
    python3 scripts/patch_battle_skin.py 单词竞技场.html [更多文件...]
    python3 scripts/build.py --data ... --out out.html --skin   # 构建时一并打上

幂等：已含 <style id="wa-battle-skin"> 的文件会跳过。
"""
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(SCRIPT_DIR)
CSS_PATH = os.path.join(ROOT, "assets", "battle-skin.css")
JS_PATH = os.path.join(ROOT, "assets", "battle-skin.js")

MARK = 'id="wa-battle-skin"'
CSS_NOTE = "<!-- ===== 战场皮肤（音效+战场背景+城堡血量）：仅战场作用域，不改玩法 ===== -->"
JS_NOTE = "/* ===== 战斗音效引擎 + 战场装饰增强（独立补丁） ===== */"

REQUIRED = [
    "function ac(",
    "const sfx",
    "id=\"hpBar1\"",
    "id=\"hpFill1\"",
    "id=\"battlefield\"",
    "id=\"timerNum\"",
    "id=\"homeSound\"",
]


def apply(html, css=None, js=None):
    """把皮肤注入 html 字符串，返回新字符串；已打过的原样返回。"""
    if MARK in html:
        return html
    missing = [k for k in REQUIRED if k not in html]
    if missing:
        raise ValueError("模板结构不匹配，缺少锚点: " + ", ".join(missing))
    if html.count("</head>") != 1:
        raise ValueError("</head> 数量异常，无法定位插入点")
    css = css if css is not None else open(CSS_PATH, encoding="utf-8").read()
    js = js if js is not None else open(JS_PATH, encoding="utf-8").read()

    block = "\n" + CSS_NOTE + '\n<style id="wa-battle-skin">\n' + css + "\n</style>\n"
    out = html.replace("</head>", block + "</head>", 1)
    idx = out.rfind("</script>")
    if idx < 0:
        raise ValueError("找不到 </script>")
    out = out[:idx] + "\n" + JS_NOTE + "\n" + js + "\n" + out[idx:]
    return out


def main(argv):
    files = [a for a in argv[1:] if not a.startswith("-")]
    if not files:
        sys.exit("usage: python3 scripts/patch_battle_skin.py <html> [更多 html]")
    for path in files:
        html = open(path, encoding="utf-8").read()
        if MARK in html:
            print("skip (已含皮肤) " + path)
            continue
        try:
            new = apply(html)
        except ValueError as e:
            print("fail %s: %s" % (path, e))
            continue
        open(path, "w", encoding="utf-8").write(new)
        print("patched %s  %.0fKB -> %.0fKB" % (path, len(html) / 1024, len(new) / 1024))


if __name__ == "__main__":
    main(sys.argv)
