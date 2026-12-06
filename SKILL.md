---
name: word-arena
display_name: 单词竞技场
description: 把英语词表或整册教材词库生成为《单词竞技场》单文件 HTML 攻城游戏：支持英译中、中译英、词性转换、名词复数、动词过去式、动词过去分词、语法填空七种题型，按单元/整册出题，单人挑战三档 AI 并进入对应的在线排行榜，也可双人同屏对战。用于课堂复习、单元/整册测试、寒假讲义配套和单词比赛；输出双击即可打开，无需服务器。当用户提到「单词竞技场」「词汇对战」「单词攻城」「单词竞技场排行榜」「把词表做成竞技场」时使用。
---

# 单词竞技场

把一份英语词表变成「答题攒金币 → 点兵 → 攻城」的单文件单词对战游戏。答对题赚金币，用金币部署剑士、盾卫、弓手等兵种，小兵会真实地推进、互砍、拆城堡；单人模式还可以和三档 AI 对战并冲排行榜。

产物是一个 HTML 文件，CSS、JS、词库全部内联，双击即开；在线排行榜是唯一联网增强，断网时自动退化成本机榜。

## 快速开始

```bash
python3 scripts/build.py \
  --data data/yilin-words.clean.json \
  --out "单词竞技场.html"
```

带标题和调试 JSON：

```bash
python3 scripts/build.py \
  --data data/yilin-words.clean.json \
  --title "单词竞技场 · 高一寒假" \
  --hub "./译林版整合.html" \
  --out "单词竞技场_高一寒假.html" \
  --dump-json
```

## 功能

- **七种题型**：英译中、中译英、词性转换、名词复数、动词过去式、动词过去分词、语法填空；设置页可多选，默认全开。
- **同词族词性转换**：只从同一词族的真实词形中选干扰项。
- **真实词形干扰项**：过去式、过去分词、复数优先取全库真实词形，不用 `-ed/-s` 机械假形式；不规则变化（was / were、learned / learnt）不会把另一个正确答案当错误项。
- **单元 / 整册测试**：每册顶部有「整册测试」卡，合并本册 4 个单元去重出题。
- **玩家注册**：首页左上角注册 / 切换玩家，本机多档案；排行榜按昵称提交。
- **单人 VS AI**：简单 / 中等 / 困难三档，AI 自动答题、自动买兵；结算显示「到达第 X 关」。
- **三档排行榜**：每个难度独立排行，展示昵称和到达关卡。
- **双人同屏**：A/B 两块答题板，先答对先出兵。
- **AI 出题**：右下角「⚡ AI 出题」默认关闭；可接硅基流动、智谱、百度千帆、本地模拟或自定义 OpenAI 兼容接口。API Key 只存本机浏览器，对局中按钮自动隐藏。
- **基地入口**：首页底部「🏠 基地」跳回词库整合页，地址由 `--hub` 控制。

## 输入数据

默认 `data/yilin-words.clean.json` 是译林版高中英语 7 册、28 个单元、1642 个词条。自定义数据沿用同一结构：

```json
{
  "themes": [{
    "name": "必修一",
    "lessons": [{
      "name": "Unit 1 Back to school",
      "words": [{
        "en": "potential",
        "cn": "潜力；潜在的",
        "infl": [
          {"type": "名词", "word": "potential"},
          {"type": "副词", "word": "potentially"},
          {"type": "复数", "word": "potentials"}
        ],
        "cl": [["She has great ___ in music.", "potential", "potential"]]
      }]
    }]
  }]
}
```

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `themes[].name` | 是 | 教材/主题名 |
| `lessons[].name` | 是 | 单元名 |
| `words[].en` | 是 | 英文词条 |
| `words[].cn` | 是 | 中文释义 |
| `words[].infl` | 否 | 词形，`type` 用中文或 `n/v/adj/adv/pl/past/pp` |
| `words[].cl` | 否 | 语法填空 `[句子, 答案, 提示词]` |

扁平词表也可直接传入，会自动放进「我的词表 / Unit 1」。

## 参数

| 参数 | 默认 | 作用 |
| --- | --- | --- |
| `--data` | `data/yilin-words.clean.json` | 主题 JSON 或扁平词表 |
| `--cloze` | `data/cloze-data.json` | 语法填空补充数据 |
| `--wordlab` | 空 | 可选 wordlab.json |
| `--out` | `dist/单词竞技场_WORD_ARENA.html` | 输出路径 |
| `--title` | `WORD ARENA · 词汇对战` | 浏览器标签标题 |
| `--template` | `assets/word-arena.template.html` | 完整游戏模板 |
| `--hub` | 线上整合页 | 「🏠 基地」链接；本地传 `./译林版整合.html` |
| `--dump-json` | 关 | 额外导出清洗后的 JSON |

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
- 读取：`/top?limit=200`，前端按 `RANK_PREFIX` 过滤。
- 昵称在设置页填写（最多 8 字）；提醒学生不要填真实姓名。
- 换成自己的后端时，改 `RANK_ENDPOINT` 和 `RANK_PREFIX` 即可。

## 验收清单

- [ ] 构建输出最后一行是 `built ... themes=N words=N infl=N`
- [ ] 首页能进入「单人挑战」和「双人同屏」
- [ ] 选关页每册顶部有「整册测试」卡
- [ ] 设置页题型显示 7 个，默认全部勾选
- [ ] 开战后四个选项不重复
- [ ] 答对后金币增加，能点兵并看到小兵推进/攻城
- [ ] 单人结算出现「到达第 X 关」和「看排行榜」
- [ ] 首页底部「🏠 基地」可跳转
- [ ] 右下角「⚡ AI 出题」能打开设置弹窗

## 目录结构

```
word-arena-skill/
├── SKILL.md
├── README.md
├── scripts/build.py          # 词表 → 单文件 HTML（仅标准库）
├── scripts/sync_latest.py    # 从线上最新构建刷新模板
├── assets/word-arena.template.html
├── data/yilin-words.clean.json
├── data/cloze-data.json
├── dist/单词竞技场_WORD_ARENA.html
└── examples/wordlist.json
```

## 排错

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| `no valid words after cleaning` | 英文不是字母开头或中文释义为空 | 检查 `en` / `cn` |
| 某个单元没有过去分词题 | 该单元没有动词或源数据缺过去式 | 补 `infl` 的过去式 |
| 词性转换只有 3 个选项 | 词族真实词形不足 4 个 | 正常现象，不要编生造词 |
| 排行榜一直显示本机 | 网络不可达或后端未启动 | 检查 `RANK_ENDPOINT`；断网时本机榜仍可用 |
| 页面空白 | 模板占位符被改坏 | 重新拉取 `assets/word-arena.template.html` |
