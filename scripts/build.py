#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Build the single-file WORD ARENA game from a theme JSON + this Skill's template."""
import argparse
import json
import os
import re
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(SCRIPT_DIR)
DEFAULT_DATA = os.path.join(ROOT, "data", "yilin-words.clean.json")
DEFAULT_CLOZE = os.path.join(ROOT, "data", "cloze-data.json")
DEFAULT_TEMPLATE = os.path.join(ROOT, "assets", "word-arena.template.html")
DEFAULT_OUT = os.path.join(ROOT, "dist", "单词竞技场_WORD_ARENA.html")

IRREGULAR_PP = {
    "be": "been", "bear": "borne", "beat": "beaten", "become": "become",
    "bleed": "bled", "begin": "begun", "bite": "bitten", "blow": "blown",
    "break": "broken", "bring": "brought", "build": "built", "burn": "burnt",
    "buy": "bought", "catch": "caught", "choose": "chosen", "come": "come",
    "cost": "cost", "cut": "cut", "deal": "dealt", "dig": "dug", "do": "done",
    "draw": "drawn", "dream": "dreamt", "drink": "drunk", "drive": "driven",
    "eat": "eaten", "fall": "fallen", "feed": "fed", "feel": "felt",
    "fight": "fought", "find": "found", "fly": "flown", "forget": "forgotten",
    "forgive": "forgiven", "freeze": "frozen", "get": "got", "give": "given",
    "go": "gone", "grow": "grown", "hang": "hung", "have": "had",
    "hear": "heard", "hide": "hidden", "hit": "hit", "hold": "held",
    "hurt": "hurt", "keep": "kept", "know": "known", "lay": "laid",
    "lead": "led", "learn": "learnt", "leave": "left", "lend": "lent",
    "let": "let", "lie": "lain", "light": "lit", "lose": "lost",
    "make": "made", "mean": "meant", "meet": "met", "pay": "paid",
    "put": "put", "read": "read", "ride": "ridden", "ring": "rung",
    "rise": "risen", "run": "run", "say": "said", "see": "seen",
    "sell": "sold", "send": "sent", "set": "set", "shake": "shaken",
    "shine": "shone", "shoot": "shot", "show": "shown", "shut": "shut",
    "sing": "sung", "sink": "sunk", "sit": "sat", "sleep": "slept",
    "speak": "spoken", "spend": "spent", "split": "split", "spread": "spread",
    "stand": "stood", "steal": "stolen", "stick": "stuck", "strike": "struck",
    "sweep": "swept", "swim": "swum", "take": "taken", "teach": "taught",
    "tear": "torn", "tell": "told", "think": "thought", "throw": "thrown",
    "understand": "understood", "wake": "woken", "wear": "worn",
    "weep": "wept", "win": "won", "write": "written",
    "rethink": "rethought", "rebuild": "rebuilt", "retell": "retold",
    "redo": "redone", "rewrite": "rewritten", "resell": "resold",
    "oversee": "overseen", "undergo": "undergone", "undertake": "undertaken",
}

STOP = {
    "the", "and", "you", "that", "this", "with", "have", "for", "not", "but",
    "are", "was", "were", "they", "his", "her", "she", "him", "its", "our",
    "who", "what", "when", "where", "why", "how", "all", "can", "will",
    "would", "could", "should", "may", "might", "must", "shall", "does",
    "did", "done", "been", "being", "there", "their", "them", "then",
    "than", "too", "very", "just", "from", "into", "onto", "over", "under",
    "about", "after", "before", "again", "also", "because", "while", "some",
    "any", "each", "every", "both", "few", "more", "most", "other", "such",
    "only", "own", "same", "so", "up", "down", "out", "off", "on", "at",
    "in", "as", "am", "is", "are", "be", "to", "of", "or", "if", "it",
    "he", "she", "we", "they", "me", "my", "your", "our", "their",
}

POS_MAP = {"n": "名词", "v": "动词", "adj": "形容词", "adv": "副词", "noun": "名词",
           "verb": "动词", "adjective": "形容词", "adverb": "副词"}


def clean_text(s):
    return re.sub(r"\s+", " ", str(s or "")).strip()


def add_infl(infl, typ, form):
    form = clean_text(form).lower()
    typ = clean_text(typ)
    if not form or not typ or not re.fullmatch(r"[a-z][a-z'-]*", form):
        return
    if any(x.get("type") == typ and x.get("word") == form for x in infl):
        return
    infl.append({"type": typ, "word": form})


def add_past_participle(word, infl):
    """Add a past participle when the source only provides the past tense."""
    if any(x.get("type") == "过去分词" for x in infl):
        return
    past = next((x for x in infl if x.get("type") == "过去式"), None)
    if not past:
        return
    base = clean_text(word).lower()
    pp = IRREGULAR_PP.get(base, clean_text(past.get("word")).lower())
    add_infl(infl, "过去分词", pp)


def normalize_themes(raw):
    """Accept {themes:[...]} or a flat list of words."""
    if isinstance(raw, list):
        raw = {"themes": [{"name": "我的词表", "lessons": [{"name": "Unit 1", "words": raw}]}]}
    if not isinstance(raw, dict) or not isinstance(raw.get("themes"), list):
        raise ValueError("data must be {themes:[...]} or a list of words")
    themes = []
    for theme in raw["themes"]:
        lessons = []
        for lesson in theme.get("lessons", []):
            words = []
            for w in lesson.get("words", []):
                if isinstance(w, dict):
                    words.append(w)
            if words:
                lessons.append({"name": clean_text(lesson.get("name")), "words": words})
        if lessons:
            themes.append({"name": clean_text(theme.get("name")) or "我的词表", "lessons": lessons})
    if not themes:
        raise ValueError("no words found in data")
    return {"themes": themes}


def merge_wordlab_fields(item, entry):
    """Merge optional wordlab {pos,wf,pl,past,pp,cl} into one word item."""
    if not entry:
        return
    infl = item.setdefault("infl", [])
    if entry.get("pos"):
        item["pos"] = clean_text(entry.get("pos"))
    for flag in ("pos_all", "plural_q_ok", "verb_ok"):
        if entry.get(flag) is not None:
            item[flag] = entry[flag]
    for pair in entry.get("wf", []) or []:
        if isinstance(pair, (list, tuple)) and len(pair) >= 2:
            add_infl(infl, POS_MAP.get(str(pair[0]).lower(), str(pair[0])), pair[1])
    # 只有审计通过的名词复数才允许进入题库；responds 这类第三人称单数不写入“复数”。
    if entry.get("pl") and entry.get("plural_ok") is True:
        add_infl(infl, "复数", entry["pl"])
    if entry.get("plural_ok") is not None:
        item["plural_ok"] = bool(entry["plural_ok"])
    elif any(x.get("type") == "复数" for x in infl):
        # 旧 wordlab 没有审计标记时，不从它新增复数题；数据里已有的合法 infl 仍保留。
        item["plural_ok"] = True
    if entry.get("past"):
        add_infl(infl, "过去式", entry["past"])
    if entry.get("pp"):
        add_infl(infl, "过去分词", entry["pp"])
    if isinstance(entry.get("cl"), list) and entry["cl"]:
        item["cl"] = entry["cl"]
    if not infl:
        item.pop("infl", None)


def main():
    ap = argparse.ArgumentParser(description="Build a WORD ARENA single-file HTML game.")
    ap.add_argument("--data", default=DEFAULT_DATA, help="theme JSON ({themes:[{name,lessons:[{name,words:[{en,cn,infl,cl}]}]}]})")
    ap.add_argument("--cloze", default=DEFAULT_CLOZE, help="optional cloze-data.json")
    ap.add_argument("--wordlab", default="", help="optional wordlab.json from a vocab-quiz build")
    ap.add_argument("--out", default=DEFAULT_OUT, help="output HTML path")
    ap.add_argument("--title", default="WORD ARENA · 词汇对战", help="browser title")
    ap.add_argument("--template", default=DEFAULT_TEMPLATE, help="full-game template HTML")
    ap.add_argument("--hub", default="", help="override the 基地 link, e.g. ./译林版整合.html")
    ap.add_argument("--dump-json", action="store_true", help="also write a cleaned .json next to --out")
    ap.add_argument("--rank-key", default="", help="每本书独立的排行榜键，如 wordArenaRank_g2winter11_v1")
    ap.add_argument("--hist-key", default="", help="每本书独立的战绩键，如 wordArenaHistory_g2winter11_v1")
    ap.add_argument("--rank-tag", default="", help="在线榜前缀标签，如 高二11单元 → 【高二11单元·竞技场简单】")
    args = ap.parse_args()

    try:
        raw = json.load(open(args.data, encoding="utf-8"))
        raw = normalize_themes(raw)
    except OSError as e:
        sys.exit("cannot read --data: " + str(e))
    except (ValueError, json.JSONDecodeError) as e:
        sys.exit("invalid --data: " + str(e))

    cloze = {}
    if args.cloze and os.path.exists(args.cloze):
        try:
            cloze = json.load(open(args.cloze, encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as e:
            sys.exit("invalid --cloze: " + str(e))

    wordlab = {}
    if args.wordlab:
        try:
            wordlab = json.load(open(args.wordlab, encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as e:
            sys.exit("invalid --wordlab: " + str(e))

    themes, total_words, total_infl = [], 0, 0
    for theme in raw["themes"]:
        lessons = []
        for lesson in theme.get("lessons", []):
            words, seen = [], set()
            for w in lesson.get("words", []):
                if not isinstance(w, dict):
                    continue
                en, cn = clean_text(w.get("en")), clean_text(w.get("cn"))
                if not en or not cn:
                    continue
                if not re.fullmatch(r"[A-Za-z][A-Za-z' -]*", en):
                    continue
                if en.isupper() and len(en) <= 3:
                    en = en.lower()
                key = en.lower()
                if len(key.replace(" ", "")) < 3 or key in STOP or key in seen:
                    continue
                seen.add(key)
                item = {"en": en, "cn": cn}
                infl = []
                for f in w.get("infl", []) or []:
                    if isinstance(f, dict):
                        add_infl(infl, f.get("type"), f.get("word"))
                if infl:
                    item["infl"] = infl
                # 源数据里的审计标记必须保留，否则重建后复数门禁会失效
                if w.get("plural_ok") is not None:
                    item["plural_ok"] = bool(w["plural_ok"])
                elif any(x.get("type") == "复数" for x in infl):
                    item["plural_ok"] = True
                # 词性与出题资格必须保留，避免重建后退回“有词形就出题”。
                for flag in ("pos", "pos_all", "plural_q_ok", "verb_ok"):
                    if w.get(flag) is not None:
                        item[flag] = w[flag]
                merge_wordlab_fields(item, wordlab.get(key))
                # flat words may carry wordlab-style fields directly
                if any(k in w for k in ("wf", "pl", "past", "pp")):
                    merge_wordlab_fields(item, w)
                if item.get("infl"):
                    add_past_participle(en, item["infl"])
                    total_infl += len(item["infl"])
                # cloze: prefer source cl, otherwise data/cloze-data.json
                entry = cloze.get(key)
                items = w.get("cl") if isinstance(w.get("cl"), list) else (item.get("cl") if isinstance(item.get("cl"), list) else ((entry or {}).get("items") or []))
                clean_items = []
                for row in items:
                    if not isinstance(row, (list, tuple)) or len(row) < 3:
                        continue
                    sentence, answer, base = clean_text(row[0]), clean_text(row[1]).lower(), clean_text(row[2]).lower()
                    if sentence and answer and base and "___" in sentence:
                        clean_items.append([sentence, answer, base])
                if clean_items:
                    item["cl"] = clean_items
                    forms, form_seen = [], set()

                    def add_form(typ, form):
                        f = clean_text(form).lower()
                        if not f or f in form_seen or not re.fullmatch(r"[a-z][a-z'-]*", f):
                            return
                        form_seen.add(f)
                        forms.append({"type": clean_text(typ), "word": f})

                    for pair in (entry or {}).get("forms", []) or []:
                        if isinstance(pair, (list, tuple)) and len(pair) >= 2:
                            add_form(pair[0], pair[1])
                    for f in item.get("infl", []):
                        add_form(f["type"], f["word"])
                    add_form("原词", en)
                    for row in clean_items:
                        add_form("答案", row[1])
                        add_form("提示", row[2])
                    item["clForms"] = forms
                words.append(item)
                total_words += 1
            if words:
                lessons.append({"name": clean_text(lesson.get("name")), "words": words})
        if lessons:
            themes.append({"name": theme["name"], "lessons": lessons})

    if not themes:
        sys.exit("no valid words after cleaning; check en/cn columns")

    data = {"themes": themes}
    try:
        tpl = open(args.template, encoding="utf-8").read()
    except OSError as e:
        sys.exit("missing template file: " + str(e))
    if "const DATA = __DATA__;" not in tpl:
        sys.exit("template does not contain const DATA = __DATA__;")

    html = tpl.replace("const DATA = __DATA__;",
                       "const DATA = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";")
    if args.hub:
        html = re.sub(r'const href = "https://4mfh55[^"]*";',
                      'const href = ' + json.dumps(args.hub, ensure_ascii=False) + ';',
                      html, count=1)
    html = re.sub(r'<base\s+href="[^"]*">', '<base href="./">', html, count=1)
    html = (html.replace("__TOTAL_WORDS__", str(total_words))
                .replace("__TOTAL_INFL__", str(total_infl))
                .replace("__TITLE__", args.title))

    # 每本书独立榜单：本机键 + 在线榜前缀，避免多册互相串榜
    if args.rank_key:
        html = re.sub(r'const RANK_KEY = "[^"]*";',
                      'const RANK_KEY = "%s";' % args.rank_key, html, count=1)
    if args.hist_key:
        html = re.sub(r'const HISTORY_KEY = "[^"]*";',
                      'const HISTORY_KEY = "%s";' % args.hist_key, html, count=1)
    if args.rank_tag:
        tag = args.rank_tag
        html = re.sub(r'const RANK_PREFIX = \{[^}]*\};',
                      'const RANK_PREFIX = { easy: "【%s·竞技场简单】", normal: "【%s·竞技场中等】", '
                      'hard: "【%s·竞技场困难】" };' % (tag, tag, tag), html, count=1)

    out_dir = os.path.dirname(os.path.abspath(args.out))
    if out_dir:
        os.makedirs(out_dir, exist_ok=True)
    open(args.out, "w", encoding="utf-8").write(html)
    if args.dump_json:
        dump = os.path.splitext(args.out)[0] + ".json"
        json.dump(data, open(dump, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print("dumped " + dump)
    print("built %s  themes=%d words=%d infl=%d size=%.0fKB" % (
        args.out, len(themes), total_words, total_infl, os.path.getsize(args.out) / 1024))


if __name__ == "__main__":
    main()
