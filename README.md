# 单词竞技场 WORD ARENA

把英语词表变成「答题赚金币 → 点兵 → 攻城」的单文件单词对战游戏。答对题赚金币，用金币部署剑士、盾卫、弓手、法师等兵种；单人模式还能和三档 AI 对战并冲排行榜，双人模式适合同屏抢答。

**一个 HTML 文件，双击即开，不需要服务器。** 在线排行榜是唯一联网增强，断网时自动用本机榜。

![模式](https://img.shields.io/badge/模式-单人%20%2F%20双人-7c3aed) ![题型](https://img.shields.io/badge/题型-7%20种-f3cf7a) ![构建](https://img.shields.io/badge/构建-纯%20Python%20标准库-4c1d95)

## 功能

- **七种题型**：英译中、中译英、词性转换、名词复数、动词过去式、动词过去分词、语法填空。
- **同词族词性转换**：干扰项只从同一词族的真实词形中选，不混入互译答案。
- **真实词形干扰项**：过去式 / 过去分词 / 复数优先用全库真实词形，不用 `-ed/-s` 机械假形式；一个词有多个合法变形时不会把另一个正确答案当错误项。
- **单元 / 整册测试**：每册顶部有「整册测试」卡，合并本册 4 个单元去重出题。
- **玩家注册**：首页左上角注册 / 切换玩家，本机多档案；排行榜按注册昵称提交，和学生本人一一对应。
- **单人 VS AI**：简单 / 中等 / 困难三档；每答一题推进一关，结算显示到达关卡。
- **三档排行榜**：每个难度独立排行，展示昵称与到达关卡；在线榜复用单词测试的部署端点，按前缀隔离。
- **双人同屏**：A/B 两块答题板，先答对先出兵，适合课堂投屏。

## 快速开始

```bash
python3 scripts/build.py --out "单词竞技场.html"
```

打开生成的 HTML 即可玩。默认使用仓库内译林版高中英语 7 册、28 单元、1642 个词条。

带标题：

```bash
python3 scripts/build.py \
  --title "单词竞技场 · 高一寒假" \
  --out "单词竞技场_高一寒假.html"
```

仓库内已附一份构建好的示例：`dist/单词竞技场_WORD_ARENA.html`，可直接双击试玩。

## 自定义词表

```json
{
  "themes": [
    {
      "name": "必修一",
      "lessons": [
        {
          "name": "Unit 1 Back to school",
          "words": [
            {"en": "potential", "cn": "潜力；潜在的",
             "infl": [{"type": "名词", "word": "potential"},
                      {"type": "副词", "word": "potentially"}]}
          ]
        }
      ]
    }
  ]
}
```

也支持扁平词表：

```json
[
  {"en": "apple", "cn": "苹果", "pl": "apples"},
  {"en": "respond", "cn": "回应", "past": "responded", "pp": "responded"}
]
```

`infl` 的 `type` 使用「名词 / 形容词 / 副词 / 动词 / 复数 / 过去式 / 过去分词」；`cl` 为 `[含 ___ 的句子, 答案, 括号提示词]`。

可选 `--wordlab wordlab.json` 合并《单词测试》的词性转换、复数、过去式、过去分词和语法填空数据。字段见 `SKILL.md`。

## 参数

| 参数 | 默认 | 作用 |
| --- | --- | --- |
| `--data` | `data/yilin-words.clean.json` | 主题 JSON 或扁平词表 |
| `--cloze` | `data/cloze-data.json` | 语法填空补充数据 |
| `--wordlab` | 空 | 可选 wordlab.json |
| `--out` | `dist/单词竞技场_WORD_ARENA.html` | 输出路径 |
| `--title` | `WORD ARENA · 词汇对战` | 浏览器标题 |
| `--template` | `templates/template.html` | 自定义模板 |
| `--dump-json` | 关 | 导出清洗后的 JSON |

## 玩家账号

- 首页左上角「未注册」→「注册 / 选择玩家」，可建多个本机档案，同名直接进入。
- 与《单词测试》共用 `vocab_quiz_data` 用户库；同一域名下两个游戏自动共用同一批玩家（排行、正确率、最高关卡分别记录）。
- 不需要密码，数据只存在浏览器本机；排行榜只上传注册昵称。
- 旧版单昵称会自动迁移成玩家档案（仅当本机明确存过旧昵称）。

## 排行榜

端点在 `src/game.js` 顶部：

```js
const RANK_ENDPOINT = "https://vocab-rank-tuhqhfdecj.cn-hangzhou.fcapp.run";
const RANK_PREFIX = {
  easy: "【竞技场简单】",
  normal: "【竞技场中等】",
  hard: "【竞技场困难】"
};
```

- `/submit?nick=...&theme=wordarena&lesson=第X关&total=X&correct=X&duration=秒`
- `/top?limit=200`，前端按 `RANK_PREFIX` 过滤，三档独立。
- 昵称最多 8 字；在线榜昵称公开，提醒学生不要填真实姓名。
- 换后端只改 `RANK_ENDPOINT` 和 `RANK_PREFIX`，接口保持 `/submit`、`/top`。

## 目录

```
├── scripts/build.py
├── templates/template.html
├── src/style.css
├── src/game.js
├── data/yilin-words.clean.json
├── data/cloze-data.json
├── dist/单词竞技场_WORD_ARENA.html
└── examples/wordlist.json
```

## 安装到 Agent

豆包本地 Skill 目录：

```bash
git clone https://github.com/Kiren-claude/word-arena-skill.git "$HOME/Doubao/skills/word-arena"
```

Claude Code：

```bash
git clone https://github.com/Kiren-claude/word-arena-skill.git ~/.claude/skills/word-arena
```

安装后在对话里说「用单词竞技场把这册词表做成游戏」即可触发。

其他支持 `SKILL.md` 的 agent：把整个文件夹放进它的 skills 目录，重启即可。

## License

MIT
