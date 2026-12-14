# 单词竞技场 WORD ARENA

把英语词表变成「答题赚金币 → 点兵 → 攻城」的单文件单词对战游戏。答对题赚金币，用金币部署剑士、盾卫、弓手、法师等兵种；单人模式还能和三档 AI 对战并冲排行榜，双人模式适合同屏抢答。

**一个 HTML 文件，双击即开，不需要服务器。** 在线排行榜是唯一联网增强，断网时自动用本机榜。

![模式](https://img.shields.io/badge/模式-单人%20%2F%20双人-7c3aed) ![题型](https://img.shields.io/badge/题型-7%20种-f3cf7a) ![构建](https://img.shields.io/badge/构建-纯%20Python%20标准库-4c1d95)

## 玩法

- 答对单词题赚金币，花金币从兵营点兵。
- 小兵先在草坪上互砍，清空对方小兵后才攻城；远程要推进到目标城堡前的远程攻城线（弓手 10.5 / 冰法师 11 / 火法师 13.5 格）才开火。
- 先把对方城堡血量打到 0 获胜；时间到按剩余血量 / 得分判定。
- 答对基础 45 金，连击每层 +5，最高 +30；答错按连错次数扣 10–30 金，罚金转给对方。
- 六兵种：剑士 40、盾卫 75、狂战士 120、弓手 60、冰法师 120、火法师 150。
- 背水一战：自家城堡 ≤70% 时触发一次，接下来 2 个兵 2 秒无敌 + 3 秒减伤 25%。
- 城堡血量可选 300 / 500 / 700 / 1000；时长 3 / 5 / 8 分钟或不限时。

## 功能

- **七种题型**：英译中、中译英、词性转换、名词复数、动词过去式、动词过去分词、语法填空；未连接 AI 时只出英译中 / 中译英，其余五类必须由 AI 出题。
- **同词族词性转换**：干扰项只从同一词族的真实词形中选，不混入互译答案。
- **真实词形干扰项**：过去式 / 过去分词 / 复数优先用全库真实词形，不用 `-ed/-s` 机械假形式；一个词有多个合法变形时不会把另一个正确答案当错误项。
- **单元 / 整册测试**：每册按 Unit 1–4、整册汇总排列，全书连续编号，7 册共 35 关；选关卡显示「第 N 关」。
- **玩家注册**：首页左上角注册 / 切换玩家，本机多档案；排行榜按注册昵称提交，和学生本人一一对应。
- **单人 VS AI**：简单 / 中等 / 困难三档；AI 自动答题、自动买兵；结算显示到达关卡。
- **三档排行榜**：每个难度独立排行，主字显示教材关卡，小字显示教材单元，副行显示本局答题数；管理员可输入口令删除在线用户。
- **双人同屏**：A/B 两块答题板，先答对先出兵，适合课堂投屏。
- **战斗菜单**：计时器旁「☰ 菜单」可暂停，提供继续游戏 / 重新开始 / 返回首页；暂停时计时、AI 和小兵全部冻结。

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
| `--template` | `assets/word-arena.template.html` | 自定义模板 |
| `--hub` | 线上整合页 | 「🏠 基地」链接；本地传 `./译林版整合.html` |
| `--dump-json` | 关 | 导出清洗后的 JSON |

## 玩家账号

- 首页左上角「未注册」→「注册 / 选择玩家」，可建多个本机档案，同名直接进入。
- 与《单词测试》共用 `vocab_quiz_data` 用户库；同一域名下两个游戏自动共用同一批玩家。
- 不需要密码，数据只存在浏览器本机；排行榜只上传注册昵称。
- 旧版单昵称会自动迁移成玩家档案（仅当本机明确存过旧昵称）。

## 排行榜

端点在模板内联脚本顶部：

```js
// 每册一个榜单：末尾必须带 /b/<榜单id>，建议用随机后缀（如 /b/j1s6k-bhhc70）
const RANK_ENDPOINT = "https://vocab-rank-xxxx.cn-hangzhou.fcapp.run/b/j1summer6";
const RANK_PREFIX = {
  easy: "【竞技场简单】",
  normal: "【竞技场中等】",
  hard: "【竞技场困难】"
};
```

- `/submit?nick=...&theme=wordarena&lesson=第N关 · 书名 · 第N单元&total=X&correct=X&duration=秒`
- `/top?limit=200`，前端按 `RANK_PREFIX` 过滤，三档独立。
- 排行榜「管理」输入口令后，可删除在线用户；清空整榜用 `/delete?key=...&all=1`。
- 昵称最多 8 字；在线榜昵称公开，提醒学生不要填真实姓名。
- 换后端只改 `RANK_ENDPOINT` 和 `RANK_PREFIX`，接口保持 `/submit`、`/top`。

## 目录

```
├── scripts/build.py
├── assets/word-arena.template.html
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
