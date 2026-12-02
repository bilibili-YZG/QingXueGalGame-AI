# 学院路物语 · AI 模式

只有 AI 模式：所有对话、场景切换、立绘切换、好感增减、选项，都由 AI 决定，
每次开局都是 AI 现编的全新随机故事。剧本模式已整体移除。

## 怎么玩

1. 打开标题画面，点「开始游戏」，填名字、选性别，点「进入学院路」。
2. 出现随机开局面板：AI 抽了一个开场，不喜欢点「🎲 随机开局（重抽）」，喜欢点「开始 AI 故事」；
   也可以点「继续上次的 AI 故事」接着讲（标题上也有「继续游戏」）。
3. 每回合：AI 写一段台词（带背景、立绘、音乐、好感变化），然后给 2~4 个选项；
   点选项，或者在底部的自由输入框里自己打一句话（回车发送），AI 会接着编。
4. 大约 25~40 回合后，AI 会根据好感走向打出一个 AI 结局；结局卡片上点「继续这个故事」
   可以进后日谈，同一局可以打出多个结局（约 10~15 回合后才允许再次收尾）。

## API 与模型库

- Base 和 Key 只在模型库里填和改（设置 › AI 设置 › 模型库），文字/图片两栏只有
  「从模型库选择」下拉框 + 只读的当前模型 + 测试按钮。**Key 不写进代码、不随存档导出、不提交到 GitHub。**
- 默认三条（都没有 Key）：Agnes（Base `https://apihub.agnes-ai.com/v1`，文字 `agnes-3.0-flash`，
  图片 `agnes-image-2.5-flash`）、OpenAI、DeepSeek（只文字）。
- 文字回合必须配文字 API；图片 API 可选，不配也能玩，只是没有 AI 生成的 CG 和道具图。

## AI 能调用的工具

`js/ai-tools.js` 的 `callTool`，提示词里的名字和参数完全一致：
`speak` / `narrate`（输出字段）、`switchScene`、`switchMusic`、`switchSprite`、`hideSprite`、
`addAffection`、`giveOptions`（输出字段）、`giveItem`（给道具，可配图）、`showItem`（展示背包道具）、
`generateCG`、`showCG`、`endGame`（输出字段）。

## 回溯、道具、剧情记录

- **回溯**：菜单/自由输入栏里的「↶ 回溯」打开回溯面板：点「回退一回合」一步一步退，
  或点某一回合直接跳回去（会列出当时选了什么、当时给了哪些选项）。剧情记录里每回合也能点
  「↶ 回到这一回合」跳回去。回退会还原好感、场景、立绘、音乐、道具、记忆，作废的回合在记录里
  灰掉标记，AI 的上下文里也不再有它们；AI 还会收到一条一次性的回溯提示。
- **道具**：AI 调 `giveItem` 给道具（比如一杯豆浆），进背包，道具面板（🎒 道具）和好感面板里
  都能看到，存进 AI 存档，下一回合的上下文会列出已有道具。配图用图片 API 生成，
  base64 图只放内存、不进存档；生成失败就只显示文字，不弹窗、不卡回合。
- **剧情记录**：每回合记一条（台词、选择、好感、场景变化、CG、结局、CG 生成失败），可搜索、
  看上一局、导出 .txt、清空。存在 `xyl_ai_plot_log`，上限 200 回合 / 约 500KB。
- **CG 失败**：图片 API 没配或生成失败时，本回合没有 CG，剧情继续，只在剧情记录里记一笔，
  不弹窗、不卡住。

## 人物

主角常一江（体委、篮球队后备役、年级睡神，嘴毒心软，爱睡觉爱冰豆浆），同桌是玩家。
同学：李佳瑜（班长）、杨小焜、刘馨桐、陈天睿（戏剧社导演）、张宁远（编程高手，懂一点 AI）、
赵鸣远（语文课代表）、闻一鸣、赵子一（睡神）、常爷爷（豆浆铺爷爷）。另有胡老师、教导主任
（只有名字，没有立绘）。人设见 `js/data/characters.js`。

## 文件清单

- `js/ai-config.js`：设置 + AI 模型库（`xyl_ai_models`）
- `js/ai-engine.js`：提示词/状态/文字+图片调用/解析
- `js/ai-tools.js`：工具分发器 `callTool`
- `js/ai-ui.js`：回合流程/开局/存档/成就/CG 画廊/药水按钮/模型库界面/回溯/道具
- `js/data/characters.js`：人设；`js/data/story-bible.js`：世界观 + 12 个随机开局 + 6 个 AI 结局；
  `js/data/ai-assets.js`：素材目录
- `js/engine.js`：渲染/设置/标题/面板共用层（AI 模式用）；`index.html`、`css/style.css`
- `tools/`：`check-ai-prompt.js`、`e2e-ai.js`、`e2e-offline.js`、`gen-prompt-sample.js`、`gen-precache.js`
- `README-AI.md`：AI 模式详细说明；`AI-PROMPT-SAMPLE.md`：系统提示词样例（由 `gen-prompt-sample.js` 生成）

## 本地测试

```bash
python3 -m http.server 8130
# 打开 http://localhost:8130/，点「开始游戏」进 AI 模式
node tools/check-ai-prompt.js   # 提示词/素材/工具一致性
node tools/e2e-ai.js            # 浏览器端到端（需 playwright）
node tools/e2e-offline.js       # 离线 PWA
# 改过 html/css/js/素材后跑一次：node tools/gen-precache.js
```
