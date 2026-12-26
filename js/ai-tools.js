/* ---- AI 模式 · 工具分发器（唯一入口 callTool）----
   提示词里列出的函数，和这里支持的函数一一对应，名字与参数完全相同。
   分发器只做三件事：校验参数（名字必须在素材目录里）、执行、返回结果。
   不在表里的工具一律拒绝；参数非法时回退到 keep / 默认值，绝不崩溃。

   工具一览（完整说明见 README-AI.md）：
   speak(speaker, dialogue)          说一句台词
   narrate(text)                     显示一段旁白
   switchScene(background)           切换场景/背景
   switchMusic(bgm)                  切换音乐/BGM
   setWeather(weather, time)         改天气（粒子）与时间（颜色滤镜）
   switchSprite(id, expression, position)  切换角色立绘
   hideSprite(id)                    撤下立绘
   addAffection(id, delta)           好感增减（每回合每人 -5..+5）
   giveOptions(options)              给出 2~6 个选项
   giveItem(name, desc, to, imagePrompt)  给玩家/角色一件道具（进背包，可配图）
   showItem(id/name)               展示背包里已有的道具
   generateCG(prompt, moment)        按剧情生成 CG（图片 API，未配置时跳过）
   showCG(nameOrUrl, caption)        全屏显示一张 CG（已有 cg_* 或刚生成的图）
   sendPhoneMessage(from, text)      让已出场的角色发一条短信（手机界面弹出，存进手机历史）
   setRelationship(id, stage)        关系阶段一次升一档（同学→朋友→暧昧→恋人，不跳级、不降级）
   setAffectionCap(id, cap)          调单人好感上限（40~100，每人每局最多 2 次）
   showChapter(title)                全屏章节标题卡（点一下继续，只在大转折时用）
   unlockAchievement(id)             AI 解锁一个 AI 成就（每回合最多 1 个、两次至少隔 5 回合）
   playSound(name)                   放一个音效（白名单 19 个，每回合最多 2 次）
   playEffect(name)                  放一个画面特效（白名单 8 个，每回合最多 2 次；bw/bars 是持久状态）
   setPromise(who, what, when)       立一个约定（未完成最多 5 条，重复拒绝）
   cancelPromise(id, done)           取消/完成一条约定（done:true 完成，done:false 取消）
   setTime(slot/date/advanceDays)    调时间（跳到某天/某时段，可前跳可倒回）
   addAchievement(name, desc)        AI 按剧情新加一个成就并当场解锁
   removeItem(id/name)               从背包拿走一件道具
   setFlag(key, text)                记/清一条剧情标记
   endGame(endingId, epilogue)       打出 AI 结局，结束本局
*/
var AI_TOOLS=[
 {name:'speak',viaField:true,desc:'说一句台词。speaker 用角色代号：C=常一江，P=玩家，ljy/yxk/lxt/ctr/zny/zmy/wym/zzy/lsr/tqz/wzw/zab/xjt/gmx/wyx/wmh/lyh/fsx/gyf/gzx/zwd/zjm/gp/hu/dean/zyj/lg=对应同学/爷爷/老师。性转后的角色说话仍用原来代号（比如性转后的赵鸣远仍用 zmy，不要写 zmyx）。',params:{speaker:'string（必填，见上）',dialogue:'string（必填，台词本身，不要带说话人名字）'},ex:{name:'speak',args:{speaker:'C',dialogue:'……豆浆。它自己扑上来的。'}}},
 {name:'narrate',viaField:true,desc:'显示一段旁白（没有说话人，描写场景/心理/时间流逝）。',params:{text:'string（必填）'},ex:{name:'narrate',args:{text:'九月的风里，还夹着一点没来得及收走的夏天。'}}},
 {name:'switchScene',desc:'切换场景/背景。background 必须是素材目录（系统提示词第七节）里的背景名，或 keep（保持当前背景）。背景要跟当前时段对得上：教室白天/中午用 01_classroom_day、黄昏用 02_classroom_sunset，其他地点只有一个版本、不用换图，但时间描写必须跟时钟一致。换了背景记得让不在这个场景的人 hideSprite。',params:{background:'string（必填，见素材目录或 keep）'},ex:{name:'switchScene',args:{background:'07_school_gate_sakura'}}},
 {name:'switchMusic',desc:'切换音乐/BGM。bgm 必须是素材目录里的音乐名，或 keep（保持当前音乐）。',params:{bgm:'string（必填，见素材目录或 keep）'},ex:{name:'switchMusic',args:{bgm:'Cozy1'}}},
 {name:'setWeather',desc:'改天气和时间。weather 只能是 clear（晴朗）/ rain（下雨）/ snow（下雪）/ petals（花瓣飘落）/ none（关掉天气效果）；time 只能是 morning（清晨）/ noon（正午）/ sunset（黄昏）/ night（夜晚）/ keep（保持当前时间）。天气是在画面上盖一层粒子（雨丝/雪花/花瓣），时间是盖一层颜色滤镜（清晨微亮、正午正常、黄昏暖色、夜晚深蓝），滤镜跟着时段走；换背景用 switchScene，背景按当前时段选（教室有白天/黄昏两个版本，其他地点只有一个版本）。天气时间要跟着剧情和场景走：室内别突然下雨、夜里别突然变正午，别一天里来回横跳；同一回合最多调一次，调两次一样的不会重复叠加。换场景时天气时间保持不变，除非剧情需要再调。',params:{weather:'string（可选，clear|rain|snow|petals|none；不写保持当前天气）',time:'string（可选，morning|noon|sunset|night|keep；不写或 keep 保持当前时间）'},ex:{name:'setWeather',args:{weather:'rain',time:'sunset'}}},
 {name:'switchSprite',desc:'【最常用，每回合至少调一次】让角色上台 / 换表情。不调就不在画面上；谁要开口，开口前必须先上台。只有此刻真的在场的人才上台：只是被提到、被谈论、被回忆、被转述、打电话、发短信的人绝不能上台（提到 ≠ 上台）。被提到的人真想让他露脸（回忆、转述、想象、电话那头），就传 ghost:true 以半透明虚影上台，一眼能看出不在场；他本人真进场时，再调一次不带 ghost 的换回正常版。\n  参数：id（必填，角色代号：cyj 常一江 / player 主角 / ljy / yxk / lxt / ctr / zny / zmy / wym / zzy / lsr / tqz / wzw / zab / xjt / gmx / wyx / wmh / lyh / fsx / gyf / gzx / zwd / zjm / gp / hu / dean / zyj / lg）；expression（必填：nrm 平常 / hap 开心 / shy 害羞 / sur 惊讶 / ann 生气 / irr 不耐烦 / dis 嫌弃 / cry 哭；按这一句的情绪选，别一直 nrm。张宁远男版校服与便服、张宁远女版（swapped）校服与便服、常一江女版（swapped）校服、常一江男版校服、李佳瑜校服与便服、李佳瑜男版（swapped）校服、陈天睿男版校服、陈天睿女版（swapped）校服这十一套另有四个中性表情：cnf 疑惑 / thk 思考 / daz 茫然 / cur 好奇，只给这十一套穿着时用）；position（可选 left|right；不写：已在台上的留原位，新上台的站空边，两边都满就顶掉先上的）。\n  只有 id=cyj 可传 outfit：sch 校服 / cas 便服（男米色卫衣、女淡紫卫衣）/ rst 运动服（黑色卫衣）/ jul 朱丽叶戏服 / mad 男娘（jul、mad 仅男生版，只有部分表情，缺的自动回退 nrm）；不写就保持当前服装。id=player 只有便服，不用传 outfit。王艺潇（wyx）也可以传 outfit：sch 戴口罩（默认就是戴口罩）/ opn 摘口罩；她过敏、平时戴口罩，熟了、在室内或剧情需要时才摘口罩。张宁远（zny）也可以传 outfit：sch 校服 / cas 便服，男版女版都有两套（男版便服是黑紫连帽外套、白T大像素兔印花、抱白兔玩偶；性转版校服是深色缎带、紫白条纹运动外套，便服是大型花朵蕾丝发饰、紫白荷叶边洛丽塔风私服）。李佳瑜（ljy）也可以传 outfit：sch 校服（默认）/ cas 便服（浅紫露肩衬衫、深紫格纹短裙），只有女版有便服，性转男版只有校服；放学后、周末、校外约会等不在学校上课的场合穿便服，在校上课穿校服。\n  swapped（可选 boolean，仅 cyj / player / ljy / yxk / lxt / ctr / zny / zmy / wym / zzy / lsr / tqz / wzw / zab / xjt / gmx / wyx / wmh / lyh / gzx）：true=喝药水变成另一性别，false=变回；变性后表情照样 8 个全有；不写就保持原状。变性会记进【性别状态】，别每回合重复传。\n  同屏最多两人；不要写文件名，程序会按 id + outfit + expression 自己找图。',params:{id:'string（必填）',expression:'string（必填）',outfit:'string（可选，仅 id=cyj：sch|cas|rst|jul|mad；仅 id=wyx：sch 戴口罩|opn 摘口罩；仅 id=zny：sch 校服|cas 便服（男版女版都可）；仅 id=ljy：sch 校服|cas 便服（仅女版，男版只有校服））',position:'string（可选，left|right；不写时已在场留原位、新上场站空边、两边满顶掉先上的）',swapped:'boolean（可选，同学、常一江或主角）',ghost:'boolean（可选，true=半透明虚影上台：被提到的人露脸用，本人不在场；不写=false 正常上台）'},ex:{name:'switchSprite',args:{id:'ljy',expression:'hap',position:'left'}}},
 {name:'hideSprite',desc:'撤下某个角色的立绘（该角色离场）。及时退场：角色说完告别、离开，或者对话焦点已经转走、接下来几回合都不再出场时，同一回合的 actions 里就要调 hideSprite 让他退场，别让人一直杵在台上；换背景时先把不在新场景的人 hideSprite 再切（或同一切），别等新场景的人上场了旧人还站着；一场戏结束、转场、时间跳过时，台上的人能退就退，别留着凑数，需要时再叫回来。',params:{id:'string（必填）'},ex:{name:'hideSprite',args:{id:'ljy'}}},
 {name:'addAffection',desc:'好感增减。id 是角色代号：常一江（cyj）与十九位同学（ljy/yxk/lxt/ctr/zny/zmy/zzy/wym/lsr/tqz/wzw/zab/gmx/wyx/wmh/lyh/fsx/gyf/gzx）都有好感度，常爷爷、胡老师、教导主任没有好感度（调了会报错）；delta 是整数，每回合每人只能 -5..+5，超出会被截断；好感总分范围 -16..72。温柔/帮忙/真心话加好感，伤人/冷漠/食言扣好感。',params:{id:'string（必填）',delta:'number（必填，-5..+5）'},ex:{name:'addAffection',args:{id:'cyj',delta:2}}},
 {name:'giveItem',desc:'给玩家（或某个角色）一件道具，例如一杯豆浆、一个 U 盘、一张纸条。道具会进背包（道具面板里能看到），存进 AI 存档，下一回合的上下文会列出已有道具，AI 可以让角色使用或提到它。想给道具配一张小图时填 imagePrompt（用图片 API 生成，失败就只显示文字，不会卡住）；不填就只有文字。道具本身不加好感——想让道具带来好感变化时，再调一次 addAffection。',params:{name:'string（必填，道具名，如“一杯热豆浆”）',desc:'string（必填，一句话说明这是什么，有什么用）',to:'string（可选，给谁：player=玩家，cyj=常一江，或其他角色代号，默认 player）',imagePrompt:'string（可选，道具小图的画面描述，如“一杯冒着热气的豆浆，卡通贴纸风格”）'},ex:{name:'giveItem',args:{name:'一杯热豆浆',desc:'常一江请的豆浆，还冒着热气',to:'player',imagePrompt:'一杯冒着热气的豆浆，卡通贴纸风格'}}},
 {name:'giveUsableItem',desc:'给玩家一件“能使用的道具”（消耗品）：和 giveItem 一样进背包，但多了 use（使用效果，只能是白名单里的三种）：{type:"affection",id:"角色代号",delta:-5..5}（玩家在背包里点“使用”一次，给该角色加/扣好感，走 addAffection 的刻度 -16~72）；{type:"swap",id:"角色代号"}（点“使用”一次，给该角色喝药水变性，走 switchSprite swapped:true 的同一套性别记录，id 必须是有性转版的角色）；{type:"text",text:"使用时显示的一句话"}（只显示文字，无数值效果）。道具本身不加好感，用的时候才生效；用完就从背包消失。想给普通道具（不能用）调 giveItem。你在剧情里让角色用它时，不要调不存在的 use 函数：在台词里写出来，并调一次对应的效果（affection 走 addAffection，变性走 switchSprite swapped:true）。',params:{name:'string（必填）',desc:'string（必填）',to:'string（可选，默认 player）',imagePrompt:'string（可选）',use:'object（必填，三种之一：affection/swap/text）'},ex:{name:'giveUsableItem',args:{name:'一颗定心丸',desc:'吃下去会冷静下来',to:'player',use:{type:'affection',id:'cyj',delta:2}}}},
 {name:'showItem',desc:'把背包里已有的某件道具拿出来展示（有图就显示图，没图就显示名字和说明）。id 或 name 二选一填。',params:{id:'string（可选，道具 id）',name:'string（可选，道具名）'},ex:{name:'showItem',args:{name:'一杯热豆浆'}}},
 {name:'giveOptions',viaField:true,desc:'给出 2~6 个选项，让玩家选下一步。每个选项只有文字；不要在这里写选项的后果。也可以在某条台词的 actions 里调：播到那句时先弹出选项，玩家选完继续播本回合剩下的台词（不是进下一回合）。一回合里可以多次给选项，也可以只在回合末尾给一次——全凭剧情需要，不要为多给而多给。',params:{options:'array（必填，2~6 个字符串）'},ex:{name:'giveOptions',args:{options:['「赔你一杯豆浆吧。」','默默递上一包纸巾','「带我一程，我不认路！」']}}},
 {name:'generateCG',desc:'按当前/接下来的剧情生成一张 CG（值得纪念的场面就用：新场景的重要一幕、剧情名场面、情感高峰、约会/活动高潮、结局等，大约每 4~6 回合一张，别一整局都不画）。prompt 用中文详细描写画面：谁在场、什么表情、什么场景、什么气氛、画风要和本作一致（清新校园、水彩感）。prompt 里出现哪个角色，就要写清那个角色的具体外貌特征（发色发型、服装、标志性配饰，按系统提示词【CG 用角色外貌速查】写），不要只写名字。kind 只能是 cg。图片 API 未配置时会自动跳过，不会报错。如果 CG 没生成（没配图片 API 或生成失败），剧情照常继续，不要在台词里提 CG、不要追问、不要重画同一张。同一个场景、同一时刻不要重复生成 CG；已经生成过的画面不要再画一遍，想换画面就等场景或剧情明显变了再生成。',params:{prompt:'string（必填，画面描述）',moment:'string（必填，这张 CG 对应的剧情时刻，如“雨天共伞”）',kind:'string（固定为 cg）'},ex:{name:'generateCG',args:{prompt:'黄昏的樱花校门下，短黑发碎发、穿校服的常一江和米色卫衣的转学生并肩站着，两人共撑一把伞，清新校园水彩风格',moment:'雨天共伞',kind:'cg'}}},
 {name:'showCG',desc:'全屏弹出一张已有的 CG 大图。nameOrUrl 只填已有的 CG 名字（cg_gate/cg_storm/cg_sunrise/cg_umbrella）。generateCG 画好的图会自动全屏显示，不需要再调 showCG。',params:{nameOrUrl:'string（必填）',caption:'string（可选，CG 下方的小字）'},ex:{name:'showCG',args:{nameOrUrl:'cg_umbrella',caption:'一把伞，两个人'}}},
 {name:'sendPhoneMessage',desc:'让一个已出场的角色给玩家发一条短信。from 必须是已经出场的人（在剧情里露过面：说过话或上过场）；玩家不能发，李主任（教导主任）不给学生发短信。text 是短信内容，50 字内，超了会被截断。效果：手机界面弹出来显示这条短信，同时存进手机历史（之后能在菜单里再看），也记进剧情记录。每回合最多 1 条。只在剧情需要时用：角色有话想私下说、发来一张照片的留言、约时间地点，别每回合都发。',params:{from:'string（必填，已出场角色的代号）',text:'string（必填，50 字内）'},ex:{name:'sendPhoneMessage',args:{from:'ljy',text:'周六排练别迟到，我在小礼堂等你。'}}},
 {name:'setRelationship',desc:'改玩家和某个人的关系阶段。stage 只能是 同学/朋友/暧昧/恋人 四档；只能往上走、一次升一档（同学→朋友→暧昧→恋人），跳级或降级都会被拒绝。关系阶段存在存档里，好感页会显示，也会进每回合的上下文。关系阶段只是展示和参考：结局看玩家实际追了谁、谁的好感最高。',params:{id:'string（必填，攻略对象代号）',stage:'string（必填，同学|朋友|暧昧|恋人）'},ex:{name:'setRelationship',args:{id:'ljy',stage:'朋友'}}},
 {name:'setAffectionCap',desc:'调某个人的好感上限。cap 只能是 40~100 的整数（默认 72，下限一直是 -16 不变）；每人每局最多调 2 次，超了会被拒绝。调完之后 addAffection 会按新上限截断（比如上限 40 时好感最多到 40）；上限低于当前好感时，当前好感会被压到新上限。好感页和每回合的上下文都会显示当前上限。',params:{id:'string（必填，攻略对象代号）',cap:'number（必填，40~100 的整数）'},ex:{name:'setAffectionCap',args:{id:'cyj',cap:80}}},
 {name:'showChapter',desc:'弹一张全屏章节标题卡（点一下继续）。title 是章节名，20 字内，超了会被截断，空的会报错。章节名记进存档的章节列表和剧情记录。只在场景或时间大转折时用（比如新的一天、换了大篇章），别每回合都弹。',params:{title:'string（必填，章节名，20 字内）'},ex:{name:'showChapter',args:{title:'第二章 · 雨后的天台'}}},
 {name:'unlockAchievement',desc:'AI 解锁一个 AI 成就。id 只能是已有的 8 个 AI 成就之一（ai_first 第一次 AI 对话 / ai_10 十回合 / ai_30 三十回合 / ai_heart 心动 / ai_cg 第一张 CG / ai_end 第一个 AI 结局 / ai_free 自由发挥 / ai_3char 众星捧月）。每回合最多解锁 1 个；两次 AI 解锁至少隔 5 回合；已经解锁过的重复调会被忽略，不重复记、不占每回合次数、不刷新 5 回合冷却。程序自动解锁（比如走满 10 回合）不受这些限制。别为刷成就硬编剧情：只在剧情里真的达成了再解锁。',params:{id:'string（必填，8 个 AI 成就 id 之一）'},ex:{name:'unlockAchievement',args:{id:'ai_heart'}}},
 {name:'playSound',desc:'放一个音效。name 只能是白名单里的 19 个（tick/click/pop/pick/heart/down/zap/thump/flash/magic/friend/hit/miss/ach/end/sad/bell/whoosh/rain），不在白名单报错；每回合最多 2 次；只在剧情需要时用（上课铃、门铃、雷声、心跳、神秘事件等），别每回合都放。音效是 WebAudio 合成的，无需素材文件，跟随主音量/静音设置（静音时不响）。',params:{name:'string（必填，白名单里的音效名）'},ex:{name:'playSound',args:{name:'bell'}}},
 {name:'playEffect',desc:'放一个画面特效。name 只能是白名单里的特效名（见系统提示词第八节的白名单），不在白名单报错；每回合最多 2 次；持久状态打开后记得在合适的回合调 *off 关掉；只在剧情需要时用，别每回合都放。',params:{name:'string（必填，白名单里的特效名）'},ex:{name:'playEffect',args:{name:'shake'}}},
 {name:'setPromise',desc:'立一个约定。who 是已出场角色的代号（常一江也可以）；what 是约定内容，50 字内，超了会被截断；when 是时间描述文字，如“周六下午”“明天放学后”，20 字内；date 是约定那天的日期（YYYY-MM-DD，如“2026-09-05”），立约时按【当前时间】里的日期算出来填上——填了 date，到那天上下文会醒目提醒赴约。同一人+同一内容重复立约会被拒绝；未完成的约定最多 5 条，满了会被拒绝。约定存在存档里，每回合的上下文都会列出未完成的约定，时间到了 AI 要主动提起来。',params:{who:'string（必填，已出场角色的代号）',what:'string（必填，约定内容，50 字内）',when:'string（必填，时间描述，如“周六下午”）',date:'string（可选，约定那天的日期 YYYY-MM-DD，如“2026-09-05”）'},ex:{name:'setPromise',args:{who:'ljy',what:'周六下午一起去小礼堂排练',when:'周六下午',date:'2026-09-05'}}},
 {name:'cancelPromise',desc:'取消/完成一条约定。id 是约定的 id：每回合上下文的【约定】里每条都标了 id（如 pr1），原样照抄，绝不要自己编。不存在的 id 会报错、并告诉你当前未完成的约定有哪些 id；已经完成/取消过的约定再调也会报错。赴约的剧情写完就调这个销掉约定，别让它一直留在未完成列表里。',params:{id:'string（必填，约定 id，照上下文【约定】里标的填）',done:'boolean（可选，true 完成 / false 取消，默认 false）'},ex:{name:'cancelPromise',args:{id:'pr1',done:true}}},
 {name:'setTime',desc:'调时间：把时钟调到指定日期/时段。slot 只能是 morning（早上）/ noon（中午）/ sunset（黄昏）/ night（晚上）；date 是具体日期，如“2026-09-06”或“9月6日”，只能在开学年内（2026-09-01 到 2027-07-31）；advanceDays 是往后跳几天（负数就是往回倒几天）。三个参数至少填一个，可以一起填（先按 date 定日期，再按 advanceDays 往前/往后推）。时间每回合自动走 15 分钟（一个场景约 15 分钟），setTime 只用来跳大段（场景写完、第二天、约定的日子）；跳完继续每回合 +15 分钟。剧情里写了跳时间（转眼到了放学、第二天早上、几小时后）就必须调 setTime，不能只在旁白里带过。跳到约定那天，到了就提醒赴约。往回倒只改时钟，不撤销剧情、好感和约定。调完时间天气滤镜会跟着时段走。',params:{slot:'string（可选，morning|noon|sunset|night）',date:'string（可选，具体日期，如“2026-09-06”或“9月6日”）',advanceDays:'number（可选，往后跳几天，负数往回倒）'},ex:{name:'setTime',args:{advanceDays:3,slot:'sunset'}}},
 {name:'addAchievement',desc:'AI 按剧情新加一个 AI 成就并当场解锁。name 是成就名（中文，20 字内），desc 是一句话说明怎么拿到的（50 字内）。和 unlockAchievement 共用每回合 1 次的解锁次数（同一回合只能解锁一个成就，新加和解锁旧的加起来只能 1 个），两次解锁至少隔 5 回合；同名成就不重复加，每局最多新加 20 个。只在剧情里真的发生了值得纪念的事才加（比如第一次牵手、守约、某个独一无二的事件），别每回合都加、别为刷成就硬编剧情。',params:{name:'string（必填，成就名，中文，20 字内）',desc:'string（必填，一句话说明，50 字内）'},ex:{name:'addAchievement',args:{name:'雨中共伞',desc:'雨天和常一江共撑一把伞走回家'}}},
 {name:'removeItem',desc:'从背包里拿走一件道具。id 或 name 二选一填，背包里必须有这件道具，没有会报错。道具用完了、还回去了、送人了、被没收了，就调它；能使用的道具连使用效果一起删。别没事删玩家的东西。',params:{id:'string（可选，道具 id）',name:'string（可选，道具名）'},ex:{name:'removeItem',args:{name:'一杯热豆浆'}}},
 {name:'setFlag',desc:'记一条剧情标记（跨回合的剧情事实），之后每回合的上下文都会列出来，剧情能按它分支。key 是英文短标识（字母、数字、下划线，如 knows_secret），text 是一句话写明的事实（50 字内，如“常一江知道了主角的秘密”）；text 传空字符串表示清除这条标记。每局最多 30 条。只记值得跨回合记住的事（知道了秘密、欠了人情、守约了、第一次做了某事），鸡毛蒜皮别记。',params:{key:'string（必填，英文标识，如 knows_secret）',text:'string（必填，标记内容，50 字内；空字符串=清除这条标记）'},ex:{name:'setFlag',args:{key:'knows_secret',text:'常一江知道了主角的秘密'}}},
 {name:'endGame',viaField:true,desc:'打出 AI 结局，结束本局。endingId 只能是素材目录里列的 AI 结局 id：ai_good（真爱）/ ai_friend（友情）/ ai_distant（疏远）/ ai_funny（搞笑）/ ai_bitter（苦涩）/ ai_open（开放）。epilogue 是结局尾声文字。',params:{endingId:'string（必填）',epilogue:'string（必填，结局尾声）'},ex:{name:'endGame',args:{endingId:'ai_good',epilogue:'樱花落下来的时候，他终于把那句话说出口了。'}}}
];
var AI_TOOL_NAMES=AI_TOOLS.map(function(t){return t.name});
/* 主角各服装实际有的表情；有性转（x）立绘的十八位同学，性转版 8 个表情全有 */
var AI_CY_OUTFIT_EXPR={sch:['nrm','hap','shy','sur','ann','irr','dis','cry'],rst:['nrm','hap','shy','sur','ann','irr','dis','cry'],cas:['nrm','hap','shy','sur','ann','irr','dis','cry'],jul:['nrm','hap','shy','sur','cry'],mad:['nrm','hap','ann','shy','sur','cry']};
var AI_SWAPPABLE=['ljy','yxk','lxt','ctr','zny','zmy','wym','zzy','lsr','tqz','wzw','zab','xjt','gmx','wyx','wmh','lyh','gzx','cyj','player']; /* 可性转二十位：十八位同学 + 常一江 + 主角 */
/* ---- 角色锁（state.charLock[id]={pre,post}，开局前由玩家设定）----
   pre=true：原版被锁 → 该角色开局即性转，不可变回；post=true：性转版被锁 → 该角色不可变性；
   pre && post 都 true：该角色本局消失。player 的 both-locked 不会出现，万一出现按 post-only 处理。 */
function aiLockOf(state,id){if(state&&state.charLock&&state.charLock[id]){var _l=state.charLock[id];if(id==='player'&&_l.pre&&_l.post)return {pre:false,post:true};return {pre:!!_l.pre,post:!!_l.post}}return {pre:false,post:false}}
function aiIsGone(state,id){if(id==='player')return false;var _l=aiLockOf(state,id);return _l.pre&&_l.post}
function aiLockBlocksSwap(state,id,toSwapped){if(aiIsGone(state,id))return true;var _l=aiLockOf(state,id);if(toSwapped&&_l.post)return true;if(!toSwapped&&_l.pre)return true;return false}
/* 两版都锁（本局不存在）的角色 id 列表：反派线角色锁全封禁，永远返回空；扮演角色就是主角，永不算消失 */
function aiGoneIds(state){
if(!state||state.villain||!state.charLock)return [];
return Object.keys(state.charLock).filter(function(id){return id!=='player'&&id!==state.roleplay&&aiIsGone(state,id)});
}
/* 文本里有没有提到被锁消失角色的全名（老师再加称呼别名：李主任/郑老师/刘老师）；
   只认全名、不认短称（佳瑜不算），主角正好同名时跳过那一位，别误伤。命中返回名字，没命中返回 null */
function aiGoneNameHit(state,text){
var t=String(text||'');if(!t)return null;
var ids=aiGoneIds(state);
for(var i=0;i<ids.length;i++){
var c=(typeof CHARACTERS!=='undefined')?CHARACTERS[ids[i]]:null;if(!c)continue;
var names=[c.name];
if(['gp','hu','dean','zyj','lg'].indexOf(ids[i])>=0&&c.short&&c.short!==c.name)names.push(c.short);
for(var j=0;j<names.length;j++){
if(names[j]&&names[j]!==state.pn&&t.indexOf(names[j])>=0)return names[j];
}
}
return null;
}
/* id 归一：C/P、中文全名、性转代号都归到基础代号，判消失/查角色时别漏 */
function aiResolveId(id){
var s=String(id||'').trim();if(!s)return s;
if(s==='C')return 'cyj';if(s==='P')return 'player';
if(typeof CHARACTERS!=='undefined'){
if(CHARACTERS[s])return s;
for(var k in CHARACTERS){if(CHARACTERS[k].name===s)return k}
if(s==='郑老师')return 'zyj';if(s==='刘老师')return 'lg';if(s==='李主任')return 'dean';
}
return aiBaseId(s);
}
/* 有好感度的角色：常一江 + 十六位同学。常爷爷、胡老师、教导主任不是攻略对象，没有好感度。 */
var AI_ROMANCE=['cyj','ljy','yxk','lxt','ctr','zny','zmy','zzy','wym','lsr','tqz','wzw','zab','gmx','wyx','wmh','lyh','fsx','gyf','gzx'];
/* 音效/特效白名单（playSound / playEffect 共用；名字必须和 engine.js 里 sfx/fx 的 switch 一致） */
var AI_SFX=['tick','click','pop','pick','heart','down','zap','thump','flash','magic','friend','hit','miss','ach','end','sad','bell','whoosh','rain'];
var AI_FX=['shake','flash','bw','bwoff','bars','barsoff','fadeblack','pulse','blood','bloodoff','flicker','flickeroff','glitch','glitchoff'];
/* 天气时间白名单与中文名（setWeather / 上下文【天气时间】共用） */
var AI_WEATHER=['clear','rain','snow','petals','none'];
var AI_TIME=['morning','noon','sunset','night'];
var AI_WEATHER_N={clear:'晴朗',rain:'下雨',snow:'下雪',petals:'花瓣飘落',none:'无天气效果'};
var AI_TIME_N={morning:'清晨',noon:'正午',sunset:'黄昏',night:'夜晚'};
/* 关系阶段白名单（setRelationship）：只能一次升一档，不跳级、不降级 */
var AI_REL_STAGES=['同学','朋友','暧昧','恋人'];
/* AI 成就 id 清单（unlockAchievement 用；AI_ACH 在 ai-ui.js 里定义，这里运行时取，取不到时用这份兜底） */
var AI_ACH_IDS_FALLBACK=['ai_first','ai_10','ai_30','ai_heart','ai_cg','ai_end','ai_free','ai_3char'];
function aiAchIds(){if(typeof AI_ACH!=='undefined'&&AI_ACH&&AI_ACH.length)return AI_ACH.map(function(a){return a.id});return AI_ACH_IDS_FALLBACK.slice()}
function aiAchName(id){if(typeof AI_ACH!=='undefined'&&AI_ACH){for(var i=0;i<AI_ACH.length;i++)if(AI_ACH[i].id===id)return AI_ACH[i].n}return id}
/* 单人好感上限（setAffectionCap）：state.affCap[id]，缺省 72；下限固定 -16 */
function aiAffCapOf(state,id){if(state&&state.affCap&&typeof state.affCap[id]==='number')return state.affCap[id];return 72}
/* 关系阶段（setRelationship）：state.rel[id]，缺省“同学” */
function aiRelOf(state,id){if(state&&state.rel&&state.rel[id])return state.rel[id];return '同学'}
/* ---- 能使用道具的 use 白名单校验：返回 null 表示合法，否则返回报错原因（调用方直接 fail，不给道具） ---- */
function aiValidateItemUse(use){
if(!use||typeof use!=='object'||Array.isArray(use))return 'use 必须是对象';
if(use.type==='affection'){
if(AI_ROMANCE.indexOf(use.id)<0)return 'affection 的 id 必须是攻略对象：'+String(use.id||'');
var d=use.delta;
if(typeof d!=='number'||isNaN(d)||Math.round(d)!==d||d<-5||d>5)return 'affection 的 delta 必须是 -5~5 的整数';
return null;
}
if(use.type==='swap'){
if(AI_SWAPPABLE.indexOf(use.id)<0)return 'swap 的 id 必须是有性转版的角色：'+String(use.id||'');
return null;
}
if(use.type==='text'){
if(typeof use.text!=='string'||!use.text.trim())return 'text 的 text 不能为空';
return null;
}
return 'use.type 只能是 affection / swap / text';
}
/* 能使用道具的效果一句话（上下文【随身道具】和背包里都用它）： */
function aiItemUseText(use){
if(!use||!use.type)return '';
var nm=function(id){return (typeof CHARACTERS!=='undefined'&&CHARACTERS[id])?CHARACTERS[id].name:id};
if(use.type==='affection')return '可使用：用一次给'+nm(use.id)+' '+(use.delta>0?'+':'')+use.delta+' 好感';
if(use.type==='swap')return '可使用：用一次给'+nm(use.id)+'喝药水变性';
if(use.type==='text')return '可使用：显示“'+String(use.text||'').slice(0,30)+'”';
return '';
}
/* ---- 立绘位（slots）：左右两个一样大的槽位，所有角色一视同仁 ----
   state.slots 是按上场顺序排的数组，最多 2 条：{id, e, side:'l'|'r', o?（仅 cyj 的服装）}。
   旧存档只有 cy/np 时，第一次访问就地迁移：同学按原来站位，主角站空着的那边。 */
function aiSlots(st){
  if(!st)return [];
  if(!Array.isArray(st.slots)){
    st.slots=[];
    var cyOn=st.cy&&st.cy.on, npOn=st.np&&st.np.on;
    if(cyOn)st.slots.push({id:'cyj',e:(st.cy.e||'nrm'),o:(st.cy.o||'sch'),side:(npOn&&(st.np.side||'l')==='l')?'r':'l'});
    if(npOn)st.slots.push({id:st.np.id,e:(st.np.e||'nrm'),side:(st.np.side||'l')});
  }
  return st.slots;
}
function aiBaseId(id){if(!id)return id;if(id==='C')return 'cyj';if(id==='gzxg')return 'gzx'; /* 郭子煦性转版代号 gzxg 不是去尾 x 的规律，单独归一 */if(typeof CHARACTERS!=='undefined'&&CHARACTERS[id])return id;if(id.length>1&&id.charAt(id.length-1)==='x'&&typeof CHARACTERS!=='undefined'&&CHARACTERS[id.slice(0,-1)])return id.slice(0,-1);return id} /* 基础代号：性转代号去尾 x（zmyx→zmy），判断“同一个人”时用它比 */
function aiSlotOf(st,id){var ss=aiSlots(st);for(var i=0;i<ss.length;i++)if(aiBaseId(ss[i].id)===aiBaseId(id))return ss[i];return null} /* 按基础代号比：台上已有 zmy 时，传 zmyx 也找得到，不会重复建槽 */
function aiSlotOutfit(st,id){var s=aiSlotOf(st,id);return s?s.o:null}
/* callTool(name, args, ctx)：ctx 由 ai-ui.js 传入，含 bridge/状态/回调。
   返回 {ok:true, ...} 或 {ok:false, error}；绝不抛错。 */
function callTool(name,args,ctx){
  args=args||{}; ctx=ctx||{};
  var B=ctx.bridge||{};
  function ok(extra){var r={ok:true,tool:name};if(extra)for(var k in extra)r[k]=extra[k];return r}
  function fail(err){return {ok:false,tool:name,error:err}}
  try{
    switch(name){
      case 'speak':{
        if(!args.dialogue)return fail('缺少 dialogue');
        var sp=args.speaker||'';
        /* m1：'C'/'P' 在这里归一化成 cyj/player，别让两套代号在 history 里混着跑 */
        if(sp==='C')sp='cyj';if(sp==='P')sp='player';
        /* 角色锁：两版都锁（老师是锁了）=本局不存在，绝不能说话（只锁一版的照常能说）；
           先归一化再用 aiBaseId 去性转尾 x 判，性转代号也漏不过去 */
        var _spBase=aiResolveId(sp);
        if(aiIsGone(ctx.state,_spBase))return fail('这个角色本局已被锁定消失，不能说话：'+((typeof CHARACTERS!=='undefined'&&CHARACTERS[_spBase])?CHARACTERS[_spBase].name:sp));
        var _spHit=aiGoneNameHit(ctx.state,args.dialogue);
        if(_spHit)return fail('台词里提到了本局已锁定消失的角色（'+_spHit+'），整句不要写他'); /* 角色锁：完全不出现，名字都不能提 */
        if(SP_EAKER_OK(sp,ctx&&ctx.state))return ok({speaker:sp,dialogue:String(args.dialogue)});
        return fail('speaker 不合法：'+sp);
      }
      case 'narrate':{
        if(!args.text)return fail('缺少 text');
        var _naHit=aiGoneNameHit(ctx.state,args.text);
        if(_naHit)return fail('旁白里提到了本局已锁定消失的角色（'+_naHit+'），整句不要写他'); /* 角色锁：旁白也不能让他现身/被提名 */
        return ok({text:String(args.text)});
      }
      case 'switchScene':{
        var bg=args.background||'keep';
        if(bg==='keep')return ok({background:'keep'});
        if(AI_BG_NAMES.indexOf(bg)<0)return ok({background:'keep',warn:'背景不在目录里，已保持当前场景：'+bg});
        if(B.setBg)B.setBg(bg);
        if(ctx.state)ctx.state.bg=bg;
        return ok({background:bg});
      }
      case 'switchMusic':{
        var m=args.bgm||'keep';
        if(m==='keep')return ok({bgm:'keep'});
        if(AI_BGM_NAMES.indexOf(m)<0)return ok({bgm:'keep',warn:'音乐不在目录里，已保持：'+m});
        if(B.playBgm)B.playBgm(m);
        if(ctx.state)ctx.state.bgm=m;
        return ok({bgm:m});
      }
      case 'setWeather':{
        /* 天气时间：不写/空 = 保持当前值；不在白名单 = warn + 保持当前值（不崩溃，和 switchScene 同一条规矩）；
           和当前值完全一样 = 不重复调桥接、不重建粒子层（同一回合反复调也不会叠加）。 */
        var w=args.weather, t=args.time, _warn2='';
        var curW=(ctx.state&&ctx.state.weather)||'clear', curT=(ctx.state&&ctx.state.time)||'noon';
        if(w===undefined||w===null||w==='')w=curW;
        if(AI_WEATHER.indexOf(w)<0){_warn2='天气不在白名单里，已保持当前天气：'+w;w=curW}
        if(t===undefined||t===null||t===''||t==='keep')t=curT;
        if(AI_TIME.indexOf(t)<0){_warn2=(_warn2?_warn2+'；':'')+'时间不在白名单里，已保持当前时间：'+t;t=curT}
        if(w===curW&&t===curT){var _r0={weather:w,time:t,unchanged:true};if(_warn2)_r0.warn=_warn2;return ok(_r0)}
        if(ctx.state){ctx.state.weather=w;ctx.state.time=t}
        if(B.setWeather)B.setWeather(w,t);
        var _r={weather:w,time:t};if(_warn2)_r.warn=_warn2;return ok(_r);
      }
      case 'switchSprite':{
        var id=args.id||'', ex=args.expression||'nrm', pos=args.position||'';
        var _ghost=(args.ghost===true||args.ghost==='true'); /* 虚影：被提到的人露脸用（半透明、去色），本人不在场；不带 ghost 再调一次就转回正常 */
        if(!id)return fail('缺少 id');
        if(id==='C')id='cyj';
        if(typeof CHARACTERS!=='undefined'&&!CHARACTERS[id]){var _rid=aiResolveId(id);if(CHARACTERS[_rid]&&_rid!==aiBaseId(id))id=_rid} /* AI 把中文全名当 id 传时归一成代号，后面的消失拦截才判得到（性转代号走下面 swapped 分支，不在这里动） */
        var _girl=false,_genderChanged=false,_outfit=null,_warn='';
        var _isVillainId=(id==='msh'||id==='zyj'||id==='lg')&&(ctx.state&&ctx.state.villain); /* 反派线：三人按 AI_SPRITES 的文件上台（8 个表情全有） */
        if(id==='msh'&&!(ctx.state&&ctx.state.villain))return fail('该角色本局不存在'); /* 🐴只在反派线出现，普通线里不存在 */
        if(ctx.state&&ctx.state.villain&&args.swapped!==undefined&&args.swapped!==null)return fail('反派线里药水失效了，不能变性'); /* 反派线：任何人的 swapped 都拦住（主角、常一江、同学全都不能变） */
        if(aiBaseId(id)!==id){ /* AI 传了性转代号（如 zmyx）：按基础代号处理，swapped 视为 true */
          _warn='性转代号 '+id+' 已按 '+aiBaseId(id)+' 处理（swapped=true）';id=aiBaseId(id);args.swapped=true;
        }
        if(ctx.state&&ctx.state.roleplay&&id===ctx.state.roleplay)id='player'; /* 扮演模式：本人上台走 player 槽位（立绘就是本人），不能作为 NPC 上台 */
        if(id==='player'&&!(typeof aiPlayerSprOn==='function'&&aiPlayerSprOn()))return fail('主角立绘已关闭（设置 › 画面 › 主角立绘）：不要对 player 调 switchSprite'); /* 开关关着时直接忽略不执行 */
        if(aiIsGone(ctx.state,id))return fail('这个角色本局已被锁定消失，不能上场：'+((typeof CHARACTERS!=='undefined'&&CHARACTERS[id])?CHARACTERS[id].name:id)); /* 角色锁：两版都锁=本局不存在 */
        if(id==='cyj'){
          var curO=aiSlotOutfit(ctx.state,'cyj')||'sch', V0=B.getV?B.getV():null;
          _girl=(ctx.state&&ctx.state.sex==='g')||(V0&&V0.sex==='g');
          if(args.swapped!==undefined&&args.swapped!==null){
            var _toGirl=(args.swapped===true||args.swapped==='true');
            if(_girl!==_toGirl){
              /* 角色锁：只在真的要变性时才拦（目标性别和现在一样时不拦） */
              if(aiLockBlocksSwap(ctx.state,'cyj',_toGirl))return fail(_toGirl?'常一江已锁定性转版，不可变性':'常一江已锁定原版，开局就是性转版，不可变回');
              /* 主角在剧情里喝药水变性：走和药水面板同一套（引擎 swapGender + genderLog + 闪光特效），
                 只是 via 记成“剧情药水”，和玩家点的“药水”区分开。重复传同一个值不记、不闪。 */
              if(B.swapGender){var _sex=B.swapGender();if(ctx.state)ctx.state.sex=_sex;_girl=(_sex==='g')}
              else if(ctx.state){ctx.state.sex=_toGirl?'g':'b';_girl=_toGirl}
              if(B.fx)B.fx('flash');if(B.sfx)B.sfx('magic');
              if(ctx.state){
                if(!Array.isArray(ctx.state.genderLog))ctx.state.genderLog=[];
                ctx.state.genderLog.push({id:'cyj',from:_toGirl?'男':'女',to:_toGirl?'女':'男',turn:ctx.turnNo||((ctx.state.turn||0)+1),via:'剧情药水'});
              }
              _genderChanged=true;
            }
          }
          _outfit=args.outfit||((V0&&V0.cd)?V0.cd:curO);
          if(_outfit==='cas2'){_warn='outfit cas2 已改名为 rst 运动服，已按 rst 处理';_outfit='rst'} /* 老存档/AI 旧叫法兼容 */
          if(['sch','cas','rst','jul','mad'].indexOf(_outfit)<0){_warn='outfit 不合法，已保持当前服装：'+_outfit;_outfit=(V0&&V0.cd)?V0.cd:curO}
          if(_girl&&(_outfit==='jul'||_outfit==='mad')){_warn='女生版常一江没有 '+_outfit+' 立绘，已改用校服';_outfit='sch'}
          if(EXPRESSIONS.indexOf(ex)<0)ex='nrm';
          var okEx=(AI_CY_OUTFIT_EXPR[_outfit]||EXPRESSIONS);
          if(okEx.indexOf(ex)<0)ex='nrm';
          /* jul / mad 由引擎的 V.cd 控制（男生才有）；sch / cas / rst 由槽位里的 o 控制，换回校服要清掉 V.cd */
          if(V0)V0.cd=(_outfit==='jul'||_outfit==='mad')?_outfit:'';
        }else{
          if(!_isVillainId&&(!CHARACTERS[id]||!CHARACTERS[id].sprite))return fail('没有这个角色的立绘：'+id);
          var swp=args.swapped;
          if(swp!==undefined&&swp!==null){
            swp=(swp===true||swp==='true');
            var V1=B.getV?B.getV():null;
            if(AI_SWAPPABLE.indexOf(id)>=0){
              /* 性转是性别变化：记进 genderLog（本来性别/现在性别/回合/方式），
                 下回合 buildAiContext 的【性别状态】会告诉 AI。只在真的变了时记，
                 AI 每回合重复传 swapped:true 不会重复记。 */
              var _oldSw=!!(ctx.state&&ctx.state.swp&&ctx.state.swp[id]);
              if(id==='player'&&ctx.state&&ctx.state.roleplay){ /* 扮演模式：主角就是所扮角色，锁看那个人的：锁原版不可变回、锁性转版不可变性；目标版本按那个人算 */
                var _rcg2=CHARACTERS[ctx.state.roleplay].gender;
                var _charSw=(swp===true)?(_rcg2!=='女'):(_rcg2==='女'); /* player 的 swapped=true 是女版；换算成那个人“是不是性转版” */
                var _oldCharSw=!!(ctx.state.swp&&ctx.state.swp[ctx.state.roleplay]);
                if(_oldCharSw!==_charSw&&aiLockBlocksSwap(ctx.state,ctx.state.roleplay,_charSw))return fail(_charSw?('主角（'+CHARACTERS[ctx.state.roleplay].name+'）已锁性转版，不可变性'):('主角（'+CHARACTERS[ctx.state.roleplay].name+'）已锁原版，本局演的就是性转版，不可变回'));
              }
              /* 角色锁：只在真的要变性时才拦（重复传同一个值不拦） */
              if(_oldSw!==swp&&aiLockBlocksSwap(ctx.state,id,swp))return fail(swp?'这个角色已锁定性转版，不可变性：'+CHARACTERS[id].name:'这个角色已锁定原版，开局就是性转版，不可变回：'+CHARACTERS[id].name);
              if(_oldSw!==swp){
                _genderChanged=true;
                /* from/to 按改前改后的实际性别算（genderNow），不要拿本来性别翻——主角开局选女时
                   swp.player=true 是“本来就是女版”，翻完会把 from/to 写反。 */
                var _gNow=function(st){if(typeof AI_ENGINE!=='undefined'&&AI_ENGINE.genderNow)return AI_ENGINE.genderNow(st,id);return id==='player'?((st&&st.pg==='f')?'女':'男'):((typeof CHARACTERS!=='undefined'&&CHARACTERS[id])?CHARACTERS[id].gender:'男')};
                var _from=_gNow(ctx.state);
                if(V1){V1.swp=V1.swp||{};V1.swp[id]=swp}
                if(ctx.state){ctx.state.swp=ctx.state.swp||{};ctx.state.swp[id]=swp}
                var _to=_gNow(ctx.state);
                if(ctx.state){
                  if(!Array.isArray(ctx.state.genderLog))ctx.state.genderLog=[];
                  ctx.state.genderLog.push({id:id,from:_from,to:_to,turn:ctx.turnNo||((ctx.state.turn||0)+1),via:'剧情药水'}); /* switchSprite 是剧情里喝药水，和常一江分支同一套说法 */
                }
              }else{
                if(V1){V1.swp=V1.swp||{};V1.swp[id]=swp}
                if(ctx.state){ctx.state.swp=ctx.state.swp||{};ctx.state.swp[id]=swp}
              }
            }
          }
          /* 王艺潇的口罩：sch 戴口罩（默认）、opn 摘口罩；只她能传 outfit，别人传了也忽略 */
          if(id==='wyx'){
            var _curO=aiSlotOutfit(ctx.state,'wyx')||'sch';
            _outfit=args.outfit||_curO;
            if(['sch','opn'].indexOf(_outfit)<0){_warn='outfit 不合法，已保持当前造型：'+_outfit;_outfit=_curO}
          }
          if(id==='player'&&ctx.state&&ctx.state.roleplay){ /* 扮演模式：swp[所扮角色] 跟着主角当前性别走 */
            var _effP=(ctx.state.swp&&ctx.state.swp.player===true)?'女':(ctx.state.swp&&ctx.state.swp.player===false?'男':(ctx.state.pg==='f'?'女':'男'));
            var _mir=_effP!==CHARACTERS[ctx.state.roleplay].gender;
            ctx.state.swp=ctx.state.swp||{};ctx.state.swp[ctx.state.roleplay]=_mir;
            var _vM=B.getV?B.getV():null;if(_vM){_vM.swp=_vM.swp||{};_vM.swp[ctx.state.roleplay]=_mir}
          }
          var isSw=!!(ctx.state&&ctx.state.swp&&ctx.state.swp[id]);
          /* 张宁远的两套衣服：sch 校服（默认）、cas 便服；男版女版都能传 outfit */
          if(id==='zny'){
            var _curOz=aiSlotOutfit(ctx.state,'zny')||'sch';
            _outfit=args.outfit||_curOz;
            if(['sch','cas'].indexOf(_outfit)<0){_warn='outfit 不合法，已保持当前服装：'+_outfit;_outfit=_curOz}
          }
          /* 李佳瑜的两套衣服：sch 校服（默认）、cas 便服；只有女版有便服，性转男版强制 sch（没有 spr_ljyx_cas_*） */
          if(id==='ljy'){
            var _curOl=aiSlotOutfit(ctx.state,'ljy')||'sch';
            _outfit=args.outfit||_curOl;
            if(['sch','cas'].indexOf(_outfit)<0){_warn='outfit 不合法，已保持当前服装：'+_outfit;_outfit=_curOl}
            if(isSw)_outfit='sch';
          }
          var allowed;
          if(_isVillainId){allowed=EXPRESSIONS.slice()} /* 反派三人 8 个表情全有，没有性转版 */
          else if(isSw){
            /* 性转版实际有的表情从素材目录的 spr_<id>x_sch_* 文件名现场归纳（十八位都是 8 个） */
            allowed=[];
            if(typeof AI_SPRITES!=='undefined'&&AI_SPRITES[id]&&AI_SPRITES[id].files){
              AI_SPRITES[id].files.forEach(function(f){if(f.indexOf('spr_'+(id==='gzx'?'gzxg':id+'x')+'_')===0)allowed.push(f.split('_').pop())});
            }
            if(!allowed.length)allowed=['nrm'];
          }else{
            allowed=(NPC_EXPR[id]||['nrm']).slice();
            if(id==='zny'&&(_outfit==='sch'||_outfit==='cas'))allowed=allowed.concat(['cnf','thk','daz','cur']); /* 张宁远男版校服+便服中性四表情 */
            if(id==='ljy')allowed=allowed.concat(['cnf','thk','daz','cur']); /* 李佳瑜女版校服+便服中性四表情（男版走性转版 files 自动归纳） */
            if(id==='ctr')allowed=allowed.concat(['cnf','thk','daz','cur']); /* 陈天睿男版校服中性四表情（只有校服一套；女版走性转版 files 自动归纳） */
          }
          if(allowed.indexOf(ex)<0)ex='nrm';
          if(EXPRESSIONS.indexOf(ex)<0&&allowed.indexOf(ex)<0)ex='nrm';
          if(id==='player'&&!(ctx.state&&ctx.state.roleplay))_outfit='cas'; /* 原创主角只有便服 cas 一种服装；扮演模式下所扮角色穿自己的衣服，不强塞 */
        }
        /* ---- 双槽位：所有角色一视同仁，position 直接定边 ----
           已在场：不写 position 留原位，写了就换到那一边（那一边有人就请他下场，不挤到对面）。
           新上场：不写 position 时左空站左、右空站右；两边都满就顶掉先上的那一个（slots[0]，先上先下），
           新角色站被顶掉那一边。被顶掉的角色记在 replaced 里，调用方写进剧情记录。 */
        var slots=aiSlots(ctx.state), side=null, replaced=null;
        if(pos==='left')side='l';else if(pos==='right')side='r';
        var exSlot=aiSlotOf(ctx.state,id);
        if(exSlot&&!side)side=exSlot.side;
        if(!side){
          var hasL=false,hasR=false;
          slots.forEach(function(s){if(s.side==='l')hasL=true;if(s.side==='r')hasR=true});
          side=!hasL?'l':(!hasR?'r':null);
        }
        if(!side){
          var first=slots[0];
          side=first.side;replaced=first.id;slots.splice(0,1);
        }else{
          for(var j=slots.length-1;j>=0;j--)if(slots[j].side===side&&slots[j].id!==id){replaced=slots[j].id;slots.splice(j,1)}
        }
        if(exSlot){exSlot.e=ex;exSlot.side=side;if(id==='cyj'||id==='player'||id==='wyx'||id==='zny'||id==='ljy')exSlot.o=_outfit;if(_ghost)exSlot.g=1;else delete exSlot.g}
        else{var _en={id:id,e:ex,side:side};if(id==='cyj'||id==='player'||id==='wyx'||id==='zny'||id==='ljy')_en.o=_outfit;if(_ghost)_en.g=1;slots.push(_en)}
        /* 兜底去重：同一个角色（按基础代号）只留刚更新的这一条，旧的删掉，台上永远不会出现两个人 */
        var _curSlot=exSlot||slots[slots.length-1];
        for(var _di=slots.length-1;_di>=0;_di--)if(slots[_di]!==_curSlot&&aiBaseId(slots[_di].id)===aiBaseId(id))slots.splice(_di,1);
        if(B.setSprite)B.setSprite(id,ex,side,_outfit||undefined,_ghost||undefined);
        var rr={id:id,expression:ex,position:side==='r'?'right':'left',swapped:id==='cyj'?_girl:isSw};
        if(_ghost)rr.ghost=true;
        if(id==='cyj'||id==='player'||id==='wyx'||id==='zny'||id==='ljy'){rr.outfit=_outfit;if(_genderChanged)rr.genderChanged=true}
        if(replaced)rr.replaced=replaced;
        if(_warn)rr.warn=_warn;
        return ok(rr);
      }
      case 'hideSprite':{
        var hid=args.id||'';
        if(!hid)return fail('缺少 id');
        if(hid==='C')hid='cyj';
        if(aiBaseId(hid)!==hid)hid=aiBaseId(hid); /* 性转代号按基础代号找人 */
        if(ctx.state&&ctx.state.roleplay&&hid===ctx.state.roleplay)hid='player'; /* 扮演模式：本人就是 player 槽位 */
        /* m14：按 id 核对在场的是谁——不在场的角色不能把在场的人撤下来（按基础代号比） */
        var _slots=aiSlots(ctx.state), _found=null;
        for(var _k=0;_k<_slots.length;_k++)if(aiBaseId(_slots[_k].id)===aiBaseId(hid)){_found=_slots[_k];_slots.splice(_k,1);break}
        if(!_found)return ok({id:hid,warn:'该角色不在场，没什么可撤的：'+hid});
        if(B.hideSprite)B.hideSprite(_found.side);
        return ok({id:hid});
      }
      case 'addAffection':{
        var aid=aiResolveId(args.id||''), d=Math.round(+args.delta||0);
        if(aid==='C')aid='cyj';
        /* m15：玩家没有好感度，'player'/'P' 不进好感表（之前会记成字面量 {P}） */
        if(aid==='player'||aid==='P')return fail('玩家没有好感度');
        if(ctx.state&&ctx.state.roleplay&&aiBaseId(aid)===ctx.state.roleplay)return fail('那就是玩家扮演的角色本人，不能给自己加好感'); /* 扮演模式 */
        if(!aid)return fail('缺少 id');
        if(aiIsGone(ctx.state,aid))return fail('这个角色本局已被锁定消失：'+(CHARACTERS[aid]?CHARACTERS[aid].name:aid)); /* 角色锁：消失的角色不加好感 */
        if(!CHARACTERS[aid]&&aid!=='cyj')return fail('没有这个角色：'+aid);
        if(AI_ROMANCE.indexOf(aid)<0)return fail('这个角色没有好感度（不是攻略对象）：'+aid);
        if(d>5)d=5;if(d<-5)d=-5;
        if(ctx.state){
          ctx.state.aff=ctx.state.aff||{};
          var _cap=aiAffCapOf(ctx.state,aid); /* 好感上限：默认 72，setAffectionCap 改过就按新上限截断 */
          var _vil=!!ctx.state.villain; /* 反派线：好感只减不增，下限 -80（正常线 -16） */
          var _d=(_vil&&d>0)?0:d; /* 反派线正 delta 按 0 算，不加 */
          var cur=ctx.state.aff[aid]||0, nv=Math.max(_vil?-80:-16,Math.min(_cap,cur+_d));
          ctx.state.aff[aid]=nv;
          if(aid==='cyj'&&B.setAff)B.setAff(nv);
          if(ctx.onAffection)ctx.onAffection(aid,_d,nv);
          var _r={id:aid,delta:_d,now:nv,cap:_cap};
          if(_vil&&d>0)_r.warn='反派线里好感只减不增';
          return ok(_r);
        }
        return ok({id:aid,delta:d});
      }
      case 'sendPhoneMessage':{
        /* 短信：from 必须是已出场的角色（说过话或上过场），text 50 字内（超了截断 + warn），每回合最多 1 条。
           每回合的计数记在 ctx 上（ctx 每回合新建，下一回合自动归零）。 */
        var from=args.from||'';
        if(from==='C')from='cyj';
        from=aiResolveId(from); /* 中文名/性转代号归一，消失拦截和出场判断都按本人算 */
        if(!from)return fail('缺少 from');
        if(aiIsGone(ctx.state,from))return fail('这个角色本局已被锁定消失，不能发短信：'+(CHARACTERS[from]?CHARACTERS[from].name:from)); /* 角色锁：消失的角色不发短信 */
        var _phHit=aiGoneNameHit(ctx.state,args.text);
        if(_phHit)return fail('短信里提到了本局已锁定消失的角色（'+_phHit+'），不要写他');
        if(from==='player'||from==='P')return fail('玩家不能给自己发短信');
        if(ctx.state&&ctx.state.roleplay&&aiBaseId(from)===ctx.state.roleplay)return fail('那是玩家扮演的角色本人，不能给自己发短信'); /* 扮演模式 */
        if(from==='dean')return fail('李主任不给学生发短信');
        if(from==='msh'&&!(ctx.state&&ctx.state.villain))return fail('该角色本局不存在'); /* 🐴只在反派线出现，普通线里不能发短信 */
        if(!CHARACTERS[from]||!CHARACTERS[from].sprite)return fail('发信人必须是能发短信的角色：'+from);
        var _met=ctx.state&&ctx.state.met&&ctx.state.met[from];
        var _onStage=!!aiSlotOf(ctx.state,from);
        if(!_met&&!_onStage)return fail('发信人还没出场（没说过话也没上过场）：'+from);
        var _text=String(args.text||'').trim();
        if(!_text)return fail('缺少 text');
        var _warn='';
        if(_text.length>50){_text=_text.slice(0,50);_warn='短信超过 50 字，已截断'}
        if(ctx._phoneCount>=1)return fail('每回合最多发 1 条短信');
        ctx._phoneCount=(ctx._phoneCount||0)+1;
        var _turnNo=ctx.turnNo||((ctx.state&&ctx.state.turn||0)+1);
        var msg={from:from,text:_text,turn:_turnNo,time:Date.now()};
        if(ctx.state){ctx.state.phoneMsgs=ctx.state.phoneMsgs||[];ctx.state.phoneMsgs.push(msg);if(ctx.state.phoneMsgs.length>50)ctx.state.phoneMsgs.shift()}
        if(ctx.onPhoneMessage)ctx.onPhoneMessage(msg);
        var _r={from:from,text:_text,turn:_turnNo};if(_warn)_r.warn=_warn;return ok(_r);
      }
      case 'setRelationship':{
        var rid=aiResolveId(args.id||''), stage=args.stage||'';
        if(rid==='C')rid='cyj';
        if(!rid)return fail('缺少 id');
        if(aiIsGone(ctx.state,rid))return fail('这个角色本局已被锁定消失：'+(CHARACTERS[rid]?CHARACTERS[rid].name:rid)); /* 角色锁：消失的角色不改关系 */
        if(ctx.state&&ctx.state.roleplay&&aiBaseId(rid)===ctx.state.roleplay)return fail('那就是玩家扮演的角色本人，不能和自己定关系'); /* 扮演模式 */
        if(AI_ROMANCE.indexOf(rid)<0)return fail('这个角色没有关系阶段（不是攻略对象）：'+rid);
        if(AI_REL_STAGES.indexOf(stage)<0)return fail('stage 只能是 同学/朋友/暧昧/恋人：'+stage);
        var curRel=aiRelOf(ctx.state,rid), curIdx=AI_REL_STAGES.indexOf(curRel), newIdx=AI_REL_STAGES.indexOf(stage);
        if(newIdx!==curIdx+1)return fail('关系只能一次升一档（现在是'+curRel+'，只能升到'+AI_REL_STAGES[curIdx+1]+'）：'+stage);
        if(ctx.state){ctx.state.rel=ctx.state.rel||{};ctx.state.rel[rid]=stage}
        return ok({id:rid,stage:stage,from:curRel});
      }
      case 'setAffectionCap':{
        var cid=aiResolveId(args.id||''), cap=args.cap;
        if(cid==='C')cid='cyj';
        if(!cid)return fail('缺少 id');
        if(aiIsGone(ctx.state,cid))return fail('这个角色本局已被锁定消失：'+(CHARACTERS[cid]?CHARACTERS[cid].name:cid)); /* 角色锁：消失的角色不调好感上限 */
        if(ctx.state&&ctx.state.roleplay&&aiBaseId(cid)===ctx.state.roleplay)return fail('那就是玩家扮演的角色本人，没有自己的好感上限'); /* 扮演模式 */
        if(AI_ROMANCE.indexOf(cid)<0)return fail('这个角色没有好感上限（不是攻略对象）：'+cid);
        if(typeof cap!=='number'||isNaN(cap)||Math.round(cap)!==cap||cap<40||cap>100)return fail('cap 只能是 40~100 的整数');
        if(ctx.state){
          ctx.state.affCapCount=ctx.state.affCapCount||{};
          var _times=ctx.state.affCapCount[cid]||0;
          if(_times>=2)return fail('每人每局最多调 2 次好感上限');
          ctx.state.affCap=ctx.state.affCap||{};
          ctx.state.affCap[cid]=cap;ctx.state.affCapCount[cid]=_times+1;
          ctx.state.aff=ctx.state.aff||{};
          var _cur=ctx.state.aff[cid]||0, _clamped=false;
          if(_cur>cap){ctx.state.aff[cid]=cap;_clamped=true;if(cid==='cyj'&&B.setAff)B.setAff(cap)}
          return ok({id:cid,cap:cap,now:ctx.state.aff[cid]||0,times:_times+1,clamped:_clamped});
        }
        return ok({id:cid,cap:cap,times:1});
      }
      case 'showChapter':{
        var _title=String(args.title||'').trim();
        if(!_title)return fail('缺少 title');
        var _chHit=aiGoneNameHit(ctx.state,_title);
        if(_chHit)return fail('章节名里提到了本局已锁定消失的角色（'+_chHit+'），换个标题');
        var _warn3='';
        if(_title.length>20){_title=_title.slice(0,20);_warn3='章节名超过 20 字，已截断'}
        var _chNo=1;
        if(ctx.state){ctx.state.chapters=ctx.state.chapters||[];ctx.state.chapters.push({title:_title,turn:ctx.turnNo||((ctx.state.turn||0)+1),time:Date.now()});_chNo=ctx.state.chapters.length}
        if(ctx.onChapter)ctx.onChapter(_title,_chNo);
        var _r3={title:_title,chapter:_chNo};if(_warn3)_r3.warn=_warn3;return ok(_r3);
      }
      case 'unlockAchievement':{
        /* AI 解锁成就（带频率限制）：id 只能是已有 8 个之一；每回合最多 1 个（ctx._achThisTurn）；
           两次 AI 解锁至少隔 5 回合（state.aiAchLastTurn 记上次 AI 解锁的回合号）；
           已经解锁过的重复调直接忽略（already，不占次数、不刷新冷却）；
           程序自动解锁走 aiAchUnlock，不走这里，不受限制。 */
        var _aid=args.id||'';
        if(aiAchIds().indexOf(_aid)<0)return fail('成就 id 不存在（只能是已有 8 个 AI 成就之一）：'+_aid);
        if(ctx._achThisTurn)return fail('每回合最多解锁 1 个成就');
        var _now=ctx.turnNo||((ctx.state&&ctx.state.turn||0)+1);
        var _last=(ctx.state&&ctx.state.aiAchLastTurn)||0;
        if(_last&&_now-_last<5)return fail('AI 解锁成就冷却中，还差 '+(5-(_now-_last))+' 回合');
        if(typeof ctx.unlockAchievement!=='function')return fail('成就系统未接线');
        var _ur=ctx.unlockAchievement(_aid);
        if(!_ur||!_ur.ok)return fail((_ur&&_ur.error)||'解锁成就失败');
        if(_ur.already)return ok({id:_aid,already:true});
        ctx._achThisTurn=true;
        if(ctx.state)ctx.state.aiAchLastTurn=_now;
        return ok({id:_aid,name:aiAchName(_aid)});
      }
      case 'playSound':{
        /* 音效：name 必须是白名单里的 19 个；每回合最多 2 次（ctx 每回合新建，下一回合自动归零）。
           音效是 engine.js 的 sfx() 合成的，跟随主音量/静音设置，静音时自动不响。 */
        var _sn=args.name||'';
        if(AI_SFX.indexOf(_sn)<0)return fail('音效名不在白名单里（只能是 tick/click/pop/pick/heart/down/zap/thump/flash/magic/friend/hit/miss/ach/end/sad/bell/whoosh/rain）：'+_sn);
        if((ctx._soundCount||0)>=2)return fail('每回合最多放 2 个音效');
        ctx._soundCount=(ctx._soundCount||0)+1;
        if(B.sfx)B.sfx(_sn);
        return ok({name:_sn});
      }
      case 'playEffect':{
        /* 画面特效：name 必须是白名单里的 14 个；每回合最多 2 次（ctx 每回合新建，下一回合自动归零）。
           bw/bars/blood/flicker/glitch 是持久状态（fx 里记进 cur.*），打开后要记得调 *off 关掉。 */
        var _fx=args.name||'';
        if(AI_FX.indexOf(_fx)<0)return fail('特效名不在白名单里（只能是 shake/flash/bw/bwoff/bars/barsoff/fadeblack/pulse/blood/bloodoff/flicker/flickeroff/glitch/glitchoff）：'+_fx);
        if((ctx._effectCount||0)>=2)return fail('每回合最多放 2 个画面特效');
        ctx._effectCount=(ctx._effectCount||0)+1;
        if(B.fx)B.fx(_fx);
        if(ctx.state){if(_fx==='bw')ctx.state.fxbw=true;else if(_fx==='bwoff')ctx.state.fxbw=false;else if(_fx==='bars')ctx.state.fxbars=true;else if(_fx==='barsoff')ctx.state.fxbars=false;else if(_fx==='blood')ctx.state.fxblood=true;else if(_fx==='bloodoff')ctx.state.fxblood=false;else if(_fx==='flicker')ctx.state.fxflicker=true;else if(_fx==='flickeroff')ctx.state.fxflicker=false;else if(_fx==='glitch')ctx.state.fxglitch=true;else if(_fx==='glitchoff')ctx.state.fxglitch=false} /* 黑白/黑边/血红/闪烁/故障是持久状态，记进存档，每回合上下文告诉 AI 开没开 */
        return ok({name:_fx});
      }
      case 'setPromise':{
        /* 立约定：who 必须是已出场角色的代号（同桌常一江开局就算在场）；what 50 字内（超了截断 + warn）；
           when 是时间描述文字，20 字内；同一人+同一内容重复立约拒绝；未完成的约定最多 5 条。 */
        var _pw=String(args.who||'');
        if(_pw==='C')_pw='cyj';
        _pw=aiResolveId(_pw);
        if(!_pw||_pw==='player'||_pw==='P'||!CHARACTERS[_pw])return fail('who 必须是已出场角色的代号：'+_pw);
        if(aiIsGone(ctx.state,_pw))return fail('这个角色本局已被锁定消失，不能立约：'+CHARACTERS[_pw].name); /* 角色锁：消失的人不立约（以前只查出场没查锁，met 被误记时能漏进来） */
        var _prHit=aiGoneNameHit(ctx.state,String(args.what||'')+' '+String(args.when||''));
        if(_prHit)return fail('约定内容里提到了本局已锁定消失的角色（'+_prHit+'），不要写他');
        if(ctx.state&&ctx.state.roleplay&&_pw===ctx.state.roleplay)return fail('不能和自己立约（那就是玩家扮演的角色本人）'); /* 扮演模式 */
        var _met=ctx.state&&ctx.state.met&&ctx.state.met[_pw];
        var _onStage=!!aiSlotOf(ctx.state,_pw);
        if(_pw!=='cyj'&&!_met&&!_onStage)return fail('立约对象还没出场（没说过话也没上过场）：'+_pw);
        var _what=String(args.what||'').trim();
        if(!_what)return fail('缺少 what（约定内容）');
        var _warnP='';
        if(_what.length>50){_what=_what.slice(0,50);_warnP='约定内容超过 50 字，已截断'}
        var _when=String(args.when||'').trim();
        if(!_when)return fail('缺少 when（约定的时间，如“周六下午”）');
        if(_when.length>20){_when=_when.slice(0,20);_warnP=_warnP?_warnP+'；时间超过 20 字，已截断':'时间超过 20 字，已截断'}
        var _due=null; /* 约定日（YYYY-MM-DD）：立约时按当前游戏日期算出来填；到那天上下文会醒目提醒赴约 */
        if(args.date!==undefined&&args.date!==null&&String(args.date).trim()){
          var _ds=String(args.date).trim(),_dm=_ds.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
          if(!_dm)return fail('date 必须是 YYYY-MM-DD 格式，如“2026-09-05”：'+_ds);
          var _dy=+_dm[1],_dmo=+_dm[2],_dd=+_dm[3];
          if(_dmo<1||_dmo>12||_dd<1||_dd>31)return fail('date 不是合法日期：'+_ds);
          _due=_dy+'-'+(_dmo<10?'0':'')+_dmo+'-'+(_dd<10?'0':'')+_dd;
        }
        if(ctx.state){ctx.state.promises=ctx.state.promises||[]}
        var _prs=ctx.state?ctx.state.promises:[];
        var _open=_prs.filter(function(p){return p&&p.done===false});
        if(_open.some(function(p){return p.who===_pw&&p.what===_what}))return fail('已经和'+(CHARACTERS[_pw]?CHARACTERS[_pw].name:_pw)+'约过这件事了，别重复立约');
        if(_open.length>=5)return fail('未完成的约定已经有 5 条了，先完成或取消一条再立新的');
        var _turnNo=ctx.turnNo||((ctx.state&&ctx.state.turn||0)+1);
        /* id 用短序号 pr1、pr2……：上下文【约定】里会把 id 标出来给 AI 照抄，短 id 不容易抄错；
           以前是 pr_时间戳_随机数的长 id，上下文又没标出来，AI 只能瞎猜（猜成 pr1）必然报错 */
        var _seq=(ctx.state&&ctx.state.prSeq)||0,_nid='';
        do{_seq++;_nid='pr'+_seq}while(_prs.some(function(p){return p&&p.id===_nid}));
        if(ctx.state)ctx.state.prSeq=_seq;
        var _pr={id:_nid,who:_pw,what:_what,when:_when,due:_due,turn:_turnNo,done:false};
        if(ctx.state)ctx.state.promises.push(_pr);
        var _rp={id:_pr.id,who:_pw,what:_what,when:_when,due:_due,turn:_turnNo};if(_warnP)_rp.warn=_warnP;return ok(_rp);
      }
      case 'cancelPromise':{
        /* 取消/完成一条约定：done:true 表示完成了，done:false（或不写）表示取消了。
           不存在的 id 报错；已经完成/取消过的再调也报错。 */
        var _pid=String(args.id||'');
        if(!_pid)return fail('缺少 id（约定 id）');
        var _list=(ctx.state&&ctx.state.promises)||[];
        var _found=null;_list.forEach(function(p){if(p&&p.id===_pid)_found=p});
        if(!_found){
          /* 容错：id 写得差不多（多个下划线、漏个字符的格式差）且归一化后唯一对得上未完成约定，就认它，别让 AI 卡在销约上反复报错 */
          var _norm=function(x){return String(x||'').toLowerCase().replace(/[^a-z0-9]/g,'')};
          var _cands=_list.filter(function(p){return p&&p.done===false&&_norm(p.id)===_norm(_pid)});
          if(_cands.length===1)_found=_cands[0];
        }
        if(!_found){
          var _openIds=_list.filter(function(p){return p&&p.done===false}).map(function(p){return p.id+'（和'+(CHARACTERS[p.who]?CHARACTERS[p.who].name:p.who)+'约好：'+p.what+'）'});
          return fail('没有这条约定：'+_pid+(_openIds.length?'。当前未完成的约定 id 是：'+_openIds.join('、')+'——cancelPromise 的 id 填这里面的，原样照抄，别自己编':'。当前没有未完成的约定，不用销约'));
        }
        if(_found.done!==false)return fail('这条约定已经'+(_found.done===true?'完成':'取消')+'了，不能再改');
        var _isDone=args.done===true||args.done==='true';
        _found.done=_isDone?true:'cancelled';
        _found.doneTurn=ctx.turnNo||((ctx.state&&ctx.state.turn||0)+1);
        return ok({id:_found.id,who:_found.who,what:_found.what,when:_found.when,due:_found.due||null,done:_found.done});
      }
      case 'giveItem':{
        var gname=String(args.name||'').trim();
        if(!gname)return fail('缺少 name');
        var _giHit=aiGoneNameHit(ctx.state,gname+' '+String(args.desc||'')+' '+String(args.imagePrompt||''));
        if(_giHit)return fail('道具里提到了本局已锁定消失的角色（'+_giHit+'），不要写他');
        var gto=args.to||'player';
        if(gto==='C')gto='cyj';if(gto==='P')gto='player';gto=aiResolveId(gto);
        if(ctx.state&&ctx.state.roleplay&&gto===ctx.state.roleplay)gto='player'; /* 扮演模式：给本人就是给玩家 */
        if(args.to&&aiIsGone(ctx.state,gto))return fail('这个角色本局已被锁定消失，不能收道具：'+(CHARACTERS[gto]?CHARACTERS[gto].name:gto)); /* 角色锁：只有明确指定了某个消失的角色才拦，不指定 to 时不拦 */
        var it={id:'it_'+Date.now()+'_'+Math.floor(Math.random()*1000),name:gname,desc:String(args.desc||'').slice(0,80),to:gto,givenAt:ctx.turnNo||((ctx.state.turn||0)+1)}; /* turnNo 是正在打的回合号（播台词时 state.turn 已+1，不能再+1） */
        if(ctx.state){ctx.state.items=ctx.state.items||[];ctx.state.items.push(it)}
        if(ctx.onItem)ctx.onItem(it);
        if(args.imagePrompt&&ctx.requestItemImage)ctx.requestItemImage(it,String(args.imagePrompt));
        return ok({item:it});
      }
      case 'giveUsableItem':{
        var uname=String(args.name||'').trim();
        if(!uname)return fail('缺少 name');
        var _guHit=aiGoneNameHit(ctx.state,uname+' '+String(args.desc||'')+' '+String(args.imagePrompt||'')+' '+String((args.use&&args.use.text)||''));
        if(_guHit)return fail('道具里提到了本局已锁定消失的角色（'+_guHit+'），不要写他');
        if(args.use&&args.use.id&&aiIsGone(ctx.state,aiResolveId(args.use.id==='C'?'cyj':args.use.id)))return fail('道具效果指向本局已锁定消失的角色');
        var uerr=aiValidateItemUse(args.use);
        if(uerr)return fail(uerr); /* use 不合法就报错，不给道具 */
        var uto=args.to||'player';
        if(uto==='C')uto='cyj';if(uto==='P')uto='player';uto=aiResolveId(uto);
        if(ctx.state&&ctx.state.roleplay&&uto===ctx.state.roleplay)uto='player'; /* 扮演模式：给本人就是给玩家 */
        if(args.to&&aiIsGone(ctx.state,uto))return fail('这个角色本局已被锁定消失，不能收道具：'+(CHARACTERS[uto]?CHARACTERS[uto].name:uto)); /* 角色锁：和 giveItem 同一条规矩，明确指定了消失的角色才拦 */
        var uuse=args.use, cleanUse={type:uuse.type};
        if(ctx.state&&ctx.state.roleplay&&uuse.id&&aiBaseId(uuse.id==='C'?'cyj':uuse.id)===ctx.state.roleplay){ /* 扮演模式：效果对着本人就是对着主角 */
          if(uuse.type==='affection')return fail('扮演模式：不能给主角本人（扮演的角色）加好感');
          if(uuse.type==='swap')uuse.id='player'; /* 变性道具对本人用 = 对主角用，走主角的锁与状态 */
        }
        if(uuse.type==='affection'){cleanUse.id=uuse.id;cleanUse.delta=uuse.delta}
        if(uuse.type==='swap'){cleanUse.id=uuse.id}
        if(uuse.type==='text'){cleanUse.text=String(uuse.text||'').slice(0,120)}
        var uit={id:'it_'+Date.now()+'_'+Math.floor(Math.random()*1000),name:uname,desc:String(args.desc||'').slice(0,80),to:uto,givenAt:ctx.turnNo||((ctx.state.turn||0)+1),use:cleanUse};
        if(ctx.state){ctx.state.items=ctx.state.items||[];ctx.state.items.push(uit)}
        if(ctx.onItem)ctx.onItem(uit);
        if(args.imagePrompt&&ctx.requestItemImage)ctx.requestItemImage(uit,String(args.imagePrompt));
        return ok({item:uit});
      }
      case 'showItem':{
        var items=(ctx.state&&ctx.state.items)||[];
        var found=null;
        for(var si=0;si<items.length;si++){if((args.id&&items[si].id===args.id)||(args.name&&items[si].name===args.name)){found=items[si];break}}
        if(!found)return fail('背包里没有这件道具：'+(args.name||args.id||''));
        if(ctx.onItemShow)ctx.onItemShow(found);
        return ok({item:found});
      }
      case 'giveOptions':{
        var opts=args.options;
        if(!opts||!opts.length)return fail('缺少 options');
        if(typeof opts[0]==='object')opts=opts.map(function(o){return o.text||''});
        opts=opts.map(function(s){return String(s)}).filter(function(s){return s});
        opts=opts.filter(function(s){return !aiGoneNameHit(ctx.state,s)}); /* 角色锁：提到消失角色的选项整条去掉 */
        if(opts.length<2)return fail('选项至少 2 个');
        if(opts.length>6)opts=opts.slice(0,6);
        if(ctx.state)ctx.state.options=opts;
        return ok({options:opts});
      }
      case 'generateCG':{
        if(!args.prompt)return fail('缺少 prompt');
        var _cgHit=aiGoneNameHit(ctx.state,String(args.prompt)+' '+String(args.moment||''));
        if(_cgHit)return fail('CG 里提到了本局已锁定消失的角色（'+_cgHit+'），不要画他'); /* 角色锁：CG 也不许他露面 */
        if(ctx.requestImage){ctx.requestImage(String(args.prompt),args.moment||'',args.kind||'cg')}
        return ok({queued:true,moment:args.moment||''});
      }
      case 'showCG':{
        var u=args.nameOrUrl||'';
        if(!u)return fail('缺少 nameOrUrl');
        var _scHit=aiGoneNameHit(ctx.state,String(args.caption||''));
        if(_scHit)return fail('CG 说明里提到了本局已锁定消失的角色（'+_scHit+'），不要写他');
        var _nowCG=ctx.turnNo||((ctx.state&&ctx.state.turn||0)+1);
        /* 同一张 CG 一局最多全屏弹一次；两次全屏弹出至少隔 3 回合。
           重复/太近的只进鉴赏阁（图本来就在鉴赏阁里），不弹窗。 */
        if(ctx.state){
          ctx.state.cgShown=ctx.state.cgShown||{};
          var _ck=String(u).trim();
          if(ctx.state.cgShown[_ck])return ok({shown:u,reused:true});
          var _lastPop=ctx.state.lastCgPopupTurn||0;
          if(_lastPop&&_nowCG-_lastPop<3)return ok({shown:u,tooSoon:true,waitFor:3-(_nowCG-_lastPop)});
          ctx.state.cgShown[_ck]=_nowCG;
          ctx.state.lastCgPopupTurn=_nowCG;
        }
        if(ctx.showCG)ctx.showCG(u,args.caption||'');
        return ok({shown:u});
      }
      case 'setTime':{
        /* 调时间：slot/date/advanceDays 至少填一个；日期在开学年内；往回倒只改时钟，不撤销剧情/好感/约定。 */
        var _hasSlot=args.slot!==undefined&&args.slot!==null&&args.slot!=='';
        var _hasDate=args.date!==undefined&&args.date!==null&&String(args.date).trim()!=='';
        var _hasAdv=args.advanceDays!==undefined&&args.advanceDays!==null&&args.advanceDays!=='';
        if(!_hasSlot&&!_hasDate&&!_hasAdv)return fail('setTime 至少要填一个参数：slot、date 或 advanceDays');
        if(_hasSlot&&['morning','noon','sunset','night'].indexOf(args.slot)<0)return fail('slot 只能是 morning/noon/sunset/night：'+args.slot);
        /* 当前日期：AIS.gameDate（'YYYY-MM-DD'），旧存档默认 2026-09-01（周二，开学） */
        var _cur=(ctx.state&&ctx.state.gameDate)||'2026-09-01';
        var _cm=_cur.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
        var _y=_cm?+_cm[1]:2026,_mo=_cm?+_cm[2]:9,_d=_cm?+_cm[3]:1;
        if(_hasDate){
          var _ds=String(args.date).trim();
          var _d1=_ds.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/),_d2=_ds.match(/^(\d{1,2})月(\d{1,2})日$/);
          if(_d1){_y=+_d1[1];_mo=+_d1[2];_d=+_d1[3]}
          else if(_d2){_mo=+_d2[1];_d=+_d2[2]}
          else return fail('date 只能是“YYYY-MM-DD”或“M月D日”：'+args.date);
        }
        var _adv=0;
        if(_hasAdv){
          if(typeof args.advanceDays!=='number'||isNaN(args.advanceDays)||Math.round(args.advanceDays)!==args.advanceDays)return fail('advanceDays 必须是整数（负数往回倒）');
          _adv=args.advanceDays;
        }
        function _validDate(y,mo,d){if(mo<1||mo>12||d<1||d>31)return false;var _t=new Date(y,mo-1,d);return _t.getFullYear()===y&&_t.getMonth()===mo-1&&_t.getDate()===d}
        if(!_validDate(_y,_mo,_d))return fail('日期不存在：'+_y+'-'+_mo+'-'+_d);
        var _dt=new Date(_y,_mo-1,_d);
        if(_adv)_dt.setDate(_dt.getDate()+_adv);
        if(_dt<new Date(2026,8,1)||_dt>new Date(2027,6,31))return fail('日期只能在开学年内（2026-09-01 到 2027-07-31）');
        var _ny=_dt.getFullYear(),_nmo=_dt.getMonth()+1,_nd=_dt.getDate();
        var _dateStr=_ny+'-'+(_nmo<10?'0':'')+_nmo+'-'+(_nd<10?'0':'')+_nd;
        var _wd='日一二三四五六'[_dt.getDay()];
        var _slotName={morning:'早上',noon:'中午',sunset:'黄昏',night:'晚上'};
        var _finalSlot=_hasSlot?args.slot:((ctx.state&&ctx.state.timeSlot)||'morning');
        if(ctx.state){
          ctx.state.gameDate=_dateStr;ctx.state.timeSlot=_finalSlot;
          /* 时钟的时段和天气滤镜的时间保持一致：调了时段，滤镜跟着走 */
          ctx.state.time=_finalSlot;
          /* 有 slot 时把分钟时钟拨到该时段的 canonical 时间（早上 8:00 / 中午 12:30 / 黄昏 17:30 / 晚上 20:00）；
             只改 date/advanceDays 时不碰 clockMin（保持当天的分钟数，之后继续每回合 +15 分钟） */
          if(_hasSlot)ctx.state.clockMin={morning:480,noon:750,sunset:1050,night:1200}[_finalSlot];
          ctx.state.events=ctx.state.events||[];
          ctx.state.events.push({turn:ctx.turnNo||((ctx.state.turn||0)+1),time:Date.now(),text:'时间来到'+_nmo+'月'+_nd+'日 周'+_wd+'·'+_slotName[_finalSlot]});
        }
        if(B.setWeather)B.setWeather((ctx.state&&ctx.state.weather)||'clear',_finalSlot);
        return ok({date:_dateStr,dateText:_nmo+'月'+_nd+'日 周'+_wd,slot:_finalSlot,slotName:_slotName[_finalSlot]});
      }
      case 'addAchievement':{
        /* AI 按剧情新加成就并当场解锁；和 unlockAchievement 共用每回合 1 次 + 5 回合冷却。 */
        var _an=String(args.name||'').trim();
        if(!_an)return fail('缺少 name（成就名）');
        if(_an.length>20)return fail('成就名不能超过 20 字');
        var _ad=String(args.desc||'').trim();
        if(!_ad)return fail('缺少 desc（一句话说明）');
        var _achHit=aiGoneNameHit(ctx.state,_an+' '+_ad);
        if(_achHit)return fail('成就里提到了本局已锁定消失的角色（'+_achHit+'），不要写他');
        var _warnA='';
        if(_ad.length>50){_ad=_ad.slice(0,50);_warnA='说明超过 50 字，已截断'}
        if(ctx._achThisTurn)return fail('每回合最多解锁 1 个成就');
        var _nowA=ctx.turnNo||((ctx.state&&ctx.state.turn||0)+1);
        var _lastA=(ctx.state&&ctx.state.aiAchLastTurn)||0;
        if(_lastA&&_nowA-_lastA<5)return fail('AI 解锁成就冷却中，还差 '+(5-(_nowA-_lastA))+' 回合');
        var _list=(ctx.state&&ctx.state.customAch)||[];
        if(_list.some(function(a){return a&&a.name===_an}))return fail('已经有同名的成就了：'+_an);
        if(_list.length>=20)return fail('自定义成就已经有 20 个了，不能再加');
        var _na={id:'ca_'+Date.now().toString(36)+Math.floor(Math.random()*1296).toString(36),name:_an,desc:_ad,turn:_nowA,time:Date.now()};
        if(ctx.state){ctx.state.customAch=_list;ctx.state.customAch.push(_na);ctx.state.aiAchLastTurn=_nowA}
        ctx._achThisTurn=true;
        if(B.toast)B.toast('🏆 AI 成就解锁：'+_an);
        var _ra={id:_na.id,name:_an};if(_warnA)_ra.warn=_warnA;return ok(_ra);
      }
      case 'removeItem':{
        var _items=(ctx.state&&ctx.state.items)||[];
        var _found=null,_fi=-1;
        for(var _ri=0;_ri<_items.length;_ri++){if((args.id&&_items[_ri].id===args.id)||(args.name&&_items[_ri].name===args.name)){_found=_items[_ri];_fi=_ri;break}}
        if(!_found)return fail('背包里没有这件道具：'+(args.name||args.id||''));
        if(ctx.state)ctx.state.items.splice(_fi,1);
        if(ctx.state){ctx.state.events=ctx.state.events||[];ctx.state.events.push({turn:ctx.turnNo||((ctx.state.turn||0)+1),time:Date.now(),text:'道具已拿走：'+_found.name})}
        return ok({item:{id:_found.id,name:_found.name}});
      }
      case 'setFlag':{
        /* 记/清一条剧情标记：key 英文标识，text 一句话事实；text 为空字符串 = 清除这条标记。 */
        var _key=String(args.key||'').trim();
        if(!_key)return fail('缺少 key（英文标识，如 knows_secret）');
        if(!/^[A-Za-z0-9_]+$/.test(_key))return fail('key 只能是字母、数字、下划线：'+_key);
        if(args.text===undefined||args.text===null)return fail('缺少 text（标记内容，空字符串=清除这条标记）');
        var _ft=String(args.text);
        var _flHit=aiGoneNameHit(ctx.state,_ft);
        if(_flHit)return fail('剧情标记里提到了本局已锁定消失的角色（'+_flHit+'），不要记他');
        var _warnF='';
        if(_ft.length>50){_ft=_ft.slice(0,50);_warnF='标记内容超过 50 字，已截断'}
        if(ctx.state){
          ctx.state.flags=ctx.state.flags||{};
          if(_ft.trim()===''){delete ctx.state.flags[_key];var _rd={key:_key,cleared:true};if(_warnF)_rd.warn=_warnF;return ok(_rd)}
          var _isNew=!ctx.state.flags[_key];
          if(_isNew&&Object.keys(ctx.state.flags).length>=30)return fail('剧情标记已经有 30 条了，不能再记');
          ctx.state.flags[_key]={text:_ft,turn:ctx.turnNo||((ctx.state.turn||0)+1)};
        }
        var _rf={key:_key,text:_ft};if(_warnF)_rf.warn=_warnF;return ok(_rf);
      }
      case 'endGame':{
        var eid=args.endingId||'';
        if(!AI_ENDINGS[eid])return fail('endingId 不在 AI_ENDINGS 里：'+eid);
        var _epi=String(args.epilogue||'');
        aiGoneIds(ctx.state).forEach(function(_gid){var _gc=CHARACTERS[_gid];if(!_gc)return;[_gc.name,_gc.short].forEach(function(_gn){if(_gn&&_gn!==ctx.state.pn)_epi=_epi.split(_gn).join('同学')})}); /* 结局尾声不整段拦：把消失角色的名字抹掉，别让他在结局里露面 */
        if(ctx.endGame)ctx.endGame(eid,_epi);
        return ok({endingId:eid});
      }
      default:return fail('不支持的工具：'+name);
    }
  }catch(e){return {ok:false,tool:name,error:String(e&&e.message||e)}}
}
function SP_EAKER_OK(sp,state){if(sp===''||sp==='C'||sp==='P')return true;if(sp==='msh')return !!(state&&state.villain);/* 🐴只在反派线能说话 */if(!!CHARACTERS[sp])return true;return false} /* 郑老师、刘老师现在是普通教师，两版都能说话 */
