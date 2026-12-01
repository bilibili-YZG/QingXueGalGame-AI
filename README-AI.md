# 学院路物语 · AI 模式

> 剧本模式（原剧情）完全不动。AI 模式是新加的玩法：**所有对话、场景切换、立绘切换、好感增减、选项，都由 AI 决定**，每次开局都是 AI 现编的全新随机故事。

## 怎么玩

1. 打开标题画面，点 **🤖 AI 模式**。
2. 先填名字、选性别（和剧本模式同一个开局表单），点「进入学院路」。
3. 出现 **随机开局** 面板：AI 抽了一个开场（比如天台撞见常一江在睡觉）。不喜欢点 **🎲 随机开局（重抽）**，喜欢点 **开始 AI 故事**；也可以点 **继续上次的 AI 故事** 接着讲。
4. 每回合：AI 写一段台词（带背景、立绘、音乐、好感变化），然后给 2~4 个选项；点选项，或者在底部的自由输入框里自己打一句话（回车发送），AI 会接着编。
5. 大约 25~40 回合后，AI 会根据好感走向打出一个 AI 结局。
6. 想回原剧情：点自由输入栏旁边的 **标题**，再点「开始游戏」就是剧本模式。

## AI 决定什么

| 决定 | AI 怎么做 |
|---|---|
| 对话 / 旁白 | 每回合现写 1~3 句，符合说话人的人设和当前好感度 |
| 场景 / 背景 | 调 `switchScene`，只能用素材目录里的 22 个背景 |
| 角色立绘 | 调 `switchSprite` / `hideSprite`，只能用素材目录里的立绘 |
| 音乐 | 调 `switchMusic`，只能用 13 首 BGM |
| 好感增减 | 调 `addAffection`，每回合每人 -5~+5，总分 -16~72 |
| 选项 | 调 `giveOptions`，2~4 个，有区别的方向（温柔/搞笑/毒舌/回避） |
| CG | 关键时刻调 `generateCG`，按剧情现画一张 CG（见下） |
| 结局 | 故事该收尾时调 `endGame`，从 6 个 AI 结局里选一个 |

## 随机故事（不走原剧本）

AI 模式**绝不重演原剧本**：不照搬转学第一天、周五值日、社团三选一、研究会三件材料、豆浆铺爷爷腰伤、结局 e1~e20 的具体情节。

每次新开局，AI 从 12 个随机开局种子（`js/data/story-bible.js` 的 `RANDOM_OPENINGS`，ro1~ro12）里抽一个，或自己编一个全新的开场，场景、人物、事件都和上一次不同。只保留这些设定，不保留剧情：

- 世界：清华附中学院路学校，高二(4)班，樱花道、豆浆铺、戏剧社、研究会
- 人物：全部角色的人设（见下）
- 规则：每回合都要有新发展，约 25~40 回合收尾

## AI 模型库（设置 › AI 设置，最上面）

一个库里可以存多个模型，不用每次改 Base 和 Key 都重填：

> **规矩：Base 和 Key 只在模型库里填和改。**「文字生成 API」「图片生成 API」两栏里没有任何 Base / Key 输入框，只有一个「从模型库选择」下拉框 + 一行只读的「当前模型」+ 测试按钮。想换 Base / Key / 模型名，去模型库里点那条的「编辑」，改完两栏自动同步。

- **每条模型**：名字（如「Agnes 默认」「DeepSeek」「OpenAI GPT-4o」）、类型（文字 + 图片 / 只文字 / 只图片）、API Base、API Key、文字模型名、图片模型名、Temperature、Max Tokens、图片尺寸。
- **默认自带三条（都没有 Key）**：Agnes 默认（Base `https://apihub.agnes-ai.com/v1`，文字 `agnes-3.0-flash`，图片 `agnes-image-2.5-flash`）、OpenAI（`https://api.openai.com/v1`，文字 `gpt-4o-mini`，图片 `dall-e-3`）、DeepSeek（`https://api.deepseek.com/v1`，文字 `deepseek-chat`，只文字，没有图片接口）。
- **操作**：列表里每条都有「设为文字」「设为图片」「测试」「编辑」「删除」；点「＋ 新增模型」填表保存。测试按钮调 `/v1/models` 验证这条的 Base + Key，不花对话费用。
- **文字 / 图片设置里直接选**：设置 › AI 设置的「文字生成 API」和「图片生成 API」两栏最上面各有一个「从模型库选择」下拉框，只列该栏能用的模型（文字栏不列只图片的，图片栏不列只文字的）。选一个就立即设为该栏生效的模型，下面只显示一行只读的「当前模型」（名字 · 模型名（Base）· Key 已填/未填），没有输入框；点「编辑」会跳到模型库里打开那条的编辑表单，改完下拉框自动同步。预设下拉（Agnes / OpenAI / DeepSeek）也是直接切换到模型库里对应的条目，不是改 Base。
- **拉取模型列表**：只在模型库编辑表单里有「从 API 拉取」按钮，点它就用表单里这条的 Base + Key 调 `GET /v1/models`，拉回来的模型按名字分类——含 `image` 的是图片模型，含 `video` 的是视频模型（不会列进文字/图片选择），其余是文字模型——列在下拉框里，选一个就填进表单的模型栏。没填 Base / Key 时会提示先填；401、断网、CORS 失败会显示错误，手动输入照样能用。拉到的列表会缓存 1 小时（只按 Base 存，不存 Key），1 小时内再点会先用缓存秒填，再在后台刷新一次。
- **模型和 Base 对不上会自动纠正**：模型名前缀属于某个服务商（`agnes-` / `gpt-` / `dall-e-` / `deepseek-`），Base 也属于某个服务商。旧配置里如果存着「Agnes 的 Base + `gpt-4o-mini`」这种组合（Agnes 上没有这个模型，会报 404 `model_not_found`），打开游戏时会自动换成该 Base 的默认模型（Agnes → `agnes-3.0-flash` / `agnes-image-2.5-flash`，Key 不动）；万一玩的时候还是报了这个错，游戏会当场自动换好并提示点「重试」继续，也可以点选项里的「去设置换模型」自己挑。
- **生效规则**：文字回合永远用当前生效的文字模型，CG 生成永远用当前生效的图片模型。DeepSeek 这类只文字的条目不能设为图片，设的时候不会出现这个按钮。
- **迁移**：第一次打开时，之前存在旧设置里的 Key / Base / 模型会自动迁进模型库，变成一条「已保存的文字 API」/「已保存的图片 API」并设为生效，不用重新填（迁移时也会过一遍上面的模型纠正）。
- **存哪**：整个库存在这台设备的浏览器 localStorage（键 `xyl_ai_models`），Key 只在里面，**不写进代码、不随存档导出、不提交到 GitHub**。换设备要重新填 Key。

## 两个 API（都在设置 › AI 设置里）

| | 文字生成 API | 图片生成 API（可选） |
|---|---|---|
| 干什么 | 对话 / 剧情 / 选项 / 好感，**必须配，否则玩不了 AI 模式** | AI 按剧情生成 CG，**不配也能玩**，只用现有背景和 CG |
| 接口 | OpenAI 兼容 `/v1/chat/completions` | OpenAI 兼容 `/v1/images/generations` |
| 选模型 | 「从模型库选择」下拉框，直接选一条，**不用填 Base / Key** | 同左 |
| API Key | **只在模型库里填**，这里没有输入框，只显示「● 已填 / ○ 未填」 | 同左，各自独立 |
| API Base | **只在模型库里改**，这里只读显示 | 同左 |
| 模型 | 默认 `agnes-3.0-flash`（Agnes 实测有的文字模型还有 `agnes-2.5-pro`、`agnes-2.5-flash`、`agnes-3.0-pro` 等；`gpt-4o-mini` 只在 OpenAI 上有，Agnes 上没有） | 默认 `agnes-image-2.5-flash`（Agnes 实测有的图片模型还有 `agnes-image-2.0-flash`、`agnes-image-2.1-flash`；`dall-e-3` 只在 OpenAI 上有，Agnes 上没有；`agnes-video-*` 是视频模型，不能用来生成 CG） |
| 测试按钮 | 「测试文字连接」（调 `/v1/models` 验证，不花对话费用） | 「测试图片连接」 |
| 预设 | 选预设 = 切换到模型库里对应的条目（Agnes / OpenAI / DeepSeek）；自定义请去模型库新增 | DeepSeek 预设不改图片 API（DeepSeek 没有图片接口），图片请用 OpenAI 或其他兼容服务 |

**Key 只存在这台设备的浏览器 localStorage 里**（模型库 `xyl_ai_models`，旧键 `xyl_ai_cfg` / `xyl_ai_imgcfg` 只作迁移来源），不写进代码、不随存档导出、不提交到 GitHub。换设备要重新填。

## AI 能调用的工具（函数列表）

提示词里写给 AI 的函数定义，和 `js/ai-tools.js` 里 `callTool(name, args)` 支持的函数**一一对应，名字和参数完全相同**。AI 每回合必须输出工具调用（结构化 JSON），不写自由散文；引擎按顺序执行，参数非法时回退，不会崩。

| 函数 | 参数 | 作用 |
|---|---|---|
| `speak(speaker, dialogue)` | speaker：`C`=常一江 / `P`=玩家 / `ljy` 等；dialogue：台词 | 说一句台词 |
| `narrate(text)` | text：旁白 | 显示一段旁白 |
| `switchScene(background)` | background：背景名或 `keep` | 切换场景/背景 |
| `switchMusic(bgm)` | bgm：曲名或 `keep` | 切换音乐/BGM |
| `switchSprite(id, expression, position)` | id：角色代号；expression：`nrm/hap/shy/sur/ann/irr/dis/cry`；position：`left/right/center` | 切换角色立绘（表情不存在时自动回退到 `nrm`） |
| `hideSprite(id)` | id：角色代号 | 撤下立绘（角色离场） |
| `addAffection(id, delta)` | id：角色代号；delta：-5~+5 的整数 | 好感增减 |
| `giveOptions(options)` | options：2~4 个字符串 | 给出选项 |
| `generateCG(prompt, moment)` | prompt：中文详细画面描述；moment：对应的剧情时刻；kind：固定 `cg` | 按剧情生成 CG（见下） |
| `showCG(nameOrUrl, caption)` | nameOrUrl：已有 CG 名（`cg_gate` 等）或刚生成的图地址 | 全屏显示一张 CG |
| `endGame(endingId, epilogue)` | endingId：6 个 AI 结局之一；epilogue：结局尾声 | 打出 AI 结局，结束本局 |

例子：`{"name":"switchSprite","args":{"id":"ljy","expression":"hap","position":"left"}}`、`{"name":"addAffection","args":{"id":"cyj","delta":2}}`、`{"name":"generateCG","args":{"prompt":"黄昏的樱花校门下，常一江和转学生并肩站着，共撑一把伞，清新校园水彩风格","moment":"雨天共伞","kind":"cg"}}`。

## 人设（都在提示词里）

完整人设在 `js/data/characters.js`（`CHARACTERS`），系统提示词每次都带上，AI 说话时会保持人设：

- **常一江（主角，`cyj` / `C`）**：体委、篮球队后备役、年级睡神，理科前二十语文倒数，嘴毒心软，爱睡觉爱冰豆浆，常家豆浆铺凌晨四点磨豆浆。男/女两个性别版本，喝药水会变性。
- **李佳瑜 `ljy`**：班长，情报中心。**杨小焜 `yxk`**：研究会唯一正式会员，七大不可思议。**刘馨桐 `lxt`**：冷静学霸，配方。**陈天睿 `ctr`**：戏剧社导演，「不许拒绝」。**张宁远 `zny`**：小卖部试吃。**赵鸣远 `zmy`**：语文课代表，书签。**闻一鸣 `wym`**：戏剧社，手机「计算器」。**赵子一 `zzy`**：女篮。**常爷爷 `gp`**：豆浆铺爷爷。另有胡老师、教导主任（只有名字，没有立绘）。

**常一江是主角，立绘最多（37 张），提示词里专门写了：每回合尽量让他有台词或在场，并随剧情换他的表情。**

## 素材目录（AI 只能叫这些名字）

完整目录在 `js/data/ai-assets.js`，提示词生成器和工具分发器共用同一份表，AI 叫了不存在的名字会自动回退到 `keep`。

- **背景 22 个**：`01_classroom_day` 白天教室、`02_classroom_sunset` 黄昏教室、`03_school_corridor` 走廊、`04_school_rooftop` 天台、`05_gymnasium` 体育馆、`06_school_library` 图书馆、`07_school_gate_sakura` 樱花校门、`08_infirmary` 校医室、`09_club_room` 社团活动室、`10_school_night` 夜晚校园、`ct_bakery` 面包房、`ct_beach` 海边、`ct_cafe` 咖啡馆、`ct_park` 公园、`ct_station` 车站、`ct_street` 小镇街道、`ct_bedroom` 卧室、`tsall` 全员变身图、CG：`cg_gate` 校门、`cg_storm` 暴风雨、`cg_sunrise` 日出、`cg_umbrella` 雨伞。
- **立绘 58 个文件**：常一江 37 张（男/女 × 校服/运动服 × 8 种表情，另加朱丽叶戏服 `jul_nrm/shy`、男娘 `mad_nrm/ann/shy`）；李佳瑜/杨小焜/刘馨桐/陈天睿/张宁远/赵鸣远各 3 张（`nrm` + 一个表情 + 性转版 `nrm`）；闻一鸣、赵子一、常爷爷各只有 `nrm`。
- **音乐 13 首**：`Upbeat1~4` 明快/活力/热闹、`Healing1/2` 治愈、`Mysterious1` 神秘、`Cozy1` 温暖、`Happy1` 甜蜜、`Melancholy1/2` 惆怅/遗憾、`Funny1` 搞笑、`Playful1` 俏皮。

## 每次问 AI 都带上当前状态

`js/ai-engine.js` 的 `buildAiContext(state)` 每回合都会拼进请求里，不只发玩家最新一句话：

- 每个角色当前好感度（`李佳瑜 32 / 72` 这样，满分 72）
- 当前场景 / 背景 / 在场立绘 / 音乐
- 回合数、随机开局种子、当前章节
- 之前剧情摘要（滚动更新的故事梗概，最长 900 字）+ 最近 6 回合的对话
- 玩家最新行动 / 选项

系统提示词要求 AI 根据这份状态决定下一句台词、场景、立绘、好感变化和选项，保持前后一致。

## CG 生成（按剧情，现画现用）

- AI 在关键时刻（新场景、情感高峰、结局）才会调 `generateCG`，prompt 按当前/接下来的剧情现写：谁在场、什么表情、什么场景、什么气氛，清新校园水彩风。**不预生成**，一局里一般只画几张。
- 生成时显示「AI 正在写剧情…」，生成好全屏显示（和现有 `cg_*` 一样，点一下收起），同时收进 **AI CG 鉴赏**（自由输入栏旁边的 🖼 CG 按钮，单独存 `xyl_ai_cg`，和剧本鉴赏分开），每张都记着触发它的剧情时刻和回合数。
- 图片 API 没配、或者生成失败：自动跳过，用当前背景代替，不报错、不卡住。
- 注意：图片 API 返回的临时链接可能过期，旧 CG 在鉴赏里可能打不开，这是提供商的限制。

## 🧪 药水按钮

游戏画面左侧（好感徽章下面）有个 **🧪 药水（男/女）** 按钮，AI 模式和剧本模式都能点：

- 点一下，常一江喝药水变性：男 ↔ 女来回切换，立绘立刻换成对应性别，代词（他/她）跟着变，带一个闪光变身特效。
- 再点一下就变回去。按钮上显示当前性别。
- AI 模式里还会把这次变性记进故事状态，下一回合发给 AI 时会写明「常一江喝下药水变成了女生/男生」，AI 要接着这个设定编下去，不能当没发生。

## AI 成就（和剧本成就分开）

成就面板（标题 › 成就）现在有两个页签：**剧本**（原来的 28 个成就，不动）和 **AI 模式**（8 个，单独存在 `xyl_ai_ach`，不覆盖剧本成就）：

| 成就 | 条件 |
|---|---|
| 第一次 AI 对话 | 完成 AI 模式的第一个回合 |
| 十回合 | 一局 AI 故事里走完 10 回合 |
| 三十回合 | 一局 AI 故事里走完 30 回合 |
| 心动 | AI 模式里常一江好感达到 50 |
| 第一张 CG | AI 按剧情生成第一张 CG |
| 第一个 AI 结局 | 打出任意一个 AI 结局 |
| 自由发挥 | 在 AI 模式里用自由输入说了一句话 |
| 众星捧月 | 一局里遇到 3 位以上不同角色 |

标题画面底部也会同时显示剧本成就和 AI 成就的解锁数。

## 存档（和剧本分开）

- AI 存档：`xyl_ai_save`（对话记录 + 好感 + 场景 + 故事摘要），标题/开局面板里点「继续上次的 AI 故事」读档；自由输入栏旁边的 **💾 存档** 随时手动存。
- AI 成就：`xyl_ai_ach`。AI CG：`xyl_ai_cg`。
- 剧本存档（`xyl_auto` / `xyl_s1~12`）、剧本成就（`xyl_ach`）、结局（`xyl_end`）一律不动，两个模式互不干扰。

## 还需要生成的贴图

常一江是主角，先给他补最全；其他角色按出场频率补。文件名按 `spr_<角色>_<服装>_<表情>.webp`，生成后直接丢进 `assets/sprites/`。

**优先（12 张，常一江 6 张排最前面）：**

| 文件名 | 角色 | 表情 | 用在哪 |
|---|---|---|---|
| `spr_cyjb_jul_hap.webp` | 常一江（朱丽叶戏服） | 开心 | 戏剧社演出、舞台成功 |
| `spr_cyjb_jul_sur.webp` | 常一江（朱丽叶戏服） | 惊讶 | 戏剧社突发状况 |
| `spr_cyjb_jul_cry.webp` | 常一江（朱丽叶戏服） | 哭 | 戏剧社感人/翻车场面 |
| `spr_cyjb_mad_hap.webp` | 常一江（男娘） | 开心 | 男娘喜剧桥段 |
| `spr_cyjb_mad_sur.webp` | 常一江（男娘） | 惊讶 | 男娘被认出来 |
| `spr_cyjb_mad_cry.webp` | 常一江（男娘） | 哭 | 男娘委屈/感动 |
| `spr_ljy_sch_shy.webp` | 李佳瑜 | 害羞 | 班长脸红 |
| `spr_ljy_sch_ann.webp` | 李佳瑜 | 生气 | 班长训人 |
| `spr_lxt_sch_hap.webp` | 刘馨桐 | 开心 | 学霸难得笑 |
| `spr_ctr_sch_hap.webp` | 陈天睿 | 开心 | 导演满意 |
| `spr_wym_sch_hap.webp` | 闻一鸣 | 开心 | 戏剧社日常 |
| `spr_zzy_sch_hap.webp` | 赵子一 | 开心 | 女篮赢球 |

**延伸（5 项）：**

| 文件名 | 说明 |
|---|---|
| `spr_gp_sch_hap.webp` | 常爷爷·开心，豆浆铺温馨场面 |
| `spr_cyjb_maid_nrm.webp` / `spr_cyjb_maid_hap.webp` / `spr_cyjb_maid_shy.webp` | 常一江女仆装（平常/开心/害羞）。这是新服装，生成后要我再加一行代码映射才能用，告诉我一声就行 |
| `ct_soybar.webp`（背景） | 豆浆铺内部。现在只有铺子所在的街道，没有店内 |
| `ct_festival.webp`（背景） | 校园祭/夜市，随机故事很适合的热闹场景 |

**加新贴图后要同步改两处，否则 AI 叫不到**：`js/data/characters.js` 的 `NPC_EXPR`（把新表情加进该角色的列表）和 `js/data/ai-assets.js` 的 `AI_SPRITES`（把文件名加进该角色的 `files`，并改一句说明）。常一江的新表情不用改这两处——主角立绘走另一套回退逻辑，有文件就能用。加完跑一遍 `node tools/gen-precache.js` 更新离线清单。

## 限制

- 文字 API 按量收费（Agnes 默认用 `agnes-3.0-flash`，DeepSeek 更便宜），每回合 1 次请求，失败会重试 1 次，再失败会显示错误和「重试」选项，不会崩。
- AI 偶尔会写错格式：解析失败时会自动修一次；好感、背景、立绘、音乐、选项都有校验和回退（不存在的名字 → 保持当前；好感超出 → 截断；选项多于 4 个 → 截断）。
- 生成的 CG 存在提供商的临时链接里，可能过期；AI 模式的存档只记链接，不下载图片。
- AI 模式要联网调 API；剧本模式完全离线。

## 文件清单

新增：`js/ai-config.js`（两个 API 的设置 + AI 模型库 `xyl_ai_models`）、`js/ai-engine.js`（提示词/状态/文字+图片调用/解析）、`js/ai-tools.js`（工具分发器 `callTool`）、`js/ai-ui.js`（回合流程/开局/存档/成就/CG 画廊/药水按钮/模型库界面）、`js/data/characters.js`（人设）、`js/data/story-bible.js`（世界观 + 12 个随机开局 + 6 个 AI 结局）、`js/data/ai-assets.js`（素材目录）、`README-AI.md`（本文件）。

改动：`index.html`（AI 模式按钮、AI 设置页签与面板、AI 成就页签、AI 界面元素、脚本引用）、`css/style.css`（AI 界面样式）、`js/engine.js`（只加了 `window.XYL_AI` 桥接和 AI 模式下的输入守卫，剧本逻辑一行没改）。

## 本地测试

```bash
python3 -m http.server
# 打开 http://localhost:8000/，点 🤖 AI 模式
# 改过 html/css/js/素材后跑一次：node tools/gen-precache.js
```
