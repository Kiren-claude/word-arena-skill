---
name: word-arena
display_name: 单词竞技场
description: 把英语词表或整册教材词库生成为《单词竞技场》单文件 HTML 攻城游戏：支持英译中、中译英、词性转换、名词复数、动词过去式、动词过去分词、语法填空七种题型，按单元/整册出题，单人挑战三档 AI 并进入对应的在线排行榜，也可双人同屏对战。用于课堂复习、单元/整册测试、寒假讲义配套和单词比赛；输出双击即可打开，无需服务器。当用户提到「单词竞技场」「词汇对战」「单词攻城」「单词竞技场排行榜」「把词表做成竞技场」时使用。
---

# 单词竞技场

把一份英语词表变成「答题攒金币 → 点兵 → 攻城」的单文件单词对战游戏。答对题赚金币，用金币部署剑士、盾卫、弓手等兵种，小兵会真实地推进、互砍、拆城堡；单人模式还可以和三档 AI 对战并冲排行榜。

产物是**一个 HTML 文件**，CSS、JS、词库全部内联，双击即开，不依赖网络、服务器或构建工具；在线排行榜是唯一的联网增强，断网时自动退化为本机榜。

## 功能

- **七种题型**：英译中、中译英、词性转换、名词复数、动词过去式、动词过去分词、语法填空；设置页可多选，默认全开。
- **同词族词性转换**：词性转换只从同一词族的真实词形中选干扰项，避免把互译答案混进词形题。
- **真实词形干扰项**：过去式、过去分词、复数优先从全库真实词形中取干扰项，不用 `-ed/-s` 机械假形式；一个词有多个合法变形（was / were、learned / learnt）时，不会把另一个正确答案当错误项。
- **单元 / 整册测试**：选关页每册顶部有「整册测试」卡，合并本册 4 个单元去重出题；也可以只选某个单元。
- **玩家注册**：首页左上角注册 / 切换玩家，本机多档案；排行榜按注册昵称提交，和学生本人一一对应。
- **单人 VS AI**：简单 / 中等 / 困难三档，AI 会按难度自动答题、自动买兵；每答一题推进一关，结算显示「到达第 X 关」。
- **三档排行榜**：每个难度独立排行，展示昵称和到达关卡；在线榜复用单词测试的部署端点，按昵称前缀隔离，不污染旧榜。
- **双人同屏**：A/B 两块答题板，先答对先出兵，适合课堂投屏。
- **AI 出题**：右下角「⚡ AI 出题」默认关闭；可接硅基流动、智谱、百度千帆、本地模拟或自定义 OpenAI 兼容接口。API Key 只存本机浏览器，对局中按钮自动隐藏。
- **基地入口**：首页底部「🏠 基地」跳回词库整合页。

## 前置条件

- Python 3.8+（macOS / Linux 自带；Windows 用 `python` 而不是 `python3`）
- 不需要 `pip install` 任何东西，不需要联网
- 仓库完整：`assets/word-arena.template.html`、`assets/word-arena.template.html` 必须存在

## 快速开始

```bash
cd word-arena-skill
python3 scripts/build.py \
  --data data/yilin-words.clean.json \
  --out "单词竞技场.html"
```

终端出现 `built ... themes=7 words=1642 infl=2746 ...` 即成功。打开生成的 HTML 即可玩。

带标题和调试 JSON：

```bash
python3 scripts/build.py \
  --data data/yilin-words.clean.json \
  --title "单词竞技场 · 高一寒假" \
  --out "单词竞技场_高一寒假.html" \
  --dump-json
```

## 玩家账号

产物内置本机多玩家档案，和《单词测试》共用 `vocab_quiz_data` 用户库（同一域名下自动共用）。不需要密码，数据只存在浏览器本机；排行榜只上传注册昵称。旧版单昵称仅在本机明确存过时迁移。

## 输入数据

默认数据 `data/yilin-words.clean.json` 是译林版高中英语 7 册、28 个单元、1642 个词条。自定义数据沿用同一结构：

```json
{
  "themes": [
    {
      "name": "必修一",
      "lessons": [
        {
          "name": "Unit 1 Back to school",
          "words": [
            {
              "en": "potential",
              "cn": "潜力；潜在的",
              "infl": [
                {"type": "名词", "word": "potential"},
                {"type": "副词", "word": "potentially"},
                {"type": "复数", "word": "potentials"}
              ],
              "cl": [
                ["She has great ___ in music.", "potential", "potential"]
              ]
            }
          ]
        }
      ]
    }
  ]
}
```

字段说明：

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `themes[].name` | 是 | 教材/主题名，显示在左侧书单 |
| `lessons[].name` | 是 | 单元名，显示在选关卡 |
| `words[].en` | 是 | 英文词条，允许字母、空格、连字符和撇号 |
| `words[].cn` | 是 | 中文释义；英译中题的答案来源 |
| `words[].infl` | 否 | 词形列表，`type` 用「名词 / 形容词 / 副词 / 动词 / 复数 / 过去式 / 过去分词」 |
| `words[].cl` | 否 | 语法填空，`[含 ___ 的句子, 答案, 括号提示词]`，可多条 |

没有 `infl` 也能生成，只是对应词形题会不可用；没有 `cl` 就没有语法填空题。

`--data` 也接受扁平词表：

```json
[
  {"en": "apple", "cn": "苹果", "pl": "apples"},
  {"en": "respond", "cn": "回应", "past": "responded", "pp": "responded"}
]
```

扁平词表会放进「我的词表 / Unit 1」。

## 可选 wordlab

如果已有《单词测试》生成的 `wordlab.json`，可以合并进竞技场，补充词性转换、复数、过去式、过去分词和语法填空：

```bash
python3 scripts/build.py \
  --data data/yilin-words.clean.json \
  --wordlab wordlab.json \
  --out "单词竞技场_加题型.html"
```

`wordlab.json` 结构：

```json
{
  "potential": {
    "pos": "n",
    "wf": [["adj", "potential"], ["adv", "potentially"]],
    "pl": "potentials",
    "past": "",
    "pp": "",
    "cl": [["She has great ___ in music.", "potential", "potential"]]
  }
}
```

`wf` 的 `n / v / adj / adv` 会映射为中文词性；只写直接派生，不要写反义词或生造词。

## 参数

| 参数 | 默认 | 作用 |
| --- | --- | --- |
| `--data` | `data/yilin-words.clean.json` | 主题 JSON 或扁平词表 |
| `--cloze` | `data/cloze-data.json` | 语法填空补充数据；不存在则跳过 |
| `--wordlab` | 空 | 可选 wordlab.json |
| `--out` | `dist/单词竞技场_WORD_ARENA.html` | 输出路径 |
| `--title` | `WORD ARENA · 词汇对战` | 浏览器标签标题 |
| `--template` | `assets/word-arena.template.html` | 自定义模板 |
| `--dump-json` | 关 | 额外导出清洗后的 JSON，便于核对 |

## 排行榜

在线榜端点在模板内联脚本顶部：

```js
const RANK_ENDPOINT = "https://vocab-rank-tuhqhfdecj.cn-hangzhou.fcapp.run";
const RANK_PREFIX = {
  easy: "【竞技场简单】",
  normal: "【竞技场中等】",
  hard: "【竞技场困难】"
};
```

- 提交：`/submit?nick=...&theme=wordarena&lesson=第X关&total=X&correct=X&duration=秒`
- 读取：`/top?limit=200`，前端按 `RANK_PREFIX` 过滤，只显示本竞技场记录。
- 排行榜按难度分三档；单人结算后自动提交，并写入本机榜兜底。
- 昵称在设置页填写（最多 8 字）；在线榜昵称公开，提醒学生不要填真实姓名。
- 如果换成自己的后端，改 `RANK_ENDPOINT` 和 `RANK_PREFIX` 即可；后端协议保持 `/submit`、`/top` 两个 GET 接口。

## 验收清单

- [ ] 构造输出最后一行是 `built ... themes=N words=N infl=N`
- [ ] 首页能进入「单人挑战」和「双人同屏」
- [ ] 选关页每册顶部有「整册测试」卡，选中后设置页副标题显示「必修一 · 整册测试」
- [ ] 设置页题型显示 7 个，默认全部勾选
- [ ] 任选一个单元开战，答题板出现 4 个选项（词性转换在词族不足时可能 3 个）
- [ ] 答对后金币增加，能点兵并看到小兵推进/攻城
- [ ] 单人结算出现「到达第 X 关」和「看排行榜」
- [ ] 排行榜三个难度 tab 可切换；断网时显示本机记录
- [ ] 双人模式两块答题板都能作答

## 目录结构

```
word-arena-skill/
├── SKILL.md
├── README.md
├── LICENSE
├── scripts/build.py          # 词表 → 单文件 HTML（仅标准库）
├── templates/template.html   # 页面壳，含 __CSS__ / __DATA__ / __JS__ 占位
├── src/style.css             # 样式
├── src/game.js               # 出题、战斗、排行榜逻辑
├── data/yilin-words.clean.json
├── data/cloze-data.json
├── dist/单词竞技场_WORD_ARENA.html
└── examples/wordlist.json    # 3 词最小示例
```

## 安装

```bash
git clone https://github.com/Kiren-claude/word-arena-skill.git ~/.claude/skills/word-arena
```

其他支持 `SKILL.md` 的 agent：把整个文件夹放进它的 skills 目录，重启即可。

## 排错

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| `no valid words after cleaning` | 词条英文不是字母开头，或中文释义为空 | 检查 `en` / `cn` 两列 |
| 某个单元没有过去分词题 | 该单元没有动词，或源数据缺过去式 | 补 `infl` 的过去式；构建会自动按不规则表补过去分词 |
| 词性转换只有 3 个选项 | 该词族真实词形不足 4 个 | 正常现象；不要为了凑 4 个编生造词 |
| 排行榜一直显示本机 | 网络不可达或后端未启动 | 检查 `RANK_ENDPOINT`；断网时本机榜仍可用 |
| 页面空白 | 模板占位符被改坏 | 重新拉取 `assets/word-arena.template.html` |
| 中文乱码 | 数据文件不是 UTF-8 | 另存为 UTF-8 后重试 |
