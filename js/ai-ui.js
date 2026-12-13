/* ---- AI 模式 · 界面与回合流程 ----
剧本模式（engine.js）完全不动；AI 模式用自己的状态 AIS，
只通过 window.XYL_AI 桥接调用引擎的渲染（背景/立绘/音乐/HUD）。
存档键 xyl_ai_save / 成就 xyl_ai_ach / CG xyl_ai_cg，与剧本存档互不干扰。 */
var AI_SAVE_KEY='xyl_ai_save', AI_ACH_KEY='xyl_ai_ach', AI_CG_KEY='xyl_ai_cg';
/* 素材 URL 统一带 ?v=<precache 版本>（engine.js 的 assetV）：同名贴图换新版后不再被浏览器 HTTP 缓存供旧图 */
var aiAssetV=function(u){return (typeof window!=='undefined'&&window.assetV)?window.assetV(u):u};
var AI_ACH=[
{id:'ai_first',n:'第一次 AI 对话',d:'完成 AI 模式的第一个回合'},
{id:'ai_10',n:'十回合',d:'一局 AI 故事里走完 10 回合'},
{id:'ai_30',n:'三十回合',d:'一局 AI 故事里走完 30 回合'},
{id:'ai_heart',n:'心动',d:'AI 模式里任意一位可攻略角色好感达到 50'},
{id:'ai_cg',n:'第一张 CG',d:'AI 按剧情生成第一张 CG'},
{id:'ai_end',n:'第一个 AI 结局',d:'打出任意一个 AI 结局'},
{id:'ai_free',n:'自由发挥',d:'在 AI 模式里用自由输入说了一句话'},
{id:'ai_3char',n:'众星捧月',d:'一局里遇到 3 位以上不同角色'}
];
var AIS=null; /* 当前 AI 局状态 */
function aiBridge(){return (typeof window!=='undefined'&&window.XYL_AI)||{}}
function aiEl(id){return document.getElementById(id)}
function aiToast(t,c){var B=aiBridge();if(B.toast)B.toast(t,c)}
function aiGet(k,d){try{var v=JSON.parse(localStorage.getItem(k)||'null');return v===null||v===undefined?d:v}catch(e){return d}}
function aiSet(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
/* ---- AI 成就（与剧本成就分开存）---- */
function aiAchGet(){return aiGet(AI_ACH_KEY,{})}
function aiAchUnlock(id){
var g=aiAchGet();if(g[id])return;
g[id]=Date.now();aiSet(AI_ACH_KEY,g);
var a=AI_ACH.filter(function(x){return x.id===id})[0];
if(a)aiToast('🏆 AI 成就解锁：'+a.n);
}
function aiAchCount(){return Object.keys(aiAchGet()).length+aiCustomAchList().length}
/* 自定义成就（AI 按剧情新加的，存在存档 AIS.customAch 里，每条 {id,name,desc,turn,time}，
   建成就时就是已解锁）。AIS 没在内存里时（标题画面）读存档里的那份。 */
function aiCustomAchList(){
var st=AIS;if(!st){try{st=aiLoad()}catch(e){st=null}}
var l=(st&&st.customAch)||[];return l.filter(function(a){return a&&a.name});
}
/* ---- 单人好感上限 / 关系阶段（setAffectionCap / setRelationship 的存取）---- */
function aiAffCap(id){if(AIS&&AIS.affCap&&typeof AIS.affCap[id]==='number')return AIS.affCap[id];return 72}
function aiRel(id){if(AIS&&AIS.rel&&AIS.rel[id])return AIS.rel[id];return '同学'}
/* ---- 手机消息（sendPhoneMessage 的界面 + 历史）----
   全项目原来没有手机聊天功能，这里是新建的：AIS.phoneMsgs 存历史（随存档、随快照），
   面板 #aiPhone 用 openScr 开，菜单/快捷菜单里的「手机」入口和鉴赏阁走同一套接线。 */
function aiRenderPhone(){
var list=aiEl('aiPhoneList');if(!list)return;
var msgs=(AIS&&AIS.phoneMsgs)||[];
list.innerHTML='';
if(!msgs.length){list.innerHTML='<p class="hint">还没有人发过短信。剧情里角色发来短信时会弹在这里，也可以在这里翻旧消息。</p>';return}
msgs.slice(-50).forEach(function(m){
var d=document.createElement('div');d.className='ph-msg';
var nm=AI_ENGINE.nameOf(m.from);
var b=document.createElement('b');b.textContent=nm;d.appendChild(b);
var s=document.createElement('span');s.textContent=m.text;d.appendChild(s);
var e=document.createElement('em');e.textContent='第 '+(m.turn||'?')+' 回合';d.appendChild(e);
list.appendChild(d);
});
list.scrollTop=list.scrollHeight;
}
function aiPhoneShow(msg){
if(!AIS||!window.XYL_AI_MODE)return;
aiRenderPhone();
var B=aiBridge();if(B.openScr)B.openScr('aiPhone');else{var p=aiEl('aiPhone');if(p)p.classList.add('on')}
}
function aiPhoneOpen(){
if(!AIS)return;
aiRenderPhone();
var B=aiBridge();if(B.openScr)B.openScr('aiPhone');else{var p=aiEl('aiPhone');if(p)p.classList.add('on')}
}
/* ---- 约定（setPromise / cancelPromise 的界面）----
   AIS.promises 存全部约定（随存档、随快照）；面板 #aiPromise 用 openScr 开，
   菜单里的「约定」入口和手机走同一套接线。只列未完成的，每条带一个“取消”按钮。 */
function aiRenderPromises(){
var list=aiEl('aiPromiseList');if(!list)return;
var prs=((AIS&&AIS.promises)||[]).filter(function(p){return p&&p.done===false});
list.innerHTML='';
if(!prs.length){list.innerHTML='<p class="hint">还没有约定。剧情里和别人约好了事（比如周六一起排练），约定会出现在这里，时间到了记得去赴约。</p>';return}
prs.forEach(function(p){
var d=document.createElement('div');d.className='ph-msg';
var nm=AI_ENGINE.nameOf(p.who);
var b=document.createElement('b');b.textContent=nm;d.appendChild(b);
var s=document.createElement('span');s.textContent=p.what+'（'+p.when+'）';d.appendChild(s);
var e=document.createElement('em');e.textContent='第 '+(p.turn||'?')+' 回合立的约';d.appendChild(e);
var c=document.createElement('button');c.className='dbtn';c.textContent='取消';
c.onclick=function(ev){if(ev)ev.stopPropagation();aiPromiseCancel(p.id)};
d.appendChild(c);
list.appendChild(d);
});
}
function aiPromiseOpen(){
if(!AIS)return;
aiRenderPromises();
var B=aiBridge();if(B.openScr)B.openScr('aiPromise');else{var p=aiEl('aiPromise');if(p)p.classList.add('on')}
}
/* 面板里手动取消一条约定：走 cancelPromise 同一套校验 + 剧情记录 + 存档 */
function aiPromiseCancel(id){
if(!AIS)return;
var r=callTool('cancelPromise',{id:id,done:false},{state:AIS,turnNo:(AIS.turn||0)+1});
if(!r.ok){aiToast(r.error||'取消失败',1);return}
aiPlotRecord({turn:AIS.turn,time:Date.now(),playerAction:'',scene:AIS.scene,event:'玩家取消了约定：'+AI_ENGINE.nameOf(r.who)+'：'+r.what,lines:[],options:[],aff:[],cg:[],changes:['约定取消：'+AI_ENGINE.nameOf(r.who)+'：'+r.what]});
aiSave();aiRenderPromises();aiToast('约定已取消');
}
/* ---- 章节标题卡（showChapter 的全屏卡片，点一下继续）---- */
function aiChapterShow(title,n){
var card=aiEl('aiChapter');if(!card)return;
var k=aiEl('aiChapterNo'),t=aiEl('aiChapterTitle');
if(k)k.textContent='第 '+n+' 章';
if(t)t.textContent=title;
card.classList.add('on');
card.onclick=function(){card.classList.remove('on')};
}
/* ---- 随机开局 ----
   固定开局：锁了两版（消失）的角色不能在场，抽到的开局里有消失的人就过滤掉，全是消失的人就重抽。
   光过滤 chars 不够：event/hook 原文里写着他的名字，面板上看得见、还会喂给 AI 当开局——
   文本里提名（全名或短称）的开局整份不用，换一个干净的；实在抽不到就合成一个不提名的通用开局。 */
function aiOpeningNamesGone(o,gone){
var txt=String((o&&o.event)||'')+' '+String((o&&o.hook)||'');
for(var i=0;i<gone.length;i++){var c=CHARACTERS[gone[i]];if(!c)continue;
if(txt.indexOf(c.name)>=0||(c.short&&txt.indexOf(c.short)>=0))return c.name}
return null;
}
function aiPickOpening(){
var gone=aiGoneCharIds();
for(var t=0;t<40;t++){
var o=RANDOM_OPENINGS[Math.floor(Math.random()*RANDOM_OPENINGS.length)];
var chars=(o.chars||[]).filter(function(id){return gone.indexOf(id)<0});
if(chars.length&&!aiOpeningNamesGone(o,gone)){var c={};for(var k in o)c[k]=o[k];c.chars=chars;return c}
}
/* 固定开局全被锁污染（或在场全被锁没）：合成通用开局，在场取第一位没消失的同学，文本不提任何人名 */
var _pool=Object.keys(CHARACTERS).filter(function(id){return id!=='player'&&id!=='msh'&&gone.indexOf(id)<0&&CHARACTERS[id].sprite});
return {id:'safe-'+Date.now().toString(36),place:'07_school_gate_sakura',
event:'开学第一天清晨，校门口樱花开得正盛，你拎着书包走进校园，新学期的第一天就这样开始了。',
hook:'教学楼方向传来预备铃，你加快脚步往教室走。',
chars:_pool.length?[_pool[0]]:[]};
}
/* 开局对象清洗（面板展示/正式开始前都过一遍）：在场去掉消失者；event/hook 提名就整份换安全开局 */
function aiScrubOpening(o){
if(!o)return aiPickOpening();
var gone=aiGoneCharIds();
if(AIS&&AIS.charLock&&Object.keys(AIS.charLock).length)gone=aiGoneCharIdsState(AIS);
if(!gone.length)return o;
var chars=(o.chars||[]).filter(function(id){return gone.indexOf(id)<0});
if(!chars.length||aiOpeningNamesGone(o,gone))return aiPickOpening();
if(chars.length!==(o.chars||[]).length){var c={};for(var k in o)c[k]=o[k];c.chars=chars;return c}
return o;
}
function aiOpeningText(o){
var names=(o.chars||[]).map(function(id){return (typeof AI_ENGINE!=='undefined'&&AI_ENGINE.nameOf)?AI_ENGINE.nameOf(id):(CHARACTERS[id]?CHARACTERS[id].name:id)}).join('、');
/* 开场事件必须写进开局文本：【开局】上下文和设置面板都靠它，不然 AI 不知道本局从什么事件开始 */
return '\n开场事件：'+(o.event||'')+'\n在场：'+names+'\n'+(o.hook||'');
}
/* ---- 新局 / 继续 ---- */
function aiNewState(pn,pg,opening){
return {v:1,pn:pn,pg:pg,sex:'b',villain:false,roleplay:null, /* 扮演模式：选中的角色代号（null=原创转校生主角）；开局时 aiStartFromOpening 应用 */aff:{cyj:0,ljy:0,yxk:0,lxt:0,ctr:0,zny:0,zmy:0,zzy:0},rel:{},affCap:{},affCapCount:{},chapters:[],phoneMsgs:[],fxbw:false,fxbars:false,fxblood:false,fxflicker:false,fxglitch:false,aiAchLastTurn:0,bg:'07_school_gate_sakura',bgm:'Upbeat1',weather:'clear',time:'morning',
gameDate:'2026-09-01',timeSlot:'morning',clockMin:480, /* 游戏内时钟：开局 2026-09-01（周二）早上 8:00；每回合自动走 15 分钟 */
charLock:{}, /* 角色锁：{id:{pre,post}}，pre=锁原版（开局即性转、不可变回），post=锁性转版（不可变性），两版都锁=本局不存在；开局前在开局面板里设，aiStartFromOpening 时应用 */
slots:[],hudPin:null, /* 左上角钉人：null = 没手动钉过，显示好感最高的人；手动钉过才存具体代号 */
scene:'开场',turn:0,seed:opening.id+'-'+Date.now(),opening:opening.id,
openingText:aiOpeningText(opening),history:[],summary:'',memos:[],swp:(pg==='f'?{player:true}:{}),met:{},ended:false,cgCount:0,endings:[],epiFrom:null,endingPlan:null,
events:[],items:[],snaps:[],genderLog:[],lastToolCalls:[],midChoices:[],promises:[],backtrackNote:null /* 喂给 AI 的近期事件：变性/场景/好感/CG/结局，按时间顺序；buildAiContext 每回合取最近 5 条 */};
}
/* ---- 存档位（4 个）：自动存档写「当前槽」，存/读面板里换槽；旧的单存档 xyl_ai_save 自动迁到 1 号位（不删原件） ---- */
var AI_SLOT_KEY='xyl_ai_slot';
function aiSlotKey(n){return 'xyl_ai_save_'+n}
function aiSlotCur(){try{var n=parseInt(localStorage.getItem(AI_SLOT_KEY)||'1',10);return (n>=1&&n<=4)?n:1}catch(e){return 1}}
function aiSlotSet(n){try{localStorage.setItem(AI_SLOT_KEY,String(n))}catch(e){}}
function aiSlotMigrate(){try{if(!localStorage.getItem(aiSlotKey(1))){var old=localStorage.getItem(AI_SAVE_KEY);if(old)localStorage.setItem(aiSlotKey(1),old)}}catch(e){}}
function aiSlotRaw(n){aiSlotMigrate();try{return localStorage.getItem(aiSlotKey(n))}catch(e){return null}}
function aiSlotInfo(n){var raw=aiSlotRaw(n);if(!raw)return null;try{var d=JSON.parse(raw);if(!d||!d.state)return null;var st=d.state;return {time:d.time||0,pn:st.pn||'主角',turn:st.turn||0,date:st.gameDate||'',slot:st.timeSlot||'',villain:!!st.villain,roleplay:st.roleplay||null}}catch(e){return null}}
function aiSlotLatest(){var best=0,bt=-1;for(var n=1;n<=4;n++){var inf=aiSlotInfo(n);if(inf&&inf.time>bt){bt=inf.time;best=n}}return best}
function aiSave(){
if(!AIS)return;
aiSlotMigrate();
try{
var copy=JSON.parse(JSON.stringify({v:1,time:Date.now(),state:AIS}));
(copy.state.items||[]).forEach(function(it){if(String(it.imageUrl||'').indexOf('data:')===0)it.imageUrl=''});
localStorage.setItem(aiSlotKey(aiSlotCur()),JSON.stringify(copy))}catch(e){}
}
function aiLoad(n){
try{var d=JSON.parse(aiSlotRaw((n>=1&&n<=4)?n:aiSlotCur())||'null');if(!d||!d.state)return null;
var s=d.state;
if(!Array.isArray(s.events))s.events=[]; /* 旧存档没有 events 字段时补上 */
if(!s.sex)s.sex='b';
if(!Array.isArray(s.history))s.history=[];
if(!Array.isArray(s.memos))s.memos=[];
if(!s.swp)s.swp={};
if(s.pg==='f'&&s.swp.player===undefined)s.swp.player=true; /* 旧存档：开局选女的主角补上 swp.player */
if(!Array.isArray(s.endings))s.endings=[];
if(s.epiFrom===undefined)s.epiFrom=null;
if(s.endingPlan===undefined)s.endingPlan=null; /* 旧存档没有目标结局时默认没定 */
if(s.endingPlan&&!AI_ENDINGS[s.endingPlan])s.endingPlan=null; /* 存档里的目标结局 id 不合法就清掉 */
if(!Array.isArray(s.items))s.items=[];
s.items=s.items.filter(function(it){return it&&it.id!=='it_potion'&&it.name!=='神秘小药水'}); /* 背包药水已去掉：旧存档里残留的那瓶静默过滤掉，别留一个点不了的死道具 */
if(!Array.isArray(s.snaps))s.snaps=[];
if(!Array.isArray(s.genderLog))s.genderLog=[]; /* 旧存档没有变性记录时补上 */
if(!Array.isArray(s.lastToolCalls))s.lastToolCalls=[]; /* 旧存档没有上回合操作记录时补上 */
if(!Array.isArray(s.midChoices))s.midChoices=[]; /* 旧存档没有中途选择记录时补上 */
if(!s.aff)s.aff={}; /* 旧存档没有新同学的好感度时默认 0，不报错 */
['cyj','ljy','yxk','lxt','ctr','zny','zmy','zzy','wym','lsr','tqz','wzw','zab','gmx','wyx','wmh','lyh'].forEach(function(id){if(typeof s.aff[id]!=='number')s.aff[id]=0});
if(!s.rel)s.rel={}; /* 旧存档没有关系阶段时默认全是“同学” */
if(!s.affCap)s.affCap={}; /* 旧存档没有好感上限时默认 72 */
if(!s.affCapCount)s.affCapCount={}; /* 旧存档没有上限调整次数时默认 0 次 */
['cyj','ljy','yxk','lxt','ctr','zny','zmy','zzy','wym','lsr','tqz','wzw','zab','gmx','wyx','wmh','lyh'].forEach(function(id){var _cp=(typeof s.affCap[id]==='number')?s.affCap[id]:72;if(s.aff[id]>_cp)s.aff[id]=_cp}); /* 上限调低后存档里的好感不能超过新上限 */
if(!Array.isArray(s.chapters))s.chapters=[]; /* 旧存档没有章节列表时补上 */
if(!Array.isArray(s.phoneMsgs))s.phoneMsgs=[]; /* 旧存档没有手机消息时补上 */
if(!Array.isArray(s.promises))s.promises=[]; /* 旧存档没有约定时补上 */
if(typeof s.villain!=='boolean')s.villain=false; /* 旧存档没有反派线标志时默认正常线 */
if(typeof s.fxbw!=='boolean')s.fxbw=false; /* 旧存档没有黑白滤镜状态时默认关 */
if(typeof s.fxbars!=='boolean')s.fxbars=false; /* 旧存档没有电影黑边状态时默认关 */
if(typeof s.fxblood!=='boolean')s.fxblood=false; /* 旧存档没有血红暗角状态时默认关 */
if(typeof s.fxflicker!=='boolean')s.fxflicker=false; /* 旧存档没有闪烁状态时默认关 */
if(typeof s.fxglitch!=='boolean')s.fxglitch=false; /* 旧存档没有故障状态时默认关 */
if(typeof s.aiAchLastTurn!=='number')s.aiAchLastTurn=0; /* 旧存档没有 AI 解锁成就的回合号时默认没解过 */
if(s.hudPin==='cyj')s.hudPin=null; /* 旧存档默认钉常一江：那是旧默认值不是手动选择，清掉，改按好感最高的人显示 */
if(!s.weather||(typeof AI_WEATHER!=='undefined'&&AI_WEATHER.indexOf(s.weather)<0))s.weather='clear'; /* 旧存档没有天气时间时默认晴朗·正午 */
if(!s.time||(typeof AI_TIME!=='undefined'&&AI_TIME.indexOf(s.time)<0))s.time='noon';
if(!s.gameDate||!/^\d{4}-\d{2}-\d{2}$/.test(s.gameDate))s.gameDate='2026-09-01'; /* 旧存档没有时钟字段：日期默认从 2026-09-01 起算，别崩 */
if(!s.timeSlot||(typeof AI_TIME!=='undefined'&&AI_TIME.indexOf(s.timeSlot)<0))s.timeSlot=(s.time&&(typeof AI_TIME==='undefined'||AI_TIME.indexOf(s.time)>=0))?s.time:'morning'; /* 旧存档的时段跟它原来的时间走，没有就默认早上 */
if(typeof s.clockMin!=='number'||isNaN(s.clockMin))s.clockMin=(typeof AI_SLOT_CANON!=='undefined'&&AI_SLOT_CANON[s.timeSlot])||480; /* 旧存档没有分钟数时按时段落到 canonical 时间（早上 8:00 / 中午 12:30 / 黄昏 17:30 / 晚上 20:00） */
if(!s.charLock||typeof s.charLock!=='object')s.charLock={}; /* 旧存档没有角色锁时默认没锁 */
if(!Array.isArray(s.slots)){s.slots=[]; /* 旧存档只有 cy/np 时，第一次用 aiSlots() 就地迁移成双槽位 */}
s.busy=false; /* 读档永远从“不在回合中”开始 */
return s}catch(e){return null}
}
/* ---- 游戏内时钟：AIS.gameDate（YYYY-MM-DD，默认 2026-09-01）+ AIS.timeSlot（morning/noon/sunset/night，默认 morning）+ AIS.clockMin（当天分钟数 0~1439，默认 480=早上 8:00）----
   时间每回合自动走 15 分钟：clockMin+15，跨天则日期+1；时段由 clockMin 推，滤镜跟着走。
   AI 用 setTime 跳大段时 clockMin 已被拨到对应时段的 canonical 时间，这里只接着往后走，不冲突。
   setWeather 改 time 只改滤镜、不动 clockMin，【当前时间】以 clockMin 为准。
   AIS.time 是老字段（天气滤镜/剧情记录用），时段变化且滤镜之前跟着时钟走时才同步，别把 AI 用 setWeather 特意换的滤镜时段盖回去。
   字段名和默认值是和工具组约定好的，别改；setTime（工具组）改完时钟后调 XYL_AI.syncDateHud 刷新 HUD。 */
var AI_SLOT_ORDER=['morning','noon','sunset','night'];
var AI_SLOT_NAME={morning:'早上',noon:'中午',sunset:'黄昏',night:'晚上'};
var AI_SLOT_CANON={morning:480,noon:750,sunset:1050,night:1200}; /* setTime 拨时段时 clockMin 落到的分钟数：早上 8:00 / 中午 12:30 / 黄昏 17:30 / 晚上 20:00 */
var AI_WEEKDAY=['周日','周一','周二','周三','周四','周五','周六'];
function aiSlotFromMin(m){if(m>=300&&m<720)return 'morning';if(m>=720&&m<1020)return 'noon';if(m>=1020&&m<1140)return 'sunset';return 'night'}
function aiClockText(){
if(!AIS)return '';
var m=(typeof AIS.clockMin==='number'&&!isNaN(AIS.clockMin))?AIS.clockMin:480;
var h=Math.floor(m/60),mm=m%60;
return h+':'+(mm<10?'0':'')+mm;
}
function aiEnsureClock(){
if(!AIS)return;
if(!AIS.gameDate||!/^\d{4}-\d{2}-\d{2}$/.test(AIS.gameDate))AIS.gameDate='2026-09-01';
if(AI_SLOT_ORDER.indexOf(AIS.timeSlot)<0)AIS.timeSlot=(AIS.time&&AI_SLOT_ORDER.indexOf(AIS.time)>=0)?AIS.time:'morning';
if(!AIS.time||AI_SLOT_ORDER.indexOf(AIS.time)<0)AIS.time=AIS.timeSlot;
if(typeof AIS.clockMin!=='number'||isNaN(AIS.clockMin))AIS.clockMin=AI_SLOT_CANON[AIS.timeSlot]||480;
}
function aiDateText(){
if(!AIS||!AIS.gameDate)return '';
var p=String(AIS.gameDate).split('-'),m=+p[1],d=+p[2],wd='';
try{var dt=new Date(+p[0],m-1,d);wd=AI_WEEKDAY[dt.getDay()]||''}catch(e){}
return m+'月'+d+'日'+(wd?' '+wd:'')+'·'+(AI_SLOT_NAME[AIS.timeSlot]||'')+' '+aiClockText();
}
function aiSyncDateHud(){
var el=aiEl('dateHud');if(!el)return;
var on=window.XYL_AI_MODE&&AIS&&!AIS.ended;
el.style.display=on?'block':'none'; /* CSS 默认是 display:none，'' 会被样式表盖住，必须显式写 block */
if(on)el.textContent=aiDateText();
}
/* （syncDateHud 的桥接挂在文件末尾接线块里，那里有 typeof window 守卫；顶层直接写会在无 window 的 vm 测试里炸） */
function aiAdvanceClock(turn,prevTime){
/* 时间每回合自动走 15 分钟：clockMin+15，跨天日期+1；时段由 clockMin 推。
   AI 用 setTime 跳大段时 clockMin 已被拨过去，这里只接着往后走，不冲突。 */
aiEnsureClock();
if(typeof AIS.clockMin!=='number'||isNaN(AIS.clockMin))AIS.clockMin=AI_SLOT_CANON[AIS.timeSlot]||480;
var oldSlot=AIS.timeSlot;
var filterWasSynced=(AIS.time===oldSlot); /* 滤镜之前跟着时钟走，时段变了才同步滤镜；AI 用 setWeather 特意换的滤镜时段别盖回去 */
AIS.clockMin+=15;
if(AIS.clockMin>=1440){
AIS.clockMin-=1440;
var p=String(AIS.gameDate).split('-'),dt=new Date(+p[0],+p[1]-1,+p[2]);
dt.setDate(dt.getDate()+1);
AIS.gameDate=dt.getFullYear()+'-'+(dt.getMonth()+1<10?'0':'')+(dt.getMonth()+1)+'-'+(dt.getDate()<10?'0':'')+dt.getDate();
}
var ns=aiSlotFromMin(AIS.clockMin);
AIS.timeSlot=ns;
if(ns!==oldSlot&&filterWasSynced){
AIS.time=ns;
var B=aiBridge();
if(B.setWeather)B.setWeather(AIS.weather||'clear',ns);
}
aiSyncDateHud();
}
/* ---- 打字机（复刻剧本模式的手感）----
   回调必须存起来（aiDoneCb）：点舞台跳过打字时 aiDoneTyping() 是无参调用的，
   以前回调直接丢了，选项永远出不来、故事就卡住了。现在跳过也会跑完回调。 */
var aiTyping=false,aiTmr=null,aiFull='',aiCi=0,aiDoneCb=null;
/* 点一下推进一句：每句打完字先停住等玩家点（aiWaiting），点舞台/按空格回车才播下一句；
   只有自动播放（aiAuto）开着时才按句长自动往下播；快进（aiFFOn）是本回合的临时加速：
   打字变快、每句播完停 250ms 就自动进下一句，但每句仍然逐句出现、能看清，播完才出选项。
   aiWaitCb 存的是“播完这句后要做的事”（下一句 / 出选项），和 aiDoneCb 一样不能丢。 */
var aiWaiting=false,aiWaitCb=null,aiWaitTmr=null,aiFastLine=false;
var aiFFOn=false,aiFFTimer=null,aiFFCb=null; /* 快进进行中：aiFFOn 本回合有效；aiFFTimer 是句间 250ms 的定时器 */
function aiAutoDelay(len){var B=aiBridge(),st=B.getSettings?B.getSettings():{};return 500+len*(120-(st.aut==null?60:st.aut))}
function aiAdvance(){
if(!aiWaiting)return;
aiWaiting=false;if(aiWaitTmr){clearTimeout(aiWaitTmr);aiWaitTmr=null}
aiEl('nx').style.visibility='hidden';
var cb=aiWaitCb;aiWaitCb=null;
if(cb)cb();
}
function aiSetAuto(on){
aiAuto=!!on;var a=aiEl('mAuto');if(a)a.classList.toggle('act',aiAuto);
if(aiAuto){if(aiWaiting&&!aiWaitTmr)aiWaitTmr=setTimeout(aiAdvance,aiAutoDelay(aiFull.length))}
else if(aiWaitTmr){clearTimeout(aiWaitTmr);aiWaitTmr=null}
}
/* 快进按钮只看状态：快进进行中（本回合加速 / 待触发 / 句间 250ms 定时器）就亮，状态清了就灭；状态与 class 同源，哪里改状态都要过 aiSyncSkipBtn */
function aiSyncSkipBtn(){
var b=aiEl('mSkip');if(b)b.classList.toggle('act',!!(aiFFOn||aiSkipTurn||aiFFTimer));
}
function aiSetSkip(on){
if(on){
if(aiFFOn||aiSkipTurn||aiFFTimer){aiSyncSkipBtn();return} /* 已经在快进了，别重复触发 */
aiSkipTurn=true;aiFFOn=true; /* 立刻进入快进态：正在打的这句打完就自动往下走，别等下一句的 aiType 来接管（旧写法 aiFFOn 要等下一句才置位，按快进的当句会被晾在等点击） */
if(aiTyping)aiDoneTyping();else if(aiWaiting)aiAdvance();
}else{
aiFFOn=false;aiSkipTurn=false;aiFastLine=false;
if(aiFFTimer){clearTimeout(aiFFTimer);aiFFTimer=null}
var cb=aiFFCb;aiFFCb=null;
if(cb){aiWaitCb=cb;aiWaiting=true;aiEl('nx').style.visibility='visible';if(aiAuto)aiWaitTmr=setTimeout(aiAdvance,aiAutoDelay(aiFull.length))} /* 句间定时器里挂着“播下一句”：取消快进就把它改回正常等待，停在当前句等玩家点（旧写法是立刻把下一句播了，关了还像在快进） */
else if(aiTyping)aiDoneTyping();
}
aiSyncSkipBtn();
}
/* 玩家自由输入里括号（）/() 内的部分是主角的动作：给输入框的高亮层用——
   把文本转成 HTML，括号段包上 .act（灰色），其余照常。先转义再包，安全。 */
function aiTxHtml(text){
var s=String(text||''),out='',depth=0,buf='',bufAct=false;
function esc(t){return t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
function flush(){if(!buf)return;out+=bufAct?('<span class="act">'+esc(buf)+'</span>'):esc(buf);buf=''}
for(var i=0;i<s.length;i++){var c=s[i];
if(c==='（'||c==='('){if(depth===0){flush();bufAct=true}depth++;buf+=c}
else if(c==='）'||c===')'){buf+=c;if(depth>0)depth--;if(depth===0&&bufAct){flush();bufAct=false}}
else buf+=c}
flush();return out}
function aiType(text,name,done,fast){
var B=aiBridge(), st=B.getSettings?B.getSettings():{};
if(aiSkipTurn){aiFFOn=true;aiSkipTurn=false} /* 中途按了快进：立刻接管本回合，顺便清掉触发器，免得漏到下一回合 */
fast=!!aiFFOn;aiFastLine=!!fast; /* 快进以实时状态为准：中途取消快进，后面的句子立刻恢复正常速度（别用进回合时冻住的旧标记） */
var sp=fast?6:((st.spd>=100||aiAuto)?0:Math.max(8,70-(st.spd||60)*.62)); /* 快进：每字 6ms，比正常约 33ms 快得多，但字是逐个打出来的，不是瞬间整句 */
aiEl('nm').textContent=name||'';aiEl('nm').className=name?'':'none';
aiEl('tx').className=name?'':'nar';aiEl('tx').textContent='';aiEl('tx').scrollTop=0;
aiEl('box').classList.add('on');aiShowMenu(); /* 底栏常驻：打字时菜单栏也留着，不再收起来 */
aiFull=text||'';aiCi=0;aiTyping=true;aiWaiting=false;if(aiWaitTmr){clearTimeout(aiWaitTmr);aiWaitTmr=null}aiDoneCb=(typeof done==='function')?done:null;aiEl('nx').style.visibility='hidden';
clearInterval(aiTmr);
if(sp===0){aiDoneTyping();return}
aiTmr=setInterval(function(){
aiCi++;var _tx=aiEl('tx');_tx.textContent=aiFull.slice(0,aiCi);_tx.scrollTop=_tx.scrollHeight; /* 框内自动滚动：对话框最多三行，打到哪滚到哪，正在打的字始终可见，长句不吃字 */
if(aiCi>=aiFull.length)aiDoneTyping();
},sp);
}
function aiDoneTyping(){
clearInterval(aiTmr);
if(!aiTyping&&!aiDoneCb)return;
aiTyping=false;aiEl('tx').textContent=aiFull;aiEl('tx').scrollTop=aiEl('tx').scrollHeight;aiEl('nx').style.visibility='visible';
aiFlushCGQueue(); /* 当前句播完了：打字中途到的 CG 现在再淡入展示 */
var cb=aiDoneCb;aiDoneCb=null;
if(!cb)return;
if(aiFFOn){aiFastLine=false;aiFFCb=cb;aiFFTimer=setTimeout(function(){aiFFTimer=null;aiFFCb=null;cb()},250);return} /* 快进：不等点，停 250ms 就自动播下一句（逐句出现，不是跳过）；只认实时 aiFFOn，取消快进后这句就停住等点 */
aiWaitCb=cb;aiWaiting=true;
if(aiAuto)aiWaitTmr=setTimeout(aiAdvance,aiAutoDelay(aiFull.length)); /* 自动播放：按句长停一会儿再自己往下播 */
}
/* ---- 逐句播放一回合：lines 一条一条来，每条换说话人/旁白 ----
   每句打完字先停住（nx ▼ 亮着），等玩家点一下舞台/按空格回车才播下一句；
   自动播放开着时按句长自己往下播；快进时本回合加速播放（打字变快、句间停 250ms 自动进下一句），
   播完本回合快进自动关掉，下一回合恢复等点击。
   done=false 的下一条是同一个人接着说（一句话被分成两条连着写）；一条台词再长也整条打完（对话框三行封顶，框内换行 + 自动滚动），不再按字数分页；
   只有最后一条 done=true 时整回合才算讲完（解析器已保证），点完它才出选项。 */
function aiLineName(sp){
if(!sp)return '';
if(sp==='C'||sp==='cyj')return '常一江';
if(sp==='P'||sp==='player')return (AIS&&AIS.villain)?'🗡️':((AIS&&AIS.pn)?AIS.pn:'你');
if(sp==='msh')return '🐴'; /* 反派线：只用代指 */
if(sp==='zyj')return '郑老师';
if(sp==='lg')return '刘老师';
if(CHARACTERS[sp])return CHARACTERS[sp].name;
/* 性转版代号（zmyx/ljyx 等）没有独立条目，按原角色显示名字 */
if(typeof sp==='string'&&/x$/.test(sp)&&CHARACTERS[sp.slice(0,-1)])return CHARACTERS[sp.slice(0,-1)].name;
return sp;
}
/* 角色锁台词硬过滤：消失角色说的整行丢；旁白/他人台词里提到他全名的整行丢（完全不出现）。
   只锁一版的人不在消失名单里，照常说话、被提名。过滤只记 console warn，不弹 toast 打扰玩家。 */
function aiFilterGoneLines(lines){
if(!AIS||!Array.isArray(lines)||typeof aiGoneIds!=='function'||!aiGoneIds(AIS).length)return lines;
return lines.filter(function(l){
if(!l)return false;
if(l.kind==='speak'&&l.speaker&&l.speaker!=='P'){
var sp=(typeof aiResolveId==='function')?aiResolveId(l.speaker):l.speaker;
if(sp!=='player'&&typeof aiIsGone==='function'&&aiIsGone(AIS,sp)){console.warn('[角色锁过滤] 丢弃已消失角色的台词：'+sp);return false}
}
var hit=(typeof aiGoneNameHit==='function')?aiGoneNameHit(AIS,l.text):null;
if(hit){console.warn('[角色锁过滤] 丢弃提到已消失角色（'+hit+'）的一行：'+String(l.text||'').slice(0,40));return false}
return true;
});
}
function aiTurnLines(turn){
if(turn&&turn.lines&&turn.lines.length)return turn.lines;
var lines=[];
if(turn&&turn.narration)lines.push({kind:'narrate',speaker:'',text:turn.narration,done:true});
if(turn&&turn.dialogue)lines.push({kind:'speak',speaker:turn.speaker||'',text:turn.dialogue,done:true});
return lines;
}
/* ---- 中途选项：某句台词的 actions 里调了 giveOptions 时，播到那句先弹出选项等玩家选；
   选完继续播本回合剩下的台词（不进下一回合）。aiMidChoiceCb 存的就是“选完要做的事”
   （记下选择、继续播台词），aiChoose / 自由输入在它存在时先走它，不直接开新回合。
   回标题/回溯/开新回合时要把它清掉，不然旧回调会在新回合里误响。 */
var aiMidChoiceCb=null;
function aiShowTurn(turn,done,ctx){
var lines=aiFilterGoneLines(aiTurnLines(turn).slice()); /* 续档/回溯重播也过同一套过滤，旧记录里消失角色的行不重播 */
if(!lines.length){if(done)done();return}
var chs=aiEl('chs');if(chs)chs.classList.remove('on');
aiSyncPotionBtn(); /* 选完选项开始生成：选项层已收，药水随之变灰 */
var free=aiEl('aiFree');if(free)free.classList.add('on'); /* 台词出来时输入行回到对话框上方 */
aiShowMenu(); /* 正常模式的菜单栏也回来：台词出现时和剧本模式一样显示 */
aiSyncPotionBtn(); /* m13：状态变了，同步一次药水按钮 */
var fast=aiSkipTurn;aiSkipTurn=false;aiFFOn=!!fast; /* 快进只管本回合：进回合时接管，播完就清掉 */
var i=0;
(function next(){
if(i>=lines.length){aiFFOn=false;aiSkipTurn=false;aiSyncSkipBtn();if(done)done();return}
var ln=lines[i++];
/* 台词级 actions：播到这句先执行它的 actions 再打字（换场景/立绘/音乐/给道具立即生效，
   CG 生成失败只记、不弹窗不卡回合——runActions 内部已经 catch 成 {ok:false}）。
   没有 ctx 时（回溯/续档重播）不执行：状态已经在快照/存档里，别重复加好感、重复给道具。
   结果进 turn._plotResults（映射后，不带图 url）和 turn._lineResults（只含台词级那份，
   播完给剧情记录打补丁用）。 */
function playLine(){
var _B=aiBridge(); /* 说话那边的立绘亮着、另一边压暗；旁白时两边都亮回来 */
if(_B&&_B.dimSpeaker)_B.dimSpeaker(ln.kind==='speak'?ln.speaker:'');
var pages=[ln.text]; /* 整条一页打完：一条就是一条、不按字数分页；单条太长时靠框内换行 + 打字自动滚动显示完（旧存档的长句也一样整条显示） */
var pi=0;
(function nextPage(){
if(pi>=pages.length){next();return}
/* CG 排队：整句没播完（或这句还没说完、done=false）别弹 CG，等整句播完
   （最后一页 + ln.done）再淡入，不然图会在句子中途跳出来打断阅读。 */
aiCGHold=!(ln.done&&pi>=pages.length-1);
aiType(pages[pi++],aiLineName(ln.speaker),nextPage,fast);
})();
}
if(ln.actions&&ln.actions.length&&ctx&&typeof AI_ENGINE!=='undefined'&&AI_ENGINE.runActions){
AI_ENGINE.runActions({actions:ln.actions},ctx).then(function(results){
if(!turn._lineResults)turn._lineResults=[];
if(!turn._plotResults)turn._plotResults=[];
(results||[]).forEach(function(r){var m=aiMapPlotResult(r);turn._lineResults.push(m);turn._plotResults.push(m)});
if((results||[]).some(function(r){return r.tool==='generateCG'&&!r.ok}))turn._cgFail=true;
/* 中途选项：这句台词的 actions 里有给成功的 giveOptions → 先弹出选项，玩家选完再继续播本回合剩下的台词。
   选完不是进下一回合，只是接着往下演；选了什么记进 turn._midChoices（剧情记录 + 下回合上下文用）。
   快进到这里必须停下来等玩家选，不然选项一闪而过；选完后按正常速度继续（不再快进）。 */
var _mid=null;
(results||[]).forEach(function(r){if(r&&r.tool==='giveOptions'&&r.ok&&r.options&&r.options.length)_mid=r.options});
if(_mid){
if(!turn._midChoices)turn._midChoices=[];
turn._midChoices.push({options:_mid.slice(),picked:null});
aiFFOn=false;aiSkipTurn=false;
if(aiFFTimer){clearTimeout(aiFFTimer);aiFFTimer=null}aiFFCb=null;aiSyncSkipBtn();
aiMidChoiceCb=function(picked){
var _m=turn._midChoices[turn._midChoices.length-1];if(_m)_m.picked=picked;
if(!AIS.midChoices)AIS.midChoices=[];
AIS.midChoices.push({turn:AIS.turn,choice:picked});
if(AIS.midChoices.length>20)AIS.midChoices.shift();
aiSave();
playLine();
};
aiShowOptions(_mid);
return;
}
playLine();
}).catch(function(){playLine()});
}else playLine();
})();
}
/* ---- 选项 ---- */
/* 底栏常驻：出选项时菜单栏（#menu）和自由输入行（#aiFree）不再收起来，
   选项层 #chs 在 CSS 里只占舞台上半部分（bottom 留出底栏 + 对话框的高度），
   所以选项不会压住底栏；z-index 上 #qm 也提到了 #chs 之上，☰ 快捷菜单照常用。
   选项里的「自由输入…」会把输入框聚焦，方便直接打字。 */
function aiShowOptions(options){
var box=aiEl('chs');box.innerHTML='';
/* 图层兜底：把选项层移到舞台的最后一个子元素。舞台本身有 transform（缩放/横置），
   会新建层叠上下文，z-index 只在舞台内部比大小；同层里后出现的元素天然压住先出现的。
   再配合 CSS 里 #chs z-index 36 + 近乎不透明的底（.92），对话框透不出来；
   底栏（#menu/#aiFree）在 #chs 的 bottom 留白之外，不会被盖住。 */
var stage=aiEl('stage');if(stage&&box)stage.appendChild(box);
box.classList.toggle('many',options.length>=4); /* m3：4 个选项 + 自由输入共 5 个按钮时用两列网格，之前只 remove、永远加不上 */
aiShowMenu(); /* 底栏常驻：出选项时菜单栏和输入行都留着，不再收起来 */
aiSyncPotionBtn(); /* m13：状态变了，同步一次药水按钮 */
options.forEach(function(t,i){
var b=document.createElement('button');b.className='ch';b.textContent=t;b.dataset.n=i+1;
b.onclick=function(e){e.stopPropagation();box.classList.remove('on');aiChoose(t)};
box.appendChild(b);
});
/* 自由输入：输入行就在选项正下面（出选项时才显示），不再单放一个按钮 */
box.classList.add('on');
aiSyncPotionBtn(); /* 选项出来了，药水才亮回来（上面的同步在 add('on') 之前，门禁还是关的） */
}
/* ---- 正常模式的菜单按钮在 AI 模式里也要留着 ----
   之前 AI 模式从来没给 #menu 加过 .on（剧本推进在 AI 模式下停用，ai-ui 又
   没接过它），12 个正常按钮——好感/日志/自动/快进/回溯/存档/读档/成就/
   设置/隐藏/标题/☰——在 AI 模式里全都不见了，只剩 aiFree 那一排。
   修法：进 AI 模式就把菜单栏点亮，生成剧情、播台词、出选项时都留着（底栏常驻），
   和剧本模式一样；
   剧本那套接线里能在 AI 模式用的（好感/设置/标题/☰）原样留着，
   不能用的（日志/存档/读档/成就/回溯/自动/快进/隐藏）换成 AI 版行为，
   快捷菜单里的快存/快读/备份也一样。回标题、打结局时把接线还给剧本模式，
   免得回剧本模式后菜单还跑 AI 的逻辑。 */
var aiAuto=false, aiSkipTurn=false, aiHidden=false, aiMenuWired=false, aiMenuOrig={};
function aiShowMenu(){if(window.XYL_AI_MODE&&AIS&&!AIS.ended){var m=aiEl('menu');if(m)m.classList.add('on')}}
function aiHideMenu(){var m=aiEl('menu');if(m)m.classList.remove('on')}
function aiUnhide(){
/* 恢复只调引擎 setHidden(false)：菜单/输入行/徽章/药水/隐藏按钮的 visibility 都由它管，
   这里不再各写一份，免得两边改漏一个。 */
var B=aiBridge();if(B.setHidden)B.setHidden(false);
aiHidden=false;
}
/* 引擎 setHidden 的同步钩子：H 键 / 键盘恢复 / 舞台点击都走引擎，aiHidden 靠这里跟着变，
   否则 AI 舞台点击还以为藏着，会把恢复后的第一次推进吞掉。（挂在文件末尾接线块里，顶层直接写会在无 window 的 vm 测试里炸） */
function aiExportSave(){
var st=AIS||aiLoad(); /* 在标题/设置里导出时内存里没有 AIS，改读本机已存的存档 */
if(!st){aiToast('没有 AI 存档可以导出',1);return}
var blob=new Blob([JSON.stringify({v:1,time:Date.now(),state:st},null,2)],{type:'application/json;charset=utf-8'});
var a=document.createElement('a');a.href=URL.createObjectURL(blob);
a.download='AI存档-第'+(st.turn||0)+'回合.json';a.style.display='none';document.body.appendChild(a);a.click();setTimeout(function(){if(a.parentNode)a.parentNode.removeChild(a)},0);
setTimeout(function(){URL.revokeObjectURL(a.href)},5000);
aiToast('AI 存档已导出');
}
function aiWireMenu(){
if(aiMenuWired)return;aiMenuWired=true;
var save=function(id){var e=aiEl(id);if(e&&!(id in aiMenuOrig))aiMenuOrig[id]=e.onclick};
var set=function(id,fn){var e=aiEl(id);if(!e)return;save(id);e.onclick=function(ev){if(ev)ev.stopPropagation();fn.call(e,ev)}};
/* 日志：剧本的对话日志在 AI 模式里是空的，AI 版是剧情记录 */
set('mLog',function(){aiPlotOpen()});
/* 自动：打字机自动播完每句（选项还是玩家自己选，不替玩家选）；
   开着时正在等的这句也按句长自动往下播，关掉就停住等点。 */
set('mAuto',function(){aiSetAuto(!aiAuto);aiToast(aiAuto?'自动播放：开（台词自动往下播，选项还是你选）':'自动播放：关（每句等你点一下再往下播）')});
/* 快进：本回合加速播放（打字变快、句间自动进下一句），播完本回合自动关掉；
   再点一次就取消，回到正常速度。自动播放开关的状态不动，快进只是临时加速。
   亮灭只走 aiSetSkip（状态与 class 同源），别在这里直接碰 class。 */
set('mSkip',function(){
if(aiFFOn||aiSkipTurn||aiFFTimer){aiSetSkip(false);aiToast('快进已取消，恢复正常速度')}
else{aiSetSkip(true);aiToast('快进：本回合加速播放')}});
/* 回溯：真回退到之前某回合，好感/场景/立绘/音乐/道具都还原，未来的剧情作废，AI 也不再记得 */
set('mRw',function(){aiBacktrackOpen()});
/* 存档/读档：走 AI 存档，不走剧本的存档槽 */
set('mSave',function(){aiOpenSlots('save')});
set('mLoad',function(){aiOpenSlots('load')});
/* 成就：打开成就面板并切到 AI 模式页签（剧本成就列表在 AI 模式里不对） */
set('mAch',function(){var B=aiBridge();if(B.openScr)B.openScr('achp');var t=document.querySelector('#achTabs button[data-t="ai"]');if(t)t.click();setTimeout(aiRenderAch,50)});
/* 隐藏：和舞台常驻按钮 / H 键同一套行为（引擎 setHidden：对话框不藏，只藏其余 UI，
   恢复那一下不翻页）；aiHidden 由 _syncHidden 同步，这里不用再手动写。 */
set('mHide',function(){var B=aiBridge();if(B.setHidden)B.setHidden(true)});
/* 标题：走 aiToTitle（会先把菜单接线还给剧本模式） */
set('mTitle',function(){aiConfirmToTitle()});
/* 手机：打开手机消息历史（sendPhoneMessage 发来的短信都在这里；快捷菜单里的「手机」也是点这个按钮） */
set('mPhone',function(){aiPhoneOpen()});
/* 约定：打开约定列表（setPromise 立的约定都在这里；每条能取消） */
set('mPromise',function(){aiPromiseOpen()});
/* 好感/设置/☰ 不动：剧本的接线在 AI 模式里本来就能用（好感读 V.aff，设置里有 AI 设置页签）。 */
/* 快捷菜单（☰）里的快存/快读/备份：剧本版读写的是剧本存档，AI 模式里换成 AI 存档。 */
[['qs','[data-f="qs"]'],['ql','[data-f="ql"]'],['exFile','[data-q="exFile"]']].forEach(function(pair){
var b=document.querySelector('#qm '+pair[1]);if(!b)return;
var key='qm:'+pair[0];if(!(key in aiMenuOrig))aiMenuOrig[key]=b.onclick;
b.onclick=function(e){e.stopPropagation();var q=aiEl('qm');if(q)q.classList.remove('on');
if(pair[0]==='qs'){aiSave();aiToast('AI 快速存档完成')}
else if(pair[0]==='ql'){if(aiLoad())aiContinueSaved();else aiToast('没有 AI 存档',1)}
else aiExportSave();
};
});
}
function aiUnwireMenu(){
if(!aiMenuWired)return;aiMenuWired=false;
aiUnhide(); /* 打结局/回标题：隐藏状态也清掉，只清 aiHidden 不够，引擎 hidden 还会留着 */
Object.keys(aiMenuOrig).forEach(function(k){
if(k.indexOf('qm:')===0){var sel=k==='qm:qs'?'#qm [data-f="qs"]':k==='qm:ql'?'#qm [data-f="ql"]':'#qm [data-q="exFile"]';var b=document.querySelector(sel);if(b)b.onclick=aiMenuOrig[k]}
else{var e=aiEl(k);if(e)e.onclick=aiMenuOrig[k]}
});
aiMenuOrig={};aiAuto=false;aiSkipTurn=false;aiHidden=false;aiFFOn=false;aiFastLine=false;
if(aiFFTimer){clearTimeout(aiFFTimer);aiFFTimer=null}aiFFCb=null;
var a=aiEl('mAuto');if(a)a.classList.remove('act');
aiSyncSkipBtn(); /* 快进按钮也按状态同步（这时快进状态已全清，灯灭） */
}
/* ---- 回合主流程 ----
   卡住的三个根因都堵在这里：
   (1) 点舞台跳过打字会丢回调（aiDoneCb 已修）；
   (2) AI 只填了 ending 字段、没调 endGame 工具时，旧代码直接 return，既不出选项也不出结局；
   (3) busy 在同步抛错 / API 长时间没回时永远不清除，之后点什么都被 aiChoose 拦住。
   现在：busy 只在配置就绪后才置位，同步抛错当场清 busy 并出「重试」；API 超过
   AI_TURN_TIMEOUT_MS 没回就当超时，清 busy 并出「重试」；ending 字段兜底打出结局。 */
var AI_TURN_TIMEOUT_MS=90000, aiTurnTimer=null, aiTurnGen=0; /* M1：回合代号，每次 aiDoTurn +1，迟到的旧响应凭代号丢弃 */
function aiClearTurnTimer(){if(aiTurnTimer){clearTimeout(aiTurnTimer);aiTurnTimer=null}}
function aiDoTurn(playerAction,retry){
if(!AIS||AIS.ended||AIS.busy)return;
if(!aiCfgHasText()){aiToast('先在设置 › AI 设置里填文字 API 的 Key / Base / 模型',1);aiOpenSettingsAI();return}
AIS.busy=true;
aiCGHide(); /* 新回合开始：上回合残留的 CG 生成/失败提示清掉，别一直挂着 */
aiSnapTake(); /* 每回合开局前留快照，回溯就靠它还原 */
aiMidChoiceCb=null; /* 新回合开始：上一回合残留的中途选项回调作废 */
var gen=++aiTurnGen; /* M1：本回合的代号；超时/成功/失败回调先核对代号，过期直接丢弃 */
var prevState={scene:AIS.scene,bg:AIS.bg,bgm:AIS.bgm,weather:AIS.weather||'clear',time:AIS.time||'noon'}; /* 剧情记录用：回合前后场景/背景/音乐/天气时间变了没有 */
var affDeltas=[],cgList=[]; /* 剧情记录用：本回合的好感变化和生成的 CG（整个 aiDoTurn 共用） */
var ctx=null; /* 回合上下文：第一个 .then 里建（runActions 用），第二个 .then 里传给 aiShowTurn（台词级 actions 用），必须在 aiDoTurn 这一层声明 */
var chs=aiEl('chs');if(chs)chs.classList.remove('on');
aiSyncPotionBtn(); /* 选完选项开始生成：选项层已收，药水随之变灰 */
aiEl('tx').textContent='AI 正在写剧情…';aiEl('nm').textContent='';aiEl('box').classList.add('on');
aiShowMenu(); /* 写剧情时菜单栏也留着，和剧本模式一样 */
var _fr=aiEl('aiFree');if(_fr)_fr.classList.add('on'); /* 底栏常驻：生成时输入行也留着 */
aiClearTurnTimer();
aiTurnTimer=setTimeout(function(){
if(gen!==aiTurnGen||!AIS||!AIS.busy)return; /* M1：已经开了新回合（点了重试），这个超时不算数 */
AIS.busy=false;
aiClearTurnTimer();
aiEl('tx').textContent='AI 写剧情超时了（超过 '+Math.round(AI_TURN_TIMEOUT_MS/1000)+' 秒没回），点「重试」再试一次。';
aiEl('nm').textContent='';aiEl('box').classList.add('on');
aiShowOptions(['重试','回到标题']);
},AI_TURN_TIMEOUT_MS);
var cfg,sys,msgs;
try{
cfg=aiCfgGet('text');
sys=AI_ENGINE.buildSystemPrompt(AIS&&AIS.villain, AIS); /* 反派线：系统提示词拼反派段，正常线一个字都不提；带上 AIS 是为了扮演模式覆盖段 */
msgs=[{role:'system',content:sys}];
(AIS.history||[]).slice(-6).forEach(function(h){
/* m18：只发精简版历史（台词+选项），不发完整 turnObj（含 actions、CG prompt、_plotResults 里的 base64 图） */
msgs.push({role:'user',content:h.playerAction||'（继续）'});
msgs.push({role:'assistant',content:AI_ENGINE.historyAssistant(h)}); /* 带 actions/scene/memo 的完整格式，和系统提示词一致，模型才会继续调工具 */
});
msgs.push({role:'user',content:AI_ENGINE.buildAiContext(AIS,playerAction)});
}catch(e){
AIS.busy=false;aiClearTurnTimer();
aiEl('tx').textContent='AI 出错了：'+String(e&&e.message||e)+'，点「重试」再试一次。';
aiEl('nm').textContent='';aiEl('box').classList.add('on');
aiShowOptions(['重试','回到标题']);
return;
}
/* 开发者一次性开关「下一回合强制生成 CG」不在这里清：请求拼好时就清掉的话，回合一旦失败/超时，
   重试时指令已经没了、白设置了。改成 CG 真正开始生成时才清（见下面 ctx.onCGStart），生成完就恢复未设置 */
AI_ENGINE.callText(msgs,cfg).then(function(raw){
if(gen!==aiTurnGen)throw new Error('__stale__'); /* M1：迟到的旧响应，到这里就作废，别再修复重试 */
var parsed=AI_ENGINE.parseTurn(raw);
if(parsed.error){
/* 修复重试一次：告诉 AI 上次输出的毛病，只重出 JSON */
var fix=[{role:'system',content:sys},{role:'user',content:'你上一条输出解析失败：'+parsed.error+'。请只输出一个严格 JSON 对象，不要加任何其他文字、不要用 markdown 代码块。'+AI_ENGINE.buildAiContext(AIS,playerAction)}];
return AI_ENGINE.callText(fix,cfg).then(function(raw2){
var p2=AI_ENGINE.parseTurn(raw2);
if(p2.error)throw new Error(p2.error);
return p2;
});
}
if(parsed.error)throw new Error(parsed.error);
return parsed;
}).then(function(parsed){
if(gen!==aiTurnGen)return; /* M1：旧回合的解析结果来了，新回合已经在跑，直接丢弃，别动 busy/选项 */
aiClearTurnTimer();
var turn=parsed.turn;
if(parsed.warns&&parsed.warns.length)aiToast(parsed.warns[0],1);
ctx={bridge:aiBridge(),state:AIS,
turnNo:(AIS.turn||0)+1, /* 正在打的回合号：runActions 跑在 AIS.turn+1 之前，播台词时 AIS.turn 已+1，giveItem/变性记录都按这个号算，不按 state.turn */
_cgForced:(function(){try{return !!JSON.parse(localStorage.getItem('xyl_ai_dev')||'{}').forceCG}catch(e){return false}})(), /* 本回合是开发者强制生成 CG：runActions 里弹窗间隔规则对它豁免、复用旧图也要弹 */
onAffection:function(id,d,nv){
affDeltas.push({id:id,delta:d,now:nv});
if(d>0)aiToast('♥ '+(CHARACTERS[id]?CHARACTERS[id].name:id)+'的好感度 +'+d);
else if(d<0)aiToast('♥ '+(CHARACTERS[id]?CHARACTERS[id].name:id)+'的好感度 '+d);
var B=aiBridge();if(B.sfx)B.sfx(d>0?'heart':'down');
if(id!=='cyj')aiSyncAffToBridge();
if(AI_ROMANCE.indexOf(id)>=0&&nv>=50)aiAchUnlock('ai_heart'); /* 心动：任意一位可攻略角色好感到 50，不只常一江 */
},
onImage:function(url,prompt,moment){
aiCGHide(); /* 图到了：生成提示收掉，再弹大图 */
if(cgList.some(function(c){return c.url===url}))return; /* 同一张图只记一次：回合级 + 台词级重复调用时复用的那次不进这里，万一漏网也拦住 */
cgList.push({url:url,moment:moment||''});
aiAddCG(url,prompt,moment);
aiQueueCGShow(url,'AI 生成 · '+moment); /* 打字中途到的图等当前句播完再淡入展示 */
},
onCGStart:function(moment,prompt){aiCGStart(moment,prompt,this); /* 强制 CG 一次性开关：真的开始生成了才算用掉并恢复未设置（顺带刷新开发者面板按钮）；没生成出来（回合失败、AI 没调）就留着，下一回合继续强制 */ try{var _dvF=JSON.parse(localStorage.getItem('xyl_ai_dev')||'{}');if(_dvF.forceCG){_dvF.forceCG=false;localStorage.setItem('xyl_ai_dev',JSON.stringify(_dvF));aiDevSyncSwitches()}}catch(e){} },
onCGDone:function(){aiCGHide()},
onCGFail:function(moment,err){aiCGFail(moment,err)},
findCG:function(prompt,moment){ /* 跨回合复用：同一画面（prompt 或 moment 相同）之前生成过就返回那张的 url */
var norm=function(s){return String(s||'').replace(/\s+/g,' ').trim().toLowerCase().slice(0,120)};
var pk=norm(prompt),mk=norm(moment);
var pool=aiCGSession.concat(aiGet(AI_CG_KEY,[]));
for(var i=0;i<pool.length;i++){var c=pool[i];if(!c||!c.url)continue;
if(pk&&norm(c.prompt)===pk)return {url:c.url,moment:c.moment||''};
if(mk&&norm(c.moment)===mk)return {url:c.url,moment:c.moment||''}}
return null;
},
showCG:function(u,cap){aiShowCG(u,cap)},
requestItemImage:function(it,p){aiItemImage(it,p)},
onItem:function(it){aiOnItem(it)},
onItemShow:function(it){aiShowItem(it)},
onPhoneMessage:function(m){aiPhoneShow(m)}, /* 短信：弹手机界面（历史已在 callTool 里记进 state.phoneMsgs） */
onChapter:function(t,n){aiChapterShow(t,n)}, /* 章节卡：全屏标题卡，点一下继续 */
unlockAchievement:function(id){ /* AI 解锁成就：已解锁过的返回 already（不重复记、不占次数）；程序自动解锁不走这里 */
var g=aiAchGet();if(g[id])return {ok:true,already:true};aiAchUnlock(id);return {ok:true,already:false}},
endGame:function(eid,ep){aiEndGame(eid,ep)}
};
/* 扮演模式：AI 若把主角本人的台词写成他自己的代号（speaker=所扮角色），统一改成 P——他就是玩家，
   显示名字走 AIS.pn、上台走 player 槽位，也免得上台兜底把"本人"当 NPC 补上台。 */
if(AIS.roleplay&&turn.lines)turn.lines.forEach(function(l){if(l&&l.kind==='speak'&&l.speaker&&(typeof aiBaseId==='function'?aiBaseId(l.speaker):l.speaker)===AIS.roleplay)l.speaker='P'});
/* 已锁消失的角色完全不出现：他说的行丢掉，旁白/他人台词里提到他全名的行也整行丢掉
   （以前旁白提名不丢，是四路漏人的一路）。选项、memo 里提名的同样清掉，免得名字从选项和长期记忆里冒出来。 */
if(turn&&Array.isArray(turn.lines))turn.lines=aiFilterGoneLines(turn.lines);
if(turn&&Array.isArray(turn.options)&&typeof aiGoneNameHit==='function')turn.options=turn.options.filter(function(o){return !aiGoneNameHit(AIS,o)});
if(turn&&turn.memo&&typeof aiGoneNameHit==='function'&&aiGoneNameHit(AIS,turn.memo))turn.memo=''; /* memo 提名就清空，后面用台词自动凑一句 */
/* 说话人上台兜底：小模型长提示词下常漏调 switchSprite，台词播了人却不在台上。
   遍历本回合 lines 里所有 kind=speak 的说话人（旁白不占台，玩家 P 是视角人物不上台），
   凡是不在台上（aiSlotOf 查不到）且本回合 actions 里没有对他的 switchSprite 的，
   就自动补一个 switchSprite（表情 nrm，不写 position，走工具里同一套空边/顶掉先上的规则）。
   AI 自己调了的不要重复补；补的调用直接进 turn.actions，和 AI 的调用走同一条执行/记录路。 */
if(turn&&Array.isArray(turn.lines)){
if(!Array.isArray(turn.actions))turn.actions=[];
var _swSet={};
turn.actions.forEach(function(a){if(a&&a.name==='switchSprite'&&a.args&&a.args.id)_swSet[(typeof aiBaseId==='function'?aiBaseId(a.args.id):a.args.id)]=1});
/* 台词自带 actions 里的 switchSprite 也算 AI 自己调过了（它们在播到那条台词时才执行，不能再补一个抢在前面） */
turn.lines.forEach(function(l){if(l&&Array.isArray(l.actions))l.actions.forEach(function(a){if(a&&a.name==='switchSprite'&&a.args&&a.args.id)_swSet[(typeof aiBaseId==='function'?aiBaseId(a.args.id):a.args.id)]=1})});
var _seenSpk={},_lastTxt={};
turn.lines.forEach(function(l){if(l&&l.kind==='speak'&&l.speaker)_lastTxt[l.speaker==='C'?'cyj':(l.speaker==='P'?'player':l.speaker)]=String(l.text||'')});
/* 按台词里的字眼粗略猜表情：AI 漏调 switchSprite 时，至少让立绘有点情绪，不是永远 nrm */
function _guessExpr(t){
if(/哭|泪|呜|抽泣|鼻子一酸/.test(t))return 'cry';
if(/生气|哼|够了|闭嘴|可恶|！！|滚/.test(t))return 'ann';
if(/无语|烦|啧|行行行|切[。！…]/.test(t))return 'irr';
if(/嫌弃|才不要|少来|恶心/.test(t))return 'dis';
if(/脸红|耳尖|害羞|不好意思|别过脸|谢……|……谢/.test(t))return 'shy';
if(/！？|？！|诶|咦|居然|竟然|什么！/.test(t))return 'sur';
if(/哈哈|嘻|开心|太好了|耶|～|笑/.test(t))return 'hap';
return 'nrm'}
var _anySw=Object.keys(_swSet).length>0;
turn.lines.forEach(function(l){
if(!l||l.kind!=='speak'||!l.speaker)return;
var sp=l.speaker==='C'?'cyj':(l.speaker==='P'?'player':l.speaker);
if(sp==='player'||_seenSpk[sp])return;_seenSpk[sp]=1;
var base=(typeof aiBaseId==='function'?aiBaseId(sp):sp);
if(_swSet[base])return;
var _g=_guessExpr(_lastTxt[sp]||'');
if(typeof aiSlotOf==='function'&&aiSlotOf(AIS,base)){
/* 已在台上：AI 一个 switchSprite 都没调时，只在猜到明确情绪才换表情，不改位置 */
if(!_anySw&&_g!=='nrm')turn.actions.push({name:'switchSprite',args:{id:base,expression:_g}});
return}
turn.actions.push({name:'switchSprite',args:{id:base,expression:_g}});
_swSet[base]=1;
});
/* 开局回合：AI 一个 switchSprite 都没调、台上又没人 → 把【开局】里的在场角色请上台（最多两位，一左一右） */
if((AIS.turn||0)===0&&!Object.keys(_swSet).length&&AIS.openingObj&&Array.isArray(AIS.openingObj.chars)){
AIS.openingObj.chars.filter(function(c){return c!=='msh'&&CHARACTERS[c]&&CHARACTERS[c].sprite&&c!=='player'}).slice(0,2).forEach(function(c,k){ /* 反派线开局：郑老师、刘老师也能自动上台（🐴不在开局在场里，AI 后面回合再让她出场） */
turn.actions.push({name:'switchSprite',args:{id:c,expression:'nrm',position:k===0?'left':'right'}})})}
}
return AI_ENGINE.runActions(turn,ctx).then(function(results){
var imgFail=results.some(function(r){return r.tool==='generateCG'&&!r.ok});
turn._cgFail=imgFail; /* CG 失败只记进剧情记录，不弹窗、不卡回合 */
/* M2：_plotResults 只留小字段（aiMapPlotResult），CG 的 url（可能是 1~2MB 的 base64）
   绝不能进 history——否则下一回合会把它当上下文发给文字 API，还会撑爆存档 */
turn._plotResults=results.map(aiMapPlotResult);
return turn;
});
}).then(function(turn){
AIS.turn=(AIS.turn||0)+1;
aiAdvanceClock(turn,prevState.time); /* 时间不再自动走；本回合 setWeather 改了时间就跟它走，其余由 AI 用 setTime 决定 */
AIS.scene=(turn.scene&&!(typeof aiGoneNameHit==='function'&&aiGoneNameHit(AIS,turn.scene)))?turn.scene:AIS.scene; /* 场景名里提消失角色就不换场景名 */
/* 目标结局：AI 每回合可以在输出里带 endingPlan（6 个 AI 结局 id 之一）；改了就记一笔（剧情记录 + 近期事件）。 */
var _planChanged=null;
if(turn.endingPlan&&AI_ENDINGS[turn.endingPlan]&&turn.endingPlan!==AIS.endingPlan){_planChanged={from:AIS.endingPlan||null,to:turn.endingPlan};AIS.endingPlan=turn.endingPlan}
var entry={turn:AIS.turn,speaker:turn.speaker||'',dialogue:turn.dialogue||'',narration:turn.narration||'',lines:turn.lines||[],turnObj:turn,playerAction:playerAction,scene:AIS.scene};
AIS.history.push(entry);
if(AIS.history.length>40)AIS.history.shift();
var line='第'+AIS.turn+'回合（'+AIS.scene+'）：'+(turn.lines||[]).map(function(l){return l.kind==='narrate'?'（旁白）'+l.text:((l.speaker==='cyj'||l.speaker==='C')?'常一江':l.speaker==='player'||l.speaker==='P'?'玩家':((typeof AI_ENGINE!=='undefined'&&AI_ENGINE.nameOf)?AI_ENGINE.nameOf(l.speaker):(CHARACTERS[l.speaker]?CHARACTERS[l.speaker].name:l.speaker)))+'：'+l.text}).join(' / ');
AIS.summary=((AIS.summary?AIS.summary+' ':'')+line).slice(-900);
/* 长期记忆：AI 自己写的 memo 优先，没写就用台词自动凑一句；全部保留（最多 80 条），喂给 AI 时再按预算压缩 */
if(!Array.isArray(AIS.memos))AIS.memos=[];
entry.memo=turn.memo||'';
AIS.memos.push({t:AIS.turn,m:turn.memo||AI_ENGINE.autoMemo(turn,playerAction),a:/^开局：/.test(playerAction||'')?'':String(playerAction||'').replace(/^玩家选了：/,'').slice(0,40)});
while(AIS.memos.length>80)AIS.memos.shift();
(turn.actions||[]).forEach(function(a){
if(a&&a.name==='switchSprite'&&a.args&&a.args.id&&a.args.id!=='cyj'){var _mid=(typeof aiResolveId==='function')?aiResolveId(a.args.id):a.args.id;if(!(typeof aiIsGone==='function'&&aiIsGone(AIS,_mid)))AIS.met[_mid]=1} /* 被锁拦下的上台不算登场（以前误记 met，消失的人还能被立约/发短信引用） */
});
(turn.lines||[]).forEach(function(l){if(l&&l.kind==='speak'&&l.speaker&&l.speaker!=='cyj'&&l.speaker!=='player'&&l.speaker!=='C'&&l.speaker!=='P'){var _msp=(typeof aiResolveId==='function')?aiResolveId(l.speaker):l.speaker;if(!(typeof aiIsGone==='function'&&aiIsGone(AIS,_msp)))AIS.met[_msp]=1}}); /* 开口说过话的也算登场 */
if(Object.keys(AIS.met||{}).length>=3)aiAchUnlock('ai_3char');
AIS.options=(turn.options&&turn.options.length)?turn.options.slice():AIS.options; /* M8：先记选项再存档，不然这次存档里还是没有 */
AIS.busy=false; /* 先清 busy 再存档，不然存档里记着 busy=true，续档后回溯会被拦住 */
aiSave();
AIS.backtrackNote=null; /* 回溯提示只喂给 AI 一次，本回合用完就清掉 */
/* 剧情记录：把这一回合完整记下来（逐句台词、玩家选择、好感、场景变化、CG、结局） */
(function(){
var changes=[],notes=[]; /* notes：值得记的事（aiPlotChangeFor 的一行：约定/时间/新成就/道具/标记），
   和 changes 一起算，但 changes 存前删掉、只进开发者日志和近期事件，notes 留在条目里给剧情记录面板看 */
if(AIS.scene!==prevState.scene)changes.push('场景：'+prevState.scene+' → '+AIS.scene);
if(AIS.bg!==prevState.bg)changes.push('背景：'+AIS.bg);
if(AIS.bgm!==prevState.bgm)changes.push('音乐：'+AIS.bgm);
if((AIS.weather||'clear')!==prevState.weather)changes.push('天气：'+aiWxName(prevState.weather)+' → '+aiWxName(AIS.weather||'clear'));
if((AIS.time||'noon')!==prevState.time)changes.push('时间：'+aiWxName(prevState.time)+' → '+aiWxName(AIS.time||'noon'));
(turn._plotResults||[]).forEach(function(r){
if(!r||!r.ok)return;
if(r.tool==='switchSprite')changes.push('立绘：'+aiLineName(r.id)+'（'+r.expression+'）');
if(r.tool==='switchSprite'&&r.replaced)changes.push('立绘：'+aiLineName(r.replaced)+' 下场（被 '+aiLineName(r.id)+' 顶掉）');
if(r.tool==='hideSprite')changes.push('立绘撤下：'+aiLineName(r.id));
if(r.tool==='giveItem'&&r.item)changes.push('获得道具：'+r.item.name);
if(r.tool==='giveUsableItem'&&r.item)changes.push('获得能使用的道具：'+r.item.name);
var _nc=aiPlotChangeFor(r);if(_nc){changes.push(_nc);if(notes.indexOf(_nc)<0)notes.push(_nc)}
});
if(_planChanged)changes.push('目标结局：'+(_planChanged.from?(AI_ENDINGS[_planChanged.from]?AI_ENDINGS[_planChanged.from].n:_planChanged.from):'未定')+' → '+AI_ENDINGS[_planChanged.to].n);
if(turn.ending&&AIS.endingPlan&&turn.ending.endingId!==AIS.endingPlan)changes.push('结局与目标结局不一致：目标是《'+AI_ENDINGS[AIS.endingPlan].n+'》，实际打出《'+(AI_ENDINGS[turn.ending.endingId]?AI_ENDINGS[turn.ending.endingId].n:turn.ending.endingId)+'》');
aiPlotRecord({turn:AIS.turn,time:Date.now(),playerAction:playerAction,scene:AIS.scene,bg:AIS.bg,bgm:AIS.bgm,
lines:JSON.parse(JSON.stringify(turn.lines||[])),options:turn.options||[],aff:affDeltas,cg:cgList.map(function(c){return {moment:c.moment||''}}),cgFail:!!turn._cgFail,changes:changes,notes:notes,
tools:(turn._plotResults||[]).map(aiToolSummary).filter(function(s){return !!s}),
_results:(turn._plotResults||[]).slice(), /* 原始结果进开发者调试日志（aiPlotRecord 里转存后从剧情条目去掉） */
ending:turn.ending?{id:turn.ending.endingId,epilogue:turn.ending.epilogue||''}:null});
AIS.lastToolCalls=((turn._plotResults||[]).map(aiToolSummary).filter(function(s){return !!s}));
})();
AIS.busy=false;
AIS.options=(turn.options&&turn.options.length)?turn.options.slice():AIS.options; /* M8：记住本回合的选项，读档后才能恢复 */
/* ending 兜底：AI 只填了 ending 字段、没调 endGame 工具时，直接打出结局，
   不能既不出选项也不出结局地晾在那。endGame 已由工具调过时再调一次也无害。 */
if(turn.ending){aiEndGame(turn.ending.endingId,turn.ending.epilogue||'');return}
aiShowTurn(turn,function(){
aiPatchPlotAfterLineActions(turn,prevState); /* 台词级 actions 播完了，把它们的变化补进剧情记录 */
if(AIS.time&&AIS.time!==AIS.timeSlot){AIS.timeSlot=AIS.time;aiSyncDateHud()} /* 台词级 actions 里 setWeather 改了时间，时钟跟上 */
aiSave(); /* 台词级 actions 改了画面/好感/背包，播完再存一次，不然重进会丢 */
if(AIS.turn===1)aiAchUnlock('ai_first');
if(AIS.turn>=10)aiAchUnlock('ai_10');
if(AIS.turn>=30)aiAchUnlock('ai_30');
var opts=(turn.options&&turn.options.length)?turn.options:['继续','（自由输入）'];
aiShowOptions(opts);
},ctx);
}).catch(function(e){
if(e&&e.message==='__stale__')return; /* M1：作废的旧响应，静默丢弃，别清新回合的 busy、别出重试 */
aiClearTurnTimer();
AIS.busy=false;
var msg=String(e&&e.message||e);
var cfgNow=null;try{cfgNow=aiCfgGet('text')}catch(err){}
var isModelErr=/model_not_found|不支持模型|model not found/i.test(msg);
/* 模型不存在（最常见：旧存档里还是 gpt-4o-mini，Agnes 上没有）：
   如果是 Agnes 的 Base，直接把生效的文字模型换成 agnes-3.0-flash，
   用户点「重试」就能继续，不用自己去设置里翻。 */
if(isModelErr&&cfgNow&&typeof aiBaseFamily==='function'&&aiBaseFamily(cfgNow.base)==='agnes'&&cfgNow.model!==AI_AGNES_TEXT){
var badModel=cfgNow.model;
try{aiCfgSet('text',{model:AI_AGNES_TEXT})}catch(err){}
aiToast('模型 '+badModel+' 在 Agnes 上没有，已自动换成 '+AI_AGNES_TEXT+'，点「重试」继续',1);
aiEl('tx').textContent='AI 出错了：'+msg+'。已经自动把文字模型换成了 '+AI_AGNES_TEXT+'，点「重试」继续；也可以点「去设置换模型」自己挑（设置里「从 API 拉取」能看到全部模型）。';
aiEl('nm').textContent='';aiEl('box').classList.add('on');
aiShowOptions(['重试','去设置换模型','回到标题']);
return;
}
aiEl('tx').textContent='AI 出错了：'+msg+(isModelErr?' 当前文字模型是 '+(cfgNow?cfgNow.model:'')+'，请去设置 › AI 设置里换一个这个 API 上有的模型（点「从 API 拉取」能看到全部模型），或点选项里的重试。':'。请检查设置 › AI 设置里的 Key / Base / 模型，或点选项里的重试。');
aiEl('nm').textContent='';aiEl('box').classList.add('on');
aiShowOptions(isModelErr?['去设置换模型','重试','回到标题']:['重试','回到标题']);
});
}
function aiChoose(text){
if(!AIS||AIS.busy)return;
/* 中途选项：正在等玩家选台词中间的选项 → 这次选择只记下来、继续播本回合剩下的台词，不进下一回合 */
if(aiMidChoiceCb){var _cb=aiMidChoiceCb;aiMidChoiceCb=null;_cb(text);return}
if(text==='回到标题'){aiToTitle();return}
if(text==='去设置换模型'){aiOpenSettingsAI();return}
if(text==='重试'){aiDoTurn(AIS.lastAction||'（继续）',true);return}
AIS.lastAction=text;
aiDoTurn(text,false);
}
/* ---- CG：生成、显示、收藏 ----
   M2：base64 图（1~2MB 一张）只放内存（aiCGSession），不进 localStorage，
   否则画廊和存档都会把 5MB 的 localStorage 撑爆、存档悄悄丢掉。
   http(s) 地址的图照常存 localStorage，下次打开还能看。 */
var aiCGSession=[];
function aiAddCG(url,prompt,moment){
var item={url:url,prompt:prompt,moment:moment||'',turn:AIS?AIS.turn:0,time:Date.now()};
if(String(url||'').indexOf('data:')===0){
if(aiCGSession.some(function(c){return c.url===url}))return; /* 同一张图只收一次 */
aiCGSession.push(item);aiToast('CG 已生成（本局内可看，base64 图不进本地存档）')}
else{var g=aiGet(AI_CG_KEY,[]);if(g.some(function(c){return c.url===url}))return;g.push(item);aiSet(AI_CG_KEY,g)}
if(AIS)AIS.cgCount=(AIS.cgCount||0)+1;
aiAchUnlock('ai_cg');
aiRenderGal();
}
function aiShowCG(url,caption){
var c=aiEl('cgv');
if(!c)return;
if(url.indexOf('cg_')===0){c.style.backgroundImage='url("'+aiAssetV('assets/cg/'+url+'.webp')+'")'}
else{c.style.backgroundImage='url("'+url+'")'}
c.classList.add('on'); /* 淡入 600ms 走 CSS 的 opacity 过渡 */
if(caption)aiToast(caption);
}
/* CG 中途到达先排队：onImage 在某句打字中途被叫到时，图先记进画廊（aiAddCG），
   全屏展示等当前句播完（aiDoneTyping）再淡入；不在打字时（已在等点/出选项）直接展示。
   但长句拆片时片间也在等点（aiWaiting、aiTyping 已 false），那还算同一句没播完，
   靠 aiCGHold 拦住：只有句末那片播完、hold 松开，排队的图才弹。
   一句里攒了多张只弹最后一张，前面的都在画廊里。 */
var aiCGShowQueue=[];
var aiCGHold=false; /* 长句拆成多片/多页时前面几片播完先攒着，等整句播完再弹 */
function aiQueueCGShow(url,caption){
if(aiTyping||aiCGHold){aiCGShowQueue.push({url:url,caption:caption||''});return}
aiShowCG(url,caption);
}
function aiFlushCGQueue(){
if(aiCGHold)return; /* 还在同一句的中间片：先攒着，等句末那片播完再弹 */
if(!aiCGShowQueue.length)return;
var q=aiCGShowQueue;aiCGShowQueue=[];
var last=q[q.length-1];
aiShowCG(last.url,last.caption);
}
/* ---- CG 生成状态：调图片接口期间在画面中央显示“正在生成 CG…”，别让用户干等以为卡住了 ----
   只在真调接口时亮：复用已生成的 CG 不走 onCGStart，不闪；失败显示原因 + 重试/继续，
   90 秒没回也算失败，别一直转。aiCGCtx 是当时那回合的 ctx，重试成功后图要走它的 onImage 入库。 */
var aiCGPending=null,aiCGTimer=null,aiCGCtx=null;
function aiCGShow(state,moment,err){
var el=aiEl('cgGen');if(!el)return;
el.classList.add('on');
el.classList.toggle('fail',state==='fail');
aiEl('cgGenTxt').textContent=state==='fail'?'CG 生成失败了':'正在生成 CG…';
aiEl('cgGenMoment').textContent=moment?('“'+moment+'”'):'';
aiEl('cgGenErr').textContent=err||'';
aiEl('cgGenBtns').style.display=state==='fail'?'':'none';
}
function aiCGHide(){var el=aiEl('cgGen');if(el)el.classList.remove('on');if(aiCGTimer){clearTimeout(aiCGTimer);aiCGTimer=null}aiCGPending=null;aiCGCtx=null}
function aiCGTimeout(){
if(aiCGTimer)clearTimeout(aiCGTimer);
aiCGTimer=setTimeout(function(){
if(!aiCGPending)return;
aiCGShow('fail',aiCGPending.moment,'生成超时（90 秒），图片接口一直没回。');
},90000);
}
function aiCGStart(moment,prompt,ctx){
aiCGPending={moment:moment||'',prompt:prompt||''};
if(ctx)aiCGCtx=ctx;
aiCGShow('busy',moment);
aiCGTimeout();
}
function aiCGFail(moment,err){
if(aiCGTimer){clearTimeout(aiCGTimer);aiCGTimer=null}
aiCGShow('fail',moment,err);
}
function aiCGRetry(){
var p=aiCGPending;if(!p||!p.prompt)return;
if(!aiCfgHasImage()){aiCGShow('fail',p.moment,'图片 API 未配置');return}
var cfg;try{cfg=aiCfgGet('img')}catch(e){aiCGShow('fail',p.moment,String(e&&e.message||e));return}
aiCGShow('busy',p.moment);
aiCGTimeout();
AI_ENGINE.callImage(p.prompt,cfg,aiCGCtx&&aiCGCtx.fetchFn).then(function(r){
if(!aiCGPending||aiCGPending.prompt!==p.prompt)return; /* 已被新一次生成取代 */
var c=aiCGCtx;aiCGHide();
if(c&&c.onImage)c.onImage(r.url,p.prompt,p.moment);
}).catch(function(e){
if(!aiCGPending||aiCGPending.prompt!==p.prompt)return;
aiCGShow('fail',p.moment,String(e&&e.message||e));
});
}
function aiRenderGal(){
var g=aiEl('aiGalGrid');if(!g)return;
var list=aiGet(AI_CG_KEY,[]);
var all=aiCGSession.slice().reverse().concat(list.slice().reverse()); /* 本局内存里的 base64 图在前，已存的在后 */
var seen={};all=all.filter(function(c){if(!c||!c.url||seen[c.url])return false;seen[c.url]=1;return true}); /* 画廊按 url 去重：同一张只显示一次（旧存档里已有的重复也拦住） */
g.innerHTML=all.length?'':'<p class="hint">还没有 AI 生成的 CG。AI 在关键剧情时刻会自动生成。</p>';
all.forEach(function(c){
var d=document.createElement('div');d.className='ai-cgc'; /* m4：AI 画廊用专属类名，别再和剧本鉴赏的 .cgc 共用 */
d.innerHTML='<div class="cgi"></div><b></b><span></span>';
d.querySelector('.cgi').style.backgroundImage='url("'+c.url+'")';
d.querySelector('b').textContent=c.moment||'AI CG';
d.querySelector('span').textContent='第 '+c.turn+' 回合';
d.onclick=function(e){e.stopPropagation();aiShowCG(c.url,c.moment||'')};
g.appendChild(d);
});
}
/* ---- 更新公告 ----
   数据在 js/data/announcements.js 的 AI_ANNOUNCEMENTS 里，每条 {id, title, date, items:[{img, caption}]}；
   img 放在 assets/announce/ 里，caption 是图下面配的一句话。想发公告时往数组里加一条就行，不用改代码。
   现在数组是空的，面板只显示“暂无公告”，等用户后期让推公告时再填内容。 */
function aiRenderAnnounce(){
var list=aiEl('aiAnnounceList');if(!list)return;
var anns=(typeof AI_ANNOUNCEMENTS!=='undefined')?AI_ANNOUNCEMENTS:[];
list.innerHTML='';
if(!anns.length){list.innerHTML='<p class="hint">暂无公告。</p>';return}
anns.forEach(function(a){
var sec=document.createElement('div');sec.className='ann-item';
var h=document.createElement('h3');h.textContent=a.title||'更新公告';
if(a.date){var sm=document.createElement('small');sm.textContent='　'+a.date;h.appendChild(sm)}
sec.appendChild(h);
var items=a.items||[];
var withImg=items.filter(function(it){return it.img});
var textOnly=items.filter(function(it){return !it.img});
if(withImg.length){
var figs=document.createElement('div');figs.className='ann-figs';
withImg.forEach(function(it){
var fig=document.createElement('figure');fig.className='ann-fig';
var im=document.createElement('img');im.loading='lazy';im.alt=it.caption||a.title||'';im.src=aiAssetV(it.img||'');
fig.appendChild(im);
if(it.caption){var cap=document.createElement('figcaption');cap.textContent=it.caption;fig.appendChild(cap)}
figs.appendChild(fig);
});
sec.appendChild(figs);
}
if(textOnly.length){
var ul=document.createElement('ul');ul.className='ann-texts';
textOnly.forEach(function(it){
var li=document.createElement('li');li.textContent=it.caption||'';ul.appendChild(li);
});
sec.appendChild(ul);
}
list.appendChild(sec);
});
}
function aiAnnounceOpen(){
aiRenderAnnounce();
var B=aiBridge();
if(B.openScr)B.openScr('aiAnnounce');else{var p=aiEl('aiAnnounce');if(p)p.classList.add('on')}
}
/* ---- 图片放大查看（公告图、API 教程图共用）：点图全屏看大图，点任意处/Esc 关闭 ---- */
(function(){
var ov=document.createElement('div');ov.id='imgZoom';
var im=document.createElement('img');im.alt='放大查看';
var hint=document.createElement('div');hint.className='imgZoomHint';hint.textContent='点击任意处关闭';
ov.appendChild(im);ov.appendChild(hint);document.body.appendChild(ov);
function close(){ov.classList.remove('on');im.removeAttribute('src')}
ov.addEventListener('click',close);
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&ov.classList.contains('on'))close()});
document.addEventListener('click',function(e){
var t=e.target;
if(t&&t.tagName==='IMG'&&(t.closest('.ann-fig')||t.closest('.ai-tutor-body')||t.closest('.spr-show'))){im.src=t.currentSrc||t.src;ov.classList.add('on')}
});
})();
/* ---- 立绘鉴赏 ----
   按角色分组：同一个角色的两个性别是同一角色的子页面（原版/性转版切换），不再是两个独立分组；
   上面可以按势力筛选（全部/高二(4)班/高二(2)班/高二(3)班/教师/戏剧社/超自然现象研究会/篮球队/学生会）。
   分组从 AI_SPRITES 的实际文件列表现场生成，不手写数量：
   常一江分原版与性转版（spr_cyjb_* / spr_cyjg_*），主角分男版与女版（spr_player_cas_* / spr_playerx_cas_*，开局自选性别，不是性转），十八位同学各分原版与性转版
   （spr_<id>_* / spr_<id>x_*），胡老师、常爷爷、李主任各一组。
   懒加载：一次只把当前分组的缩略图放进 DOM，缩略图再用 loading="lazy"。 */
var AI_SPR_EXPR_ORDER=['nrm','hap','shy','sur','ann','irr','dis','cry','cnf','thk','daz','cur'];
var AI_SPR_EXPR_NAMES={nrm:'平常',hap:'开心',shy:'害羞',sur:'惊讶',ann:'生气',irr:'烦躁',dis:'嫌弃',cry:'哭',cnf:'疑惑',thk:'思考',daz:'茫然',cur:'好奇'};
var AI_SPR_OUTFIT_NAMES={sch:'校服',rst:'运动服',cas:'便服',cas2:'便服·黑',jul:'朱丽叶戏服',mad:'男娘装',opn:'摘口罩'};
var AI_SPR_OUTFIT_ORDER=['sch','opn','rst','cas','cas2','jul','mad'];
function aiSprChars(){
var order=['cyj','player','ljy','yxk','lxt','ctr','zny','zmy','wym','zzy','lsr','tqz','wzw','zab','xjt','gmx','wyx','wmh','lyh','fsx','gyf','zwd','zjm','gzx','hu','gp','dean','zyj','lg'];
if(typeof AIS!=='undefined'&&AIS&&AIS.villain&&window.XYL_AI_MODE)order.push('msh'); /* 🐴只在反派线局内进图鉴，普通线和标题界面绝不出现（回标题后 AIS 残留，靠 XYL_AI_MODE 挡） */
var chars=[];
order.forEach(function(id){
var nm=(AI_SPRITES[id]&&AI_SPRITES[id].name)||(CHARACTERS[id]?CHARACTERS[id].name:id);
var fac=(CHARACTERS[id]&&CHARACTERS[id].factions)||[];
var vers=[];
var pushVer=function(key,prefix,label,verLabel){
var files=(AI_SPRITES[id]&&AI_SPRITES[id].files||[]).filter(function(f){return f.indexOf('spr_'+prefix+'_')===0});
if(files.length)vers.push({key:key,prefix:prefix,label:label,verLabel:verLabel,files:files});
};
if(id==='cyj'){pushVer('orig','cyjb','常一江','原版');pushVer('swapped','cyjg','常一江（性转）','性转版')}
else if(id==='player'){pushVer('orig','player','主角（男）','男版');pushVer('swapped','playerx','主角（女）','女版')}
else if(id==='hu'||id==='gp'||id==='dean'||id==='zyj'||id==='lg'||id==='msh'){pushVer('orig',id,nm,'原版')}
else if(id==='gzx'){pushVer('orig','gzx',nm,'原版');pushVer('swapped','gzxg',nm+'（性转）','性转版')} /* 郭子煦性转版前缀是 gzxg，不是 id+x */
else{pushVer('orig',id,nm,'原版');pushVer('swapped',id+'x',nm+'（性转）','性转版')}
if(vers.length)chars.push({id:id,name:nm,factions:fac,versions:vers});
});
return chars;
}
function aiSprParse(f){var p=f.split('_');return {prefix:p[1],outfit:p[2],expr:p[3]}}
var aiSprTab=0, aiSprCur=null; /* aiSprTab 是旧的分组下标，已不用，保留别删；当前大图 {group,outfit,expr,files} */
var aiSprFaction='全部', aiSprChar=0, aiSprVer=0; /* 当前势力筛选；当前角色下标；当前版本下标（原版/性转版） */
function aiSprFilteredChars(){
var all=aiSprChars();
if(aiSprFaction==='全部')return all;
return all.filter(function(c){return (c.factions||[]).indexOf(aiSprFaction)>=0});
}
function aiSprRender(){
var tabs=aiEl('aiSprTabs'), list=aiEl('aiSprList'), view=aiEl('aiSprView'), facs=aiEl('aiSprFactions'), vers=aiEl('aiSprVers');
if(!tabs||!list)return;
if(view)view.style.display='none';
if(list)list.style.display='';
/* 势力筛选：全部 + AI_FACTIONS */
if(facs){
facs.innerHTML='';
var allF=['全部'].concat((typeof AI_FACTIONS!=='undefined')?AI_FACTIONS:[]);
allF.forEach(function(f){
var b=document.createElement('button');
b.textContent=f;
if(f===aiSprFaction)b.classList.add('on');
b.onclick=function(e){e.stopPropagation();aiSprFaction=f;aiSprChar=0;aiSprVer=0;aiSprRender()};
facs.appendChild(b);
});
}
var chars=aiSprFilteredChars();
if(aiSprChar>=chars.length)aiSprChar=0;
if(!chars.length){
tabs.innerHTML='';if(vers)vers.innerHTML='';
list.innerHTML='<p class="hint">这个势力下还没有角色。</p>';return;
}
var ch=chars[aiSprChar];
if(aiSprVer>=ch.versions.length)aiSprVer=0;
var ver=ch.versions[aiSprVer];
/* 角色页签：一个角色一个页签，数字是两版加起来的张数 */
tabs.innerHTML='';
chars.forEach(function(c,i){
var b=document.createElement('button');
b.textContent=c.name+' ';
var s=document.createElement('small');s.textContent=c.versions.reduce(function(n,v){return n+v.files.length},0)+' 张';b.appendChild(s);
if(i===aiSprChar)b.classList.add('on');
b.onclick=function(e){e.stopPropagation();aiSprChar=i;aiSprVer=0;aiSprRender()};
tabs.appendChild(b);
});
/* 两性子页面：同一角色的原版/性转版（只有一个版本时不显示） */
if(vers){
vers.innerHTML='';
if(ch.versions.length>1){
ch.versions.forEach(function(v,i){
var b=document.createElement('button');
b.textContent=v.verLabel+' ';
var s=document.createElement('small');s.textContent=v.files.length+' 张';b.appendChild(s);
if(i===aiSprVer)b.classList.add('on');
b.onclick=function(e){e.stopPropagation();aiSprVer=i;aiSprRender()};
vers.appendChild(b);
});
}
}
var g=ver; /* 大图沿用旧的 group 结构：{label, files}，aiSprOpenView/aiSprShowExpr 不用改 */
list.innerHTML='';
/* 按服装分组，服装按固定顺序排，表情按 nrm/hap/shy/sur/ann/irr/dis/cry 排 */
var byOutfit={};
g.files.forEach(function(f){var p=aiSprParse(f);(byOutfit[p.outfit]=byOutfit[p.outfit]||{})[p.expr]=f});
AI_SPR_OUTFIT_ORDER.forEach(function(o){
var m=byOutfit[o];if(!m)return;
var sec=document.createElement('div');sec.className='spr-outfit';
var h=document.createElement('h3');h.textContent=AI_SPR_OUTFIT_NAMES[o]||o;
var sm=document.createElement('small');sm.textContent=Object.keys(m).length+' 个表情';h.appendChild(sm);sec.appendChild(h);
var grid=document.createElement('div');grid.className='spr-grid';
AI_SPR_EXPR_ORDER.forEach(function(e){
var f=m[e];if(!f)return;
var d=document.createElement('div');d.className='spr-thumb';d.setAttribute('data-f',f);
var im=document.createElement('img');im.loading='lazy';im.alt=g.label+' '+(AI_SPR_OUTFIT_NAMES[o]||o)+' '+(AI_SPR_EXPR_NAMES[e]||e);im.src=aiAssetV('assets/sprites/'+f+'.webp');
var b=document.createElement('b');b.textContent=AI_SPR_EXPR_NAMES[e]||e;
d.appendChild(im);d.appendChild(b);
d.onclick=function(ev){ev.stopPropagation();aiSprOpenView(g,o,e)};
grid.appendChild(d);
});
sec.appendChild(grid);list.appendChild(sec);
});
/* 展示CG：当前版本有展示图就在服装组下面加一组宽图，点开全屏看（走 imgZoom） */
var shows=(typeof AI_SHOWCASE!=='undefined'&&AI_SHOWCASE[ver.prefix])||[];
if(shows.length){
var ssec=document.createElement('div');ssec.className='spr-outfit';
var sh=document.createElement('h3');sh.textContent='展示CG';
var ssm=document.createElement('small');ssm.textContent=shows.length+' 张';sh.appendChild(ssm);ssec.appendChild(sh);
var sgrid=document.createElement('div');sgrid.className='spr-show-grid';
shows.forEach(function(src,i){
var d=document.createElement('div');d.className='spr-show';
var im=document.createElement('img');im.loading='lazy';im.alt=g.label+' 展示CG '+(i+1);im.src=aiAssetV(src);
d.appendChild(im);sgrid.appendChild(d);
});
ssec.appendChild(sgrid);list.appendChild(ssec);
}
}
function aiSprOpenView(g,outfit,expr){
var list=aiEl('aiSprList'), view=aiEl('aiSprView');
if(!list||!view)return;
var files={};
g.files.forEach(function(f){var p=aiSprParse(f);if(p.outfit===outfit)files[p.expr]=f});
if(!files[expr])return;
aiSprCur={group:g,outfit:outfit,expr:expr,files:files};
list.style.display='none';view.style.display='';
aiSprShowExpr();
}
function aiSprShowExpr(){
var c=aiSprCur;if(!c)return;
aiSprZoomReset(); /* 换一张图就回到 1x 居中，别带着上一张的缩放 */
var im=aiEl('aiSprImg'), cap=aiEl('aiSprCap'), box=aiEl('aiSprExprs');
if(!im||!cap||!box)return;
im.src=aiAssetV('assets/sprites/'+c.files[c.expr]+'.webp');
im.alt=c.group.label+' '+(AI_SPR_OUTFIT_NAMES[c.outfit]||c.outfit)+' '+(AI_SPR_EXPR_NAMES[c.expr]||c.expr);
cap.textContent=c.group.label+' · '+(AI_SPR_OUTFIT_NAMES[c.outfit]||c.outfit)+' · '+(AI_SPR_EXPR_NAMES[c.expr]||c.expr);
box.innerHTML='';
AI_SPR_EXPR_ORDER.forEach(function(e){
var b=document.createElement('button');
b.textContent=AI_SPR_EXPR_NAMES[e]||e;b.setAttribute('data-e',e);
if(!c.files[e])b.disabled=true; /* 缺的表情灰掉，不可点 */
if(e===c.expr)b.classList.add('on');
b.onclick=function(ev){ev.stopPropagation();if(!c.files[e])return;c.expr=e;aiSprShowExpr()};
box.appendChild(b);
});
}
function aiSprBack(){
var list=aiEl('aiSprList'), view=aiEl('aiSprView');
if(list)list.style.display='';if(view)view.style.display='none';
aiSprCur=null;
aiSprZoomReset();
}
/* ---- 鉴赏阁大图自由缩放/拖拽 ----
   滚轮缩放、双指缩放、拖拽平移、双击或点“重置 1x”回到 1x 居中；缩放范围 1x–4x。
   用 Pointer Events 实现（鼠标 + 触摸通用），容器 touch-action:none 防止浏览器抢手势。 */
var aiSprZoom={s:1,x:0,y:0};
var aiSprPtrs={};
function aiSprZoomApply(){var im=aiEl('aiSprImg');if(im)im.style.transform=(aiSprZoom.s===1&&aiSprZoom.x===0&&aiSprZoom.y===0)?'':'translate('+aiSprZoom.x+'px,'+aiSprZoom.y+'px) scale('+aiSprZoom.s+')'}
function aiSprZoomReset(){aiSprZoom={s:1,x:0,y:0};aiSprPtrs={};aiSprZoomApply()}
function aiSprZoomClamp(){
var box=document.querySelector('.spr-view-img'),im=aiEl('aiSprImg');
if(!box||!im)return;
if(aiSprZoom.s<=1){aiSprZoom.s=1;aiSprZoom.x=0;aiSprZoom.y=0;return}
var mx=Math.max(0,(im.offsetWidth*aiSprZoom.s-box.clientWidth)/2+20);
var my=Math.max(0,(im.offsetHeight*aiSprZoom.s-box.clientHeight)/2+20);
if(aiSprZoom.x>mx)aiSprZoom.x=mx;if(aiSprZoom.x<-mx)aiSprZoom.x=-mx;
if(aiSprZoom.y>my)aiSprZoom.y=my;if(aiSprZoom.y<-my)aiSprZoom.y=-my;
}
function aiSprZoomAt(cx,cy,ns){
var box=document.querySelector('.spr-view-img');if(!box)return;
var r=box.getBoundingClientRect(),ox=cx-(r.left+r.width/2),oy=cy-(r.top+r.height/2);
var f=ns/aiSprZoom.s;
aiSprZoom.x=ox-(ox-aiSprZoom.x)*f;
aiSprZoom.y=oy-(oy-aiSprZoom.y)*f;
aiSprZoom.s=ns;aiSprZoomClamp();aiSprZoomApply();
}
function aiSprZoomWire(){
var box=document.querySelector('.spr-view-img');if(!box||box._zwired)return;box._zwired=true;
box.addEventListener('wheel',function(e){e.preventDefault();var ns=aiSprZoom.s*(e.deltaY<0?1.15:1/1.15);if(ns<1)ns=1;if(ns>4)ns=4;aiSprZoomAt(e.clientX,e.clientY,ns)},{passive:false});
box.addEventListener('pointerdown',function(e){try{box.setPointerCapture(e.pointerId)}catch(err){}aiSprPtrs[e.pointerId]={x:e.clientX,y:e.clientY}});
box.addEventListener('pointermove',function(e){
var p=aiSprPtrs[e.pointerId];if(!p)return;
var ks=Object.keys(aiSprPtrs);
if(ks.length===2){
/* 双指：按两指间距比缩放（以新中点为中心），再按中点移动平移 */
var o=aiSprPtrs[ks[0]===String(e.pointerId)?ks[1]:ks[0]];
var od=Math.hypot(p.x-o.x,p.y-o.y);
var nmx=(p.x+o.x)/2,nmy=(p.y+o.y)/2;
aiSprPtrs[e.pointerId]={x:e.clientX,y:e.clientY};
var nd=Math.hypot(e.clientX-o.x,e.clientY-o.y);
var nmx2=(e.clientX+o.x)/2,nmy2=(e.clientY+o.y)/2;
var ns=aiSprZoom.s*(od>0?nd/od:1);if(ns<1)ns=1;if(ns>4)ns=4;
aiSprZoomAt(nmx2,nmy2,ns);
aiSprZoom.x+=nmx2-nmx;aiSprZoom.y+=nmy2-nmy;aiSprZoomClamp();aiSprZoomApply();
}else{
aiSprZoom.x+=e.clientX-p.x;aiSprZoom.y+=e.clientY-p.y;
aiSprPtrs[e.pointerId]={x:e.clientX,y:e.clientY};
aiSprZoomClamp();aiSprZoomApply();
}
});
var _end=function(e){delete aiSprPtrs[e.pointerId]};
box.addEventListener('pointerup',_end);
box.addEventListener('pointercancel',_end);
box.addEventListener('dblclick',function(){aiSprZoomReset()});
}
function aiSprOpen(){
aiSprRender();
aiSprZoomWire();
var B=aiBridge();
if(B.openScr)B.openScr('aiSprGal');else{var p=aiEl('aiSprGal');if(p)p.classList.add('on')}
}
/* ---- 剧情记录（AI 模式）----
   每回合记一条：回合号、时间、玩家选了什么、每句台词（逐句，含说话人/旁白/done）、
   场景/背景/音乐变化、好感增减、生成的 CG、结局。剧本模式不动，它有自己的对话日志。
   存 localStorage 新键 xyl_ai_plot_log（与存档分开，换设备不跟着走）：
   {v, storyId（本局种子）, storyStart, turns:[...], prev:{storyStart, turns} | null}。
   上限 200 回合 / 约 500KB，超了丢最旧的；新开一局时，上一局的记录挪到 prev 里
   （面板里「看上一局」能翻回去），再开一局就覆盖掉更早的那份。 */
var AI_PLOT_KEY='xyl_ai_plot_log';
var AI_PLOT_MAX_TURNS=200, AI_PLOT_MAX_BYTES=512000, AI_PLOT_PREV_MAX=100;
var aiPlotScope='cur'; /* 'cur' 本局 | 'prev' 上一局 */
function aiPlotGet(){return aiGet(AI_PLOT_KEY,{v:1,storyId:'',storyStart:0,turns:[],prev:null})}
function aiPlotSet(l){
if(!l.turns)l.turns=[];
while(l.turns.length>AI_PLOT_MAX_TURNS)l.turns.shift();
try{
var s=JSON.stringify(l);
while(s.length>AI_PLOT_MAX_BYTES&&l.turns.length){l.turns.shift();s=JSON.stringify(l)}
}catch(e){}
if(l.prev&&l.prev.turns&&l.prev.turns.length>AI_PLOT_PREV_MAX)l.prev.turns=l.prev.turns.slice(-AI_PLOT_PREV_MAX);
aiSet(AI_PLOT_KEY,l);
}
/* 保证记录归属当前这局：换了种子（新开局/续了另一局的存档）就把旧记录归档到 prev */
function aiPlotEnsureStory(){
var l=aiPlotGet();
if(!AIS)return l;
if(l.storyId&&l.storyId!==AIS.seed){
if(l.turns.length)l.prev={storyStart:l.storyStart||0,turns:l.turns.slice(-AI_PLOT_PREV_MAX)};
l={v:1,storyId:AIS.seed,storyStart:Date.now(),turns:[],prev:l.prev||null};
aiPlotSet(l);
}else if(!l.storyId){
l.storyId=AIS.seed;l.storyStart=l.storyStart||Date.now();aiPlotSet(l);
}
return l;
}
/* 把一条剧情记录拆成喂给 AI 的事件（变性/好感/CG/变化/结局）。
   aiPlotRecord 和续档重建都走这里，保证记录里有的事件 AI 一定能看到。 */
function aiPlotEntryEvents(entry){
var evs=[];
if(!entry)return evs;
if(entry.opening)evs.push({turn:entry.turn||0,time:entry.time||Date.now(),kind:'opening',text:'开局：'+String(entry.opening)});
if(entry.event)evs.push({turn:entry.turn||0,time:entry.time||Date.now(),kind:'gender',text:String(entry.event)});
if(entry.aff&&entry.aff.length)evs.push({turn:entry.turn||0,time:entry.time||Date.now(),kind:'aff',text:'好感变化：'+entry.aff.map(function(a){return aiLineName(a.id)+' '+(a.delta>0?'+':'')+a.delta+'（现在 '+a.now+' / 72）'}).join('，')});
if(entry.changes&&entry.changes.length)evs.push({turn:entry.turn||0,time:entry.time||Date.now(),kind:'change',text:'变化：'+entry.changes.join('；')});
if(entry.midChoices&&entry.midChoices.length)evs.push({turn:entry.turn||0,time:entry.time||Date.now(),kind:'choice',text:'中途选择：'+entry.midChoices.filter(function(c){return c&&c.picked}).map(function(c){return '玩家选了「'+c.picked+'」'}).join('；')});
if(entry.cg&&entry.cg.length)evs.push({turn:entry.turn||0,time:entry.time||Date.now(),kind:'cg',text:'生成了 CG：'+entry.cg.map(function(c){return c.moment||'AI CG'}).join('、')});
if(entry.ending)evs.push({turn:entry.turn||0,time:entry.time||Date.now(),kind:'ending',text:'打出了结局：'+(AI_ENDINGS[entry.ending.id]?AI_ENDINGS[entry.ending.id].n:entry.ending.id)});
return evs;
}
/* ---- 开发者调试（设置 › 开发者） ----
   工具调用不进玩家看的剧情记录，另存一份完整调试日志（xyl_ai_devlog），给开发查问题用。
   开发者开关存在 xyl_ai_dev 里（不在引擎设置里：引擎 loadSet 只认 DEF 里的键，未知键会被丢掉）。 */
var AI_DEV_KEY='xyl_ai_dev',AI_DEVLOG_KEY='xyl_ai_devlog',AI_DEVLOG_MAX=200;
function aiDevFlags(){try{var f=JSON.parse(localStorage.getItem(AI_DEV_KEY)||'{}');return f&&typeof f==='object'?f:{}}catch(e){return{}}}
/* ---- 主角立绘开关（设置 › 画面）：默认不显示 ----
   存 localStorage 新键 xyl_ai_player_spr（'1'=显示，'0'/没有=隐藏），换设备/重开还记得；
   开局选性别不受影响（开局表单照常选，pg 照常进存档）。 */
var AI_PLAYER_SPR_KEY='xyl_ai_player_spr';
function aiPlayerSprOn(){if(AIS&&AIS.villain)return false; /* 反派线：主角立绘强制不出现，无论开关开没开 */try{if(typeof localStorage==='undefined')return false;var v=localStorage.getItem(AI_PLAYER_SPR_KEY);return v==='1'||v==='true'}catch(e){return false}}
function aiPlayerSprSet(on){try{if(typeof localStorage!=='undefined')localStorage.setItem(AI_PLAYER_SPR_KEY,on?'1':'0')}catch(e){}}
function aiPlayerSprHide(){
/* 开关关上时把主角请下台：从 AIS.slots 里删掉 + 引擎槽位也清掉（读档/回溯恢复时也调它） */
if(!window.XYL_AI_MODE||!AIS)return;
var slots=(typeof aiSlots==='function'?aiSlots(AIS):(AIS.slots||[]));
for(var i=slots.length-1;i>=0;i--){if(slots[i]&&slots[i].id==='player'){var side=slots[i].side;slots.splice(i,1);var B=aiBridge();if(B.hideSprite)B.hideSprite(side==='r'?'r':'l')}}
aiSave();
}
function aiSyncPlayerSprSeg(){var seg=aiEl('aiPlayerSprSeg');if(!seg)return;var on=aiPlayerSprOn();seg.querySelectorAll('button').forEach(function(b){var v=b.dataset.v==='1';b.classList.toggle('on',v===on);b.setAttribute('aria-pressed',v===on?'true':'false')})}
function aiDevSetFlags(f){try{localStorage.setItem(AI_DEV_KEY,JSON.stringify(f))}catch(e){}}
function aiDevFlag(k){return !!aiDevFlags()[k]}
function aiDevLogGet(){try{var l=JSON.parse(localStorage.getItem(AI_DEVLOG_KEY)||'null');return l&&Array.isArray(l.turns)?l:{turns:[]}}catch(e){return{turns:[]}}}
function aiDevLogSet(l){try{localStorage.setItem(AI_DEVLOG_KEY,JSON.stringify(l))}catch(e){}}
/* 每回合一条：工具调用结果（含失败的 error）、变化文本、原始结果（关键参数都在 aiMapPlotResult 里，只留小字段）。同回合后到的数据会替换前一条。 */
function aiDevLogUpsert(turn,rec){
if(!turn)return;
var l=aiDevLogGet();
var e={turn:turn,time:(rec&&rec.time)||Date.now(),scene:(rec&&rec.scene)||'',
 tools:((rec&&rec.tools)||[]).slice(),changes:((rec&&rec.changes)||[]).slice(),
 results:((rec&&rec.results)||[]).map(function(r){return r&&typeof r==='object'?JSON.parse(JSON.stringify(r)):r})};
var ix=-1;l.turns.forEach(function(t,i){if(t.turn===turn)ix=i});
if(ix>=0)l.turns[ix]=e;else l.turns.push(e);
while(l.turns.length>AI_DEVLOG_MAX)l.turns.shift();
aiDevLogSet(l);
}
/* _plotResults 只留小字段：工具名/成功/时刻/错误 + 变化文本要用的 id/表情/道具名/背景/音乐/好感。
   CG 的 url（可能是 1~2MB 的 base64）和道具图的 url 绝不能进——turn 会进 history 和存档。 */
function aiMapPlotResult(r){
if(!r)return {tool:'',ok:false};
var m={tool:r.tool||'',ok:!!r.ok,moment:r.moment||'',error:r.error||''};
if(r.id!==undefined)m.id=r.id;
if(r.expression!==undefined)m.expression=r.expression;
if(r.outfit!==undefined)m.outfit=r.outfit;
if(r.swapped!==undefined)m.swapped=r.swapped;
if(r.genderChanged!==undefined)m.genderChanged=r.genderChanged;
if(r.background!==undefined)m.background=r.background;
if(r.bgm!==undefined)m.bgm=r.bgm;
if(r.delta!==undefined)m.delta=r.delta;
if(r.now!==undefined)m.now=r.now;
if(r.item&&r.item.name)m.item={name:r.item.name};
if(r.shown!==undefined)m.shown=r.shown;
if(r.endingId!==undefined)m.endingId=r.endingId;
if(r.reused!==undefined)m.reused=r.reused; /* CG 复用：剧情记录里不再重复记一张 */
if(r.weather!==undefined)m.weather=r.weather; /* 天气时间：剧情记录 changes / 上回合操作要用的值 */
if(r.time!==undefined)m.time=r.time;
if(r.unchanged!==undefined)m.unchanged=r.unchanged;
if(r.from!==undefined)m.from=r.from; /* 短信发信人 / 关系阶段变化前 */
if(r.text!==undefined)m.text=r.text; /* 短信内容 */
if(r.options!==undefined)m.options=r.options; /* 中途选项的选项列表（剧情记录/上回合操作用） */
if(r.stage!==undefined)m.stage=r.stage; /* 关系阶段变化后 */
if(r.cap!==undefined)m.cap=r.cap; /* 好感上限新值 */
if(r.title!==undefined)m.title=r.title; /* 章节名 */
if(r.chapter!==undefined)m.chapter=r.chapter; /* 第几章 */
if(r.already!==undefined)m.already=r.already; /* 成就重复解锁 */
if(r.clamped!==undefined)m.clamped=r.clamped; /* 上限调低后当前好感被压下来 */
if(r.name!==undefined)m.name=r.name; /* 音效/特效名 */
if(r.who!==undefined)m.who=r.who; /* 约定对象 */
if(r.what!==undefined)m.what=r.what; /* 约定内容 */
if(r.when!==undefined)m.when=r.when; /* 约定时间 */
if(r.done!==undefined)m.done=r.done; /* 约定完成/取消 */
if(r.date!==undefined)m.date=r.date; /* setTime：调到的日期（YYYY-MM-DD） */
if(r.dateText!==undefined)m.dateText=r.dateText; /* setTime：几月几日 周几 */
if(r.slot!==undefined)m.slot=r.slot; /* setTime：调到的时段 */
if(r.slotName!==undefined)m.slotName=r.slotName; /* setTime：时段中文名 */
if(r.key!==undefined)m.key=r.key; /* setFlag：标记 key */
if(r.cleared!==undefined)m.cleared=r.cleared; /* setFlag：是不是清除 */
return m;
}
/* 天气/时间的中文名（剧情记录 changes 里用；白名单外的值原样显示） */
function aiWxName(v){
if(typeof AI_WEATHER_N!=='undefined'&&AI_WEATHER_N[v])return AI_WEATHER_N[v];
if(typeof AI_TIME_N!=='undefined'&&AI_TIME_N[v])return AI_TIME_N[v];
return String(v||'');
}
/* 工具调用一句话：剧情记录 + 下回合上下文用（工具名 + 关键参数）。 */
function aiToolSummary(r){
if(!r||!r.ok||!r.tool)return '';
switch(r.tool){
case 'switchScene':return '切换场景：'+(r.background||'');
case 'switchMusic':return '切换音乐：'+(r.bgm||'');
case 'setWeather':return r.unchanged?'':('天气：'+aiWxName(r.weather)+' · '+aiWxName(r.time));
case 'switchSprite':{
if(r.id==='cyj'&&r.genderChanged)return '🧪 常一江喝下药水，变成'+(r.swapped?'女生':'男生');
if(r.id==='player'&&r.genderChanged)return '🧪 主角喝下药水，变成'+(r.swapped?'女生':'男生');
return '立绘：'+aiLineName(r.id)+'（'+(r.expression||'nrm')+(r.outfit?'·'+r.outfit:'')+(r.swapped?'·性转':'')+'）'}
case 'hideSprite':return '撤下立绘：'+aiLineName(r.id);
case 'addAffection':return '好感：'+aiLineName(r.id)+' '+(r.delta>0?'+':'')+r.delta+'（现在 '+r.now+'）';
case 'giveItem':return '获得道具：'+(r.item?r.item.name:'');
case 'giveUsableItem':return '获得能使用的道具：'+(r.item?r.item.name:'');
case 'showItem':return '展示道具：'+(r.item?r.item.name:'');
case 'giveOptions':return '给出选项：'+(r.options||[]).join(' / ');
case 'generateCG':return r.reused?'':('生成 CG：'+(r.moment||'AI CG'));
case 'showCG':return '展示 CG：'+(r.shown||'');
case 'sendPhoneMessage':return '📱 短信：'+aiLineName(r.from)+'：'+(r.text||'');
case 'setRelationship':return '关系：'+aiLineName(r.id)+' '+(r.from||'同学')+' → '+(r.stage||'');
case 'setAffectionCap':return '好感上限：'+aiLineName(r.id)+' → '+r.cap+(r.clamped?'（当前好感压到 '+r.cap+'）':'');
case 'showChapter':return '章节：第'+(r.chapter||'?')+'章「'+(r.title||'')+'」';
case 'unlockAchievement':return r.already?'成就：'+(typeof aiAchName==='function'?aiAchName(r.id):r.id)+'（已解锁过，不重复记）':'🏆 解锁成就：'+(typeof aiAchName==='function'?aiAchName(r.id):r.id);
case 'playSound':return '🔊 音效：'+(r.name||'');
case 'playEffect':return '✨ 特效：'+(r.name||'');
case 'setPromise':return '🤝 约定：和'+aiLineName(r.who)+'约好'+(r.what||'')+'（'+(r.when||'')+'）';
case 'cancelPromise':return (r.done===true?'✅ 约定完成：':'❌ 约定取消：')+aiLineName(r.who)+'：'+(r.what||'');
case 'setTime':return '🕐 时间来到'+(r.dateText||r.date||'')+((r.slotName||r.slot)?'·'+(r.slotName||aiWxName(r.slot)):'');
case 'addAchievement':return '🏆 新成就：'+(r.name||'');
case 'removeItem':return '🎒 道具已拿走：'+((r.item&&r.item.name)||r.name||'');
case 'setFlag':return r.cleared?('🚩 清除标记：'+(r.key||'')):('🚩 记下：'+(r.text||'')+(r.key?'（'+r.key+'）':''));
case 'endGame':return '结局：'+(r.endingId||'');
default:return r.tool;
}
}
/* 新工具的变化一句话（剧情记录 changes 用；回合级、台词级重算、行级补记三处共用） */
function aiPlotChangeFor(r){
if(!r||!r.ok)return '';
switch(r.tool){
case 'sendPhoneMessage':return '📱 短信：'+aiLineName(r.from)+'：'+(r.text||'');
case 'setRelationship':return '关系：'+aiLineName(r.id)+' '+(r.from||'同学')+' → '+(r.stage||'');
case 'setAffectionCap':return '好感上限：'+aiLineName(r.id)+' → '+r.cap+(r.clamped?'（当前好感压到 '+r.cap+'）':'');
case 'showChapter':return '章节：第'+(r.chapter||'?')+'章「'+(r.title||'')+'」';
case 'unlockAchievement':return r.already?'':'🏆 解锁成就：'+(typeof aiAchName==='function'?aiAchName(r.id):r.id);
case 'setPromise':return '🤝 约定：和'+aiLineName(r.who)+'约好'+(r.what||'')+'（'+(r.when||'')+'）';
case 'cancelPromise':return (r.done===true?'✅ 约定完成：':'❌ 约定取消：')+aiLineName(r.who)+'：'+(r.what||'');
case 'setTime':return '🕐 时间来到'+(r.dateText||r.date||'')+((r.slotName||r.slot)?'·'+(r.slotName||aiWxName(r.slot)):'');
case 'addAchievement':return '🏆 新成就：'+(r.name||'');
case 'removeItem':return '🎒 道具已拿走：'+((r.item&&r.item.name)||r.name||'');
case 'setFlag':return r.cleared?('🚩 清除标记：'+(r.key||'')):('🚩 记下：'+(r.text||'')+(r.key?'（'+r.key+'）':''));
default:return '';
}
}
function aiPlotRecord(entry){
if(!AIS)return;
var l=aiPlotEnsureStory();
entry.turn=entry.turn||AIS.turn;entry.time=entry.time||Date.now();
/* 工具调用不进玩家看的剧情记录：先另存进开发者调试日志（changes/tools/_results 都记上，含失败的 error）。
   AI 上下文的近期事件在剥离之前取（aiPlotEntryEvents 读完整条目），照常记，别动；取完再从剧情条目里去掉 changes/tools/_results。 */
if((entry.tools&&entry.tools.length)||(entry.changes&&entry.changes.length)||(entry._results&&entry._results.length))
 aiDevLogUpsert(entry.turn,{time:entry.time,scene:entry.scene,tools:entry.tools||[],changes:entry.changes||[],results:entry._results||[]});
if(!Array.isArray(AIS.events))AIS.events=[];
aiPlotEntryEvents(entry).forEach(function(e){AIS.events.push(e)});
while(AIS.events.length>20)AIS.events.shift();
delete entry.changes;delete entry.tools;delete entry._results;
/* 新时间线覆盖旧的作废未来：真正的新回合记下来时，同回合号及之后的 undone 记录删掉 */
if((entry.lines||[]).length)l.turns=l.turns.filter(function(t){return !(t.undone&&t.turn>=entry.turn)});
l.turns.push(entry);aiPlotSet(l);
aiSave();
}
/* 台词级 actions 是在播台词时才执行的（剧情记录写在播之前），播完要把它们补进记录：
   立绘/背景/音乐/好感/道具/CG 的变化按执行顺序重算一遍，替换掉记录里只有回合级的那份；
   AIS.events 只补新增的那份事件（回合级在写记录时已经推过了，别重复）。
   没有台词级 actions 时直接返回，不动记录。 */
function aiPatchPlotAfterLineActions(turn,prevState){
if(!turn||!turn._lineResults||!turn._lineResults.length||!AIS)return;
var log=aiPlotGet(),entry=null;
for(var i=log.turns.length-1;i>=0;i--){var t=log.turns[i];if(t.turn===AIS.turn&&(t.lines||[]).length){entry=t;break}}
if(!entry)return;
var oldBg=entry.bg,oldBgm=entry.bgm;
var changes=[],affs=[],cgs=[],cgFail=false,notes=[];
if(AIS.scene!==prevState.scene)changes.push('场景：'+prevState.scene+' → '+AIS.scene);
if(AIS.bg!==prevState.bg)changes.push('背景：'+AIS.bg);
if(AIS.bgm!==prevState.bgm)changes.push('音乐：'+AIS.bgm);
(turn._plotResults||[]).forEach(function(r){
if(!r||!r.ok)return;
if(r.tool==='switchSprite')changes.push('立绘：'+aiLineName(r.id)+'（'+r.expression+'）');
if(r.tool==='switchSprite'&&r.replaced)changes.push('立绘：'+aiLineName(r.replaced)+' 下场（被 '+aiLineName(r.id)+' 顶掉）');
if(r.tool==='hideSprite')changes.push('立绘撤下：'+aiLineName(r.id));
if(r.tool==='giveItem'&&r.item)changes.push('获得道具：'+r.item.name);
if(r.tool==='setWeather'&&!r.unchanged)changes.push('天气：'+aiWxName(r.weather)+' · '+aiWxName(r.time));
if(r.tool==='addAffection'&&r.id!==undefined)affs.push({id:r.id,delta:r.delta,now:r.now});
if(r.tool==='generateCG'&&!r.reused)cgs.push({moment:r.moment||''});
var _nc2=aiPlotChangeFor(r);if(_nc2){changes.push(_nc2);if(notes.indexOf(_nc2)<0)notes.push(_nc2)}
});
(turn._plotResults||[]).forEach(function(r){if(r&&r.tool==='generateCG'&&!r.ok)cgFail=true});
/* 目标结局改动 / 结局与目标不一致这两行是回合级才有的，台词级重算时别丢了。
   剧情条目里的 changes 已剥离（工具调用另存开发者日志），所以从开发者日志里那份回合级数据取，别从 entry.changes 读。 */
var _dl0=aiDevLogGet(),_dt0=null;_dl0.turns.forEach(function(t){if(t.turn===AIS.turn)_dt0=t});
(_dt0?_dt0.changes||[]:[]).forEach(function(c){if(typeof c==='string'&&(c.indexOf('目标结局')===0||c.indexOf('结局与目标结局不一致')===0)&&changes.indexOf(c)<0)changes.push(c)});
entry.changes=changes;entry.aff=affs;entry.cg=cgs;entry.cgFail=cgFail;entry.notes=notes; /* 台词级重算把回合级 + 台词级的记事都算全了，替换掉回合级那份 */
entry.tools=(turn._plotResults||[]).map(aiToolSummary).filter(function(s){return !!s});
/* 中途选择：本回合台词中间给过选项、玩家选过的，记进剧情记录（选项 + 选了哪个） */
if(turn._midChoices&&turn._midChoices.length){
var _picked=turn._midChoices.filter(function(c){return c&&c.picked});
if(_picked.length){
entry.midChoices=turn._midChoices.map(function(c){return {options:(c.options||[]).slice(),picked:c.picked||null}});
_picked.forEach(function(c){changes.push('中途选择：玩家选了「'+c.picked+'」')});
}
}
AIS.lastToolCalls=entry.tools.slice(); /* 下回合上下文【上回合操作】就读它；回溯/读档靠快照恢复 */
/* 工具调用进开发者调试日志：用回合级 + 台词级的完整数据替换 aiPlotRecord 里记的那份回合级数据；
   剧情条目里去掉 changes/tools（玩家只看剧情：台词/选择/好感/CG/结局/药水事件）。中途选择已在 entry.midChoices 里，照常留在剧情记录。 */
aiDevLogUpsert(AIS.turn,{time:Date.now(),scene:AIS.scene,tools:entry.tools,changes:changes,results:turn._plotResults||[]});
delete entry.changes;delete entry.tools;
entry.bg=AIS.bg;entry.bgm=AIS.bgm;
var lineChanges=[],lineAffs=[],lineCgs=[],lineMidChoices=[];
if(turn._midChoices&&turn._midChoices.length)lineMidChoices=turn._midChoices.filter(function(c){return c&&c.picked}).map(function(c){return {options:(c.options||[]).slice(),picked:c.picked}});
if(AIS.bg!==oldBg)lineChanges.push('背景：'+AIS.bg);
if(AIS.bgm!==oldBgm)lineChanges.push('音乐：'+AIS.bgm);
(turn._lineResults||[]).forEach(function(r){
if(!r||!r.ok)return;
if(r.tool==='switchSprite')lineChanges.push('立绘：'+aiLineName(r.id)+'（'+r.expression+'）');
if(r.tool==='hideSprite')lineChanges.push('立绘撤下：'+aiLineName(r.id));
if(r.tool==='giveItem'&&r.item)lineChanges.push('获得道具：'+r.item.name);
if(r.tool==='giveUsableItem'&&r.item)lineChanges.push('获得能使用的道具：'+r.item.name);
if(r.tool==='setWeather'&&!r.unchanged)lineChanges.push('天气：'+aiWxName(r.weather)+' · '+aiWxName(r.time));
if(r.tool==='addAffection'&&r.id!==undefined)lineAffs.push({id:r.id,delta:r.delta,now:r.now});
if(r.tool==='generateCG'&&!r.reused)lineCgs.push({moment:r.moment||''});
var _nc3=aiPlotChangeFor(r);if(_nc3)lineChanges.push(_nc3);
});
if(!Array.isArray(AIS.events))AIS.events=[];
aiPlotEntryEvents({turn:AIS.turn,time:Date.now(),aff:lineAffs,changes:lineChanges,cg:lineCgs,midChoices:lineMidChoices}).forEach(function(e){AIS.events.push(e)});
while(AIS.events.length>20)AIS.events.shift();
aiPlotSet(log);
}
function aiPlotTurns(){
var l=aiPlotGet();
if(aiPlotScope==='prev'&&l.prev)return l.prev.turns||[];
return l.turns||[];
}
function aiPlotMatch(t,q){
if(!q)return true;
q=String(q).toLowerCase(); /* m20：搜索不区分大小写，还能搜代号（ljy） */
var hay=[t.playerAction||'',t.scene||'',t.event||'',t.opening||''];
(t.lines||[]).forEach(function(ln){hay.push(ln.speaker||'');hay.push(aiLineName(ln.speaker));hay.push(ln.text||'')});
(t.aff||[]).forEach(function(a){hay.push(a.id||'');hay.push(aiLineName(a.id))});
(t.midChoices||[]).forEach(function(c){hay.push(c.picked||'');(c.options||[]).forEach(function(o){hay.push(o)})});
(t.cg||[]).forEach(function(c){hay.push(c.moment||'')});
return hay.join(' ').toLowerCase().indexOf(q)>=0;
}
function aiPlotRender(){
var list=aiEl('aiPlotList');if(!list)return;
var q=(aiEl('aiPlotFilter')?aiEl('aiPlotFilter').value:'').trim();
var turns=aiPlotTurns();
var hint=aiEl('aiPlotHint');
if(hint){
var l=aiPlotGet();
if(aiPlotScope==='prev'&&l.prev)hint.textContent='这是上一局的记录（'+new Date(l.prev.storyStart).toLocaleString()+' 开始）。';
else hint.textContent='AI 模式每回合的剧情都在这里：谁说了什么、你选了什么、好感变了多少。最新在最下面。'+(l.turns.length?'（共 '+l.turns.length+' 回合）':'（这一局还没有记录，玩一回合就有了）');
}
list.innerHTML='';
if(!turns.length){
var em=document.createElement('p');em.className='hint';em.textContent=aiPlotScope==='prev'?'没有上一局的记录。':'还没有记录，玩一回合就有了。';
list.appendChild(em);return;
}
var shown=0;
turns.forEach(function(t){
if(!aiPlotMatch(t,q))return;
shown++;
var d=document.createElement('div');d.className='ai-plot-turn'+(t.undone?' undone':'');
var h=document.createElement('div');h.className='ph';
h.textContent=(t.turn===0?'开局':('第 '+t.turn+' 回合'))+' · '+new Date(t.time).toLocaleString()+(t.scene?' · '+t.scene:'')+(t.undone?' · （已回溯作废）':'');
d.appendChild(h);
if(t.turn>0&&aiPlotScope==='cur'&&!t.undone&&AIS&&t.turn<AIS.turn&&(AIS.snaps||[]).some(function(sn){return sn.turn===t.turn})){
var jb=document.createElement('button');jb.className='dbtn';jb.textContent='↶ 回到这一回合';
jb.onclick=function(e){e.stopPropagation();var p=aiEl('aiPlotLog');if(p)p.classList.remove('on');aiBacktrackTo(t.turn)};
d.appendChild(jb);
}
if(t.cgFail){var cf=document.createElement('p');cf.className='meta';cf.textContent='🖼 CG 生成失败（图片 API 未配置或生成失败），本回合没有 CG，剧情继续。';d.appendChild(cf)}
if(t.opening){var op=document.createElement('p');op.className='ev';op.textContent='🎬 开局：'+t.opening;d.appendChild(op)}
if(t.event){var ev=document.createElement('p');ev.className='ev';ev.textContent=t.event;d.appendChild(ev)}
if(t.playerAction){var pa=document.createElement('p');pa.className='cho';pa.textContent='你选了：'+t.playerAction;d.appendChild(pa)}
if(t.midChoices&&t.midChoices.length){t.midChoices.forEach(function(mc){if(!mc||!mc.picked)return;var mp=document.createElement('p');mp.className='cho';mp.textContent='中途选了：'+mc.picked;d.appendChild(mp)})}
(t.lines||[]).forEach(function(ln){
var p=document.createElement('p');
if(ln.kind==='narrate'){p.className='nar';p.textContent='（旁白）'+ln.text}
else{var b=document.createElement('b');b.textContent=aiLineName(ln.speaker)+'：';p.appendChild(b);p.appendChild(document.createTextNode(ln.text))}
d.appendChild(p);
});
if(t.aff&&t.aff.length){
var m=document.createElement('p');m.className='meta';
m.textContent='好感：'+t.aff.map(function(a){return aiLineName(a.id)+' '+(a.delta>0?'+':'')+a.delta+'（'+a.now+'）'}).join('，');
d.appendChild(m);
}
/* 值得记的事（约定/时间/新成就/道具拿走/标记）：存在条目的 notes 里，这里渲染；
   changes/tools 全量还是不渲染，改记开发者调试日志。 */
if(t.notes&&t.notes.length){
t.notes.forEach(function(nt){
var nm=document.createElement('p');nm.className='meta';nm.textContent=nt;d.appendChild(nm);
});
}
/* 剧情记录只写剧情：changes/tools（工具调用）不渲染，改记开发者调试日志（设置 › 开发者 › 工具调用日志）。 */
if(t.cg&&t.cg.length){
var g=document.createElement('p');g.className='meta';g.textContent='🖼 CG：'+t.cg.map(function(x){return x.moment||'AI CG'}).join('、');d.appendChild(g);
}
if(t.ending){
var e=document.createElement('p');e.className='ev';
e.textContent='🏁 结局：'+(AI_ENDINGS[t.ending.id]?AI_ENDINGS[t.ending.id].n:t.ending.id)+'——'+(t.ending.epilogue||'');
d.appendChild(e);
}
list.appendChild(d);
});
if(q&&!shown){
var nm=document.createElement('p');nm.className='hint';nm.textContent='没有找到包含「'+q+'」的回合。';list.appendChild(nm);
}
}
var aiPlotHadChs=false;
function aiPlotOpen(){
aiPlotScope='cur';
var sc=aiEl('aiPlotScope');if(sc)sc.textContent='看上一局';
var B=aiBridge();
if(B.openScr)B.openScr('aiPlotLog');
else{var p=aiEl('aiPlotLog');if(p)p.classList.add('on')}
var chs=aiEl('chs');aiPlotHadChs=!!(chs&&chs.classList.contains('on'));if(chs)chs.classList.remove('on');
var fr=aiEl('aiFree');if(fr)fr.classList.remove('on');
var f=aiEl('aiPlotFilter');if(f)f.value='';
aiPlotRender();
setTimeout(function(){var p2=aiEl('aiPlotLog');var pn=p2?p2.querySelector('.panel'):null;if(pn)pn.scrollTop=pn.scrollHeight},60);
}
function aiPlotCloseRestore(){
/* 面板是引擎的 data-close 关的；关掉后如果还在 AI 局里，把输入行和选项层请回来（打开剧情记录时被收起来的那个） */
if(window.XYL_AI_MODE&&AIS&&!AIS.ended){var fr=aiEl('aiFree');if(fr)fr.classList.add('on');if(aiPlotHadChs){var chs=aiEl('chs');if(chs)chs.classList.add('on')}}
}
function aiPlotExport(){
var turns=aiPlotTurns();
if(!turns.length){aiToast('还没有记录可以导出',1);return}
var l=aiPlotGet();
var L=['学院路物语 · AI 模式剧情记录','导出时间：'+new Date().toLocaleString()+'　本局开始：'+(aiPlotScope==='prev'&&l.prev?new Date(l.prev.storyStart).toLocaleString():(l.storyStart?new Date(l.storyStart).toLocaleString():'—')),''];
turns.forEach(function(t){
L.push((t.turn===0?'开局':('第 '+t.turn+' 回合'))+' · '+new Date(t.time).toLocaleString()+(t.scene?' · 场景：'+t.scene:''));
if(t.opening)L.push('【开局】'+t.opening);
if(t.event)L.push(t.event);
if(t.playerAction)L.push('【你选了】'+t.playerAction);
if(t.midChoices&&t.midChoices.length)L.push('【中途选了】'+t.midChoices.filter(function(c){return c&&c.picked}).map(function(c){return c.picked}).join('；'));
(t.lines||[]).forEach(function(ln){L.push(ln.kind==='narrate'?'（旁白）'+ln.text:aiLineName(ln.speaker)+'：'+ln.text)});
if(t.aff&&t.aff.length)L.push('【好感】'+t.aff.map(function(a){return aiLineName(a.id)+' '+(a.delta>0?'+':'')+a.delta+'（'+a.now+'）'}).join('，'));
/* 导出也不写【变化】【操作】（工具调用只在开发者日志里）。 */
if(t.cg&&t.cg.length)L.push('【CG】'+t.cg.map(function(x){return x.moment||'AI CG'}).join('、'));
if(t.cgFail)L.push('【CG】生成失败，已跳过（剧情继续）');
if(t.ending)L.push('【结局】'+(AI_ENDINGS[t.ending.id]?AI_ENDINGS[t.ending.id].n:t.ending.id)+'——'+(t.ending.epilogue||''));
L.push('');
});
var blob=new Blob([L.join('\n')],{type:'text/plain;charset=utf-8'});
var a=document.createElement('a');a.href=URL.createObjectURL(blob);
a.download='剧情记录-'+new Date().toISOString().slice(0,10)+'.txt';
document.body.appendChild(a);a.click();
setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},500);
aiToast('已导出 '+turns.length+' 回合');
}
function aiPlotClear(){
var turns=aiPlotTurns();
if(!turns.length){aiToast('已经是空的了',1);return}
if(typeof window.confirm==='function'&&!window.confirm('确定清空'+(aiPlotScope==='prev'?'上一局':'本局')+'的剧情记录吗？清空后不能恢复。'))return;
var l=aiPlotGet();
if(aiPlotScope==='prev')l.prev=null;else l.turns=[];
aiPlotSet(l);aiPlotRender();aiToast('已清空');
}
/* ---- 开发者面板（设置 › 开发者）：工具调用日志 + 当前状态 + 开发开关 ---- */
function aiDevLogOpen(){aiDevRender();var B=aiBridge();if(B.openScr)B.openScr('aiDevLog');else{var p=aiEl('aiDevLog');if(p)p.classList.add('on')}}
function aiDevStateText(){
if(!AIS)return '当前没有进行中的游戏。';
var L=[];
L.push('回合：'+(AIS.turn||0)+' · 场景：'+(AIS.scene||'—')+' · 背景：'+(AIS.bg||'—')+' · 音乐：'+(AIS.bgm||'—')+' · 天气：'+(AIS.weather||'—')+' · 时间：'+(AIS.time||'—'));
var slots=(AIS.slots||[]).map(function(s){return s?(s.id+'（'+(s.e||'?')+'）'):'?'}).join(' / ')||'无';
L.push('在场立绘：'+slots);
var aff=[];for(var k in (AIS.aff||{}))aff.push(aiLineName(k)+':'+AIS.aff[k]);L.push('好感：'+(aff.join(' ')||'—'));
var swp=[];for(var k in (AIS.swp||{}))if(AIS.swp[k])swp.push(aiLineName(k));L.push('性转中：'+(swp.join('、')||'无'));
L.push('道具：'+((AIS.items||[]).length)+' 件 · 约定：'+((AIS.promises||[]).length)+' 条 · 成就：'+((AIS.ach||[]).length)+' 个 · 中途选择：'+((AIS.midChoices||[]).length)+' 条');
L.push('上回合操作：'+((AIS.lastToolCalls||[]).join('、')||'无'));
var fl=aiDevFlags();L.push('开发者开关：工具失败弹提示 '+(fl.showToolErr?'开':'关')+' · 强制生成 CG '+(fl.forceCG?'已设置（下一回合）':'未设置')+' · // 管理员命令 '+(fl.adminCmd?'开':'关'));
try{L.push('系统提示词长度：'+AI_ENGINE.buildSystemPrompt().length+' 字')}catch(e){}
return L.join('\n');
}
function aiDevRender(){
var st=aiEl('aiDevState');if(st)st.textContent=aiDevStateText();
var list=aiEl('aiDevList');if(!list)return;
var f=(aiEl('aiDevFilter')?aiEl('aiDevFilter').value||'':'').trim().toLowerCase();
var l=aiDevLogGet();
list.innerHTML='';
if(!l.turns.length){var em=document.createElement('div');em.className='hint';em.textContent='还没有工具调用记录。玩一回合，AI 的工具调用都会记在这里。';list.appendChild(em);return}
var shown=0;
l.turns.slice().reverse().forEach(function(t){
var d=document.createElement('div');d.className='ai-plot-turn';
var h=document.createElement('div');h.className='ai-plot-head';
var b=document.createElement('b');b.textContent='第 '+t.turn+' 回合';h.appendChild(b);
var tm=document.createElement('span');tm.className='ai-plot-time';tm.textContent=(t.time?new Date(t.time).toLocaleString():'')+(t.scene?' · '+t.scene:'');h.appendChild(tm);
d.appendChild(h);
var box=document.createElement('div');box.className='ai-dev-lines';
var lines=[];
(t.results||[]).forEach(function(r){
lines.push({cls:r.ok?'ok':'bad',text:(r.ok?'✓ ':'✗ ')+r.tool+'：'+(r.ok?(aiToolSummary(r)||r.tool):('失败：'+(r.error||'未知错误')))});
});
if(!lines.length)(t.tools||[]).forEach(function(x){lines.push({cls:'',text:'· '+x})});
if(t.changes&&t.changes.length)lines.push({cls:'',text:'— 变化：'+t.changes.join('；')});
if(f&&lines.map(function(x){return x.text}).join('\n').toLowerCase().indexOf(f)<0&&('第'+t.turn+'回合').indexOf(f)<0)return;
lines.forEach(function(x){var p=document.createElement('div');if(x.cls)p.className=x.cls;p.textContent=x.text;box.appendChild(p)});
d.appendChild(box);list.appendChild(d);shown++;
});
if(!shown){var nm=document.createElement('div');nm.className='hint';nm.textContent='没有匹配的记录。';list.appendChild(nm)}
}
function aiDevLogExport(){
var l=aiDevLogGet();var L=['工具调用日志（开发者调试用）','导出时间：'+new Date().toLocaleString(),''];
l.turns.forEach(function(t){
L.push('—— 第 '+t.turn+' 回合 '+(t.time?new Date(t.time).toLocaleString():'')+(t.scene?' · 场景 '+t.scene:''));
(t.results||[]).forEach(function(r){L.push((r.ok?'[OK] ':'[FAIL] ')+r.tool+(r.ok?(' '+(aiToolSummary(r)||'')):(' '+(r.error||''))))});
if(t.changes&&t.changes.length)L.push('变化：'+t.changes.join('；'));
L.push('');
});
aiDownloadText(L.join('\n'),'工具调用日志.txt');
}
function aiDevExportData(){
var data={exportedAt:new Date().toISOString(),devFlags:aiDevFlags(),state:AIS,devLog:aiDevLogGet().turns};
aiDownloadText(JSON.stringify(data,null,2),'调试数据.json');
}
function aiDevSyncSwitches(){
var seg=aiEl('aiDevErrSeg');
if(seg){var on=aiDevFlag('showToolErr');seg.querySelectorAll('button').forEach(function(b){var v=b.dataset.v==='1';b.classList.toggle('on',v===on);b.setAttribute('aria-pressed',v===on?'true':'false')})}
var fb=aiEl('aiDevForceCGBtn');
if(fb)fb.textContent=aiDevFlag('forceCG')?'已设置：下一回合强制生成 CG（点一下取消）':'下一回合强制生成 CG';
var aseg=aiEl('aiDevAdminSeg');
if(aseg){var aon=aiDevFlag('adminCmd');aseg.querySelectorAll('button').forEach(function(b){var v=b.dataset.v==='1';b.classList.toggle('on',v===aon);b.setAttribute('aria-pressed',v===aon?'true':'false')})}
}
/* ---- 结局 ---- */
function aiEndGame(eid,epilogue){
if(!AIS||AIS.ended)return; /* m17：AI 同时调 endGame 工具又填 ending 字段时，只跑一遍 */
if(typeof aiGoneIds==='function')aiGoneIds(AIS).forEach(function(_gid){var _gc=CHARACTERS[_gid];if(!_gc)return;[_gc.name,_gc.short].forEach(function(_gn){if(_gn&&_gn!==AIS.pn)epilogue=String(epilogue||'').split(_gn).join('同学')})}); /* 角色锁：结局尾声里消失角色的名字抹掉 */
var e=AI_ENDINGS[eid]||{n:'AI 结局',tag:'AI'};
AIS.ended=true;AIS.busy=false;AIS.endingPlan=null; /* 打出结局了：目标已达成，后日谈可以重新定 */
/* 同一局可以打出多个结局：每个都记进 endings、memo、近期事件（后日谈里 AI 靠这些知道自己打过什么结局） */
if(!Array.isArray(AIS.endings))AIS.endings=[];
AIS.endings.push({id:eid,n:e.n,turn:AIS.turn,epilogue:String(epilogue||'').slice(0,160)});
if(!Array.isArray(AIS.memos))AIS.memos=[];
AIS.memos.push({t:AIS.turn,m:'【打出结局《'+e.n+'》】'+String(epilogue||'').slice(0,50),a:''});
if(!Array.isArray(AIS.events))AIS.events=[];
AIS.events.push({turn:AIS.turn,time:Date.now(),kind:'ending',text:'打出了结局《'+e.n+'》'});
aiUnwireMenu(); /* 打结局了：菜单接线还给剧本模式 */
aiSyncDateHud(); /* 打结局了：HUD 日期也藏起来（后日谈继续时会再亮） */
aiSyncPotionBtn(); /* m13：打结局了，药水按钮同步一次 */
aiEl('box').classList.remove('on');aiEl('menu').classList.remove('on');aiEl('chs').classList.remove('on');aiEl('aiFree').classList.remove('on');
aiEl('eT').textContent='AI 结局 · '+e.tag;aiEl('eN').textContent=e.n;
aiEl('eG').textContent='AI 模式 · 第 '+AIS.turn+' 回合';
aiEl('eC').textContent=epilogue||'';
aiEl('eChart').innerHTML='';
aiEl('eB').textContent='回到标题';
var ec=aiEl('eCont');if(ec)ec.style.display=''; /* 结局卡片：「继续这个故事」和「回到标题」并列 */
aiEl('endc').classList.add('on');
var B=aiBridge();if(B.playBgm)B.playBgm(eid==='ai_distant'||eid==='ai_bitter'?'Melancholy2':eid==='ai_funny'?'Funny1':eid==='ai_open'?'Healing2':'Happy1');
aiAchUnlock('ai_end');
aiSave();
}
/* ---- 继续这个故事（后日谈）----
   结局卡片上的按钮：这一局恢复可继续，AI 收到「已经打过《某某结局》」的记忆。
   后日谈没有回合数门槛：想玩可以一直玩，AI 先写结局后的日常、一直写下去也行，
   想出新结局时再出，不出也行；上一轮删掉的那个回合数门槛不要加回来。 */
function aiContinueEnding(){
if(!AIS||!AIS.ended)return;
var last=(AIS.endings&&AIS.endings.length)?AIS.endings[AIS.endings.length-1]:null;
AIS.ended=false;AIS.busy=false;
AIS.epiFrom=AIS.turn;
AIS.options=[];
var ec=aiEl('eCont');if(ec)ec.style.display='none';
aiEl('endc').classList.remove('on');
window.XYL_AI_MODE=true;
aiWireMenu();
aiEl('aiBadge').classList.add('on');aiEl('aiFree').classList.add('on');
aiSyncPotionBtn();
aiPlotRecord({turn:AIS.turn,time:Date.now(),playerAction:'',scene:AIS.scene,event:'▶ 继续这个故事：后日谈开始'+(last?'（已打过《'+last.n+'》）':''),lines:[],options:[],aff:[],cg:[],changes:[]});
aiSave();
aiDoTurn('（结局'+(last?'《'+last.n+'》':'')+'已经打出，玩家选择继续这个故事：现在是结局之后的后日谈，请先写结局后的日常。）',false);
}
/* 读到一个已经打出结局的存档：重新显示结局卡片（带「继续这个故事」），而不是卡在没有选项的空画面 */
function aiReshowEnd(){
var last=(AIS.endings&&AIS.endings.length)?AIS.endings[AIS.endings.length-1]:null;
var e=(last&&AI_ENDINGS[last.id])||{n:(last&&last.n)||'AI 结局',tag:'AI'};
aiEl('box').classList.remove('on');aiEl('menu').classList.remove('on');aiEl('chs').classList.remove('on');aiEl('aiFree').classList.remove('on');
aiEl('eT').textContent='AI 结局 · '+e.tag;aiEl('eN').textContent=e.n;
aiEl('eG').textContent='AI 模式 · 第 '+AIS.turn+' 回合';
aiEl('eC').textContent=(last&&last.epilogue)||'';aiEl('eChart').innerHTML='';
aiEl('eB').textContent='回到标题';
var ec=aiEl('eCont');if(ec)ec.style.display='';
aiEl('endc').classList.add('on');
}
/* ---- 回溯（真回退）----
   快照 AIS.snaps：每回合开局前留一张（最近 20 张），只存小字段——
   回合号/好感/背景/音乐/场景/立绘/性别/性转/登场/摘要/后日谈起点/CG 数/选项/上次行动。
   history/memos/events/endings/items/CG 都按回合号截断，不用整份拷贝，存档不会被快照撑爆。
   还原的字段：回合号、全部好感、场景、背景、音乐、时钟（日期/时段/具体时刻 clockMin）、在场立绘（常一江服装+表情、同学+表情+站位）、
   性转状态、登场记录、长期记忆 memo、故事摘要、近期事件、已打结局、后日谈起点、CG 数、选项、
   上次行动、背包道具、CG 会话图、道具图。回溯后 AI 上下文只含还原点及以前（history/memos/events
   都截断了），再加一条一次性的【回溯提示】告诉 AI 玩家回溯了、之后的剧情作废。 */
var AI_SNAP_MAX=20, aiItemImgSession={};
function aiSnapTake(){
if(!AIS)return;
var sn={turn:AIS.turn,aff:JSON.parse(JSON.stringify(AIS.aff||{})),bg:AIS.bg,bgm:AIS.bgm,weather:AIS.weather||'clear',time:AIS.time||'noon',scene:AIS.scene,
gameDate:AIS.gameDate||'2026-09-01',timeSlot:AIS.timeSlot||'morning',clockMin:(typeof AIS.clockMin==='number'&&!isNaN(AIS.clockMin))?AIS.clockMin:null, /* 回溯连时钟一起还回去：日期、时段、具体时刻（clockMin）三样都存——HUD 的 HH:MM 和上下文【当前时间】都以 clockMin 为准，只存时段的话回溯后时刻还停在未来 */
slots:JSON.parse(JSON.stringify((typeof aiSlots==='function'?aiSlots(AIS):(AIS.slots||[])))),sex:AIS.sex||'b',
swp:JSON.parse(JSON.stringify(AIS.swp||{})),met:JSON.parse(JSON.stringify(AIS.met||{})),
genderLog:JSON.parse(JSON.stringify(AIS.genderLog||[])),
lastToolCalls:(AIS.lastToolCalls||[]).slice(),
summary:AIS.summary||'',epiFrom:(AIS.epiFrom===undefined?null:AIS.epiFrom),endingPlan:AIS.endingPlan||null,cgCount:AIS.cgCount||0,
options:(AIS.options||[]).slice(),lastAction:AIS.lastAction||'',
rel:JSON.parse(JSON.stringify(AIS.rel||{})),affCap:JSON.parse(JSON.stringify(AIS.affCap||{})),affCapCount:JSON.parse(JSON.stringify(AIS.affCapCount||{})),
chapters:JSON.parse(JSON.stringify(AIS.chapters||[])),phoneMsgs:JSON.parse(JSON.stringify(AIS.phoneMsgs||[])),
promises:JSON.parse(JSON.stringify(AIS.promises||[])),
fxbw:!!AIS.fxbw,fxbars:!!AIS.fxbars,fxblood:!!AIS.fxblood,fxflicker:!!AIS.fxflicker,fxglitch:!!AIS.fxglitch,aiAchLastTurn:AIS.aiAchLastTurn||0};
if(!Array.isArray(AIS.snaps))AIS.snaps=[];
var ix=-1;AIS.snaps.forEach(function(s,i){if(s.turn===sn.turn)ix=i});
if(ix>=0)AIS.snaps[ix]=sn;else AIS.snaps.push(sn);
while(AIS.snaps.length>AI_SNAP_MAX)AIS.snaps.shift();
}
/* 好感页签读的是引擎的 AIAFF（getAff），而 AI 回合的好感只存在 AIS.aff 里：
   每次变化/续档/回溯后都把 AIS.aff（除常一江外）同步过去，回溯删掉的好感也要清零。 */
var aiAffSyncedIds=[];
function aiSyncAffToBridge(){
var B=aiBridge();if(!B||!B.setAffOther)return;
var aff=(AIS&&AIS.aff)||{},seen={};
Object.keys(aff).forEach(function(id){if(id==='cyj')return;seen[id]=1;B.setAffOther(id,aff[id]||0)});
aiAffSyncedIds.forEach(function(id){if(!seen[id])B.setAffOther(id,0)});
aiAffSyncedIds=Object.keys(seen);
/* 好感上限也同步给引擎（setAff/setAffOther 按各人上限截断；好感页按各人上限画条） */
if(B.setAffCap){['cyj','ljy','yxk','lxt','ctr','zny','zmy','zzy','wym','lsr','tqz','wzw','zab','gmx','wyx','wmh','lyh'].forEach(function(id){B.setAffCap(id,aiAffCap(id))})}
}
/* 读档/回溯恢复前清台：存档里若残留已锁定消失角色的立绘槽位（旧存档/锁前记录），直接撤下别再画出来 */
function aiCleanGoneSlots(){
if(!AIS||typeof aiGoneIds!=='function')return;
var gone=aiGoneIds(AIS);if(!gone.length)return;
if(Array.isArray(AIS.slots))AIS.slots=AIS.slots.filter(function(sl){return gone.indexOf((typeof aiResolveId==='function')?aiResolveId(sl.id):sl.id)<0});
gone.forEach(function(id){if(AIS.met)delete AIS.met[id]});
}
function aiApplyStateToEngine(){
var B=aiBridge();
var _cySlot=(typeof aiSlotOf==='function'?aiSlotOf(AIS,'cyj'):null);
var _cyO=(_cySlot&&_cySlot.o)||'sch',_cd=(_cyO==='jul'||_cyO==='mad')?_cyO:'';
if(B.initV)B.initV({pn:AIS.pn,pg:AIS.pg,sex:AIS.sex||'b',aff:(AIS.aff&&AIS.aff.cyj)||0,chaos:0,fr:0,neg:0,swp:JSON.parse(JSON.stringify(AIS.swp||{})),cd:_cd,villain:!!AIS.villain,roleplayChar:AIS.roleplay||null});
aiSyncAffToBridge();
if(B.setInGame)B.setInGame(true);
if(B.setBg)B.setBg(AIS.bg||'07_school_gate_sakura');
if(B.setWeather)B.setWeather(AIS.weather||'clear',AIS.time||'noon');
if(!(typeof aiPlayerSprOn==='function'&&aiPlayerSprOn()))aiPlayerSprHide(); /* 开关关着时读档/回溯恢复也不让主角上台 */
aiCleanGoneSlots();
if(B.setSprite)(typeof aiSlots==='function'?aiSlots(AIS):(AIS.slots||[])).forEach(function(s){B.setSprite(s.id,s.e||'nrm',s.side,s.o,s.g)});
if(B.playBgm&&AIS.bgm)B.playBgm(AIS.bgm);
if(B.fx){if(AIS.fxbw)B.fx('bw');else B.fx('bwoff');if(AIS.fxbars)B.fx('bars');else B.fx('barsoff');if(AIS.fxblood)B.fx('blood');else B.fx('bloodoff');if(AIS.fxflicker)B.fx('flicker');else B.fx('flickeroff');if(AIS.fxglitch)B.fx('glitch');else B.fx('glitchoff')} /* 黑白/黑边/血红/闪烁/故障状态跟着存档/快照走（回溯/读档恢复） */
if(B.refreshHud)B.refreshHud();
}
function aiMarkPlotUndone(targetTurn,undone){
var l=aiPlotGet();
(l.turns||[]).forEach(function(t){if(t.turn>targetTurn)t.undone=true});
l.turns.push({turn:targetTurn,time:Date.now(),playerAction:'',scene:AIS.scene,event:'↶ 回溯到第 '+targetTurn+' 回合，之后的 '+undone+' 回合剧情作废。',lines:[],options:[],aff:[],cg:[],changes:[]});
aiPlotSet(l);
}
function aiBacktrackTo(targetTurn){
if(!AIS)return false;
aiMidChoiceCb=null; /* 回溯：作废回合的中途选项等待（正在等玩家选时点了回溯，旧回调不能再响） */
if(AIS.busy){aiToast('等这回合写完再回溯',1);return false}
targetTurn=Math.max(0,Math.min(targetTurn,AIS.turn));
var snaps=AIS.snaps||[],sn=null;
for(var i=snaps.length-1;i>=0;i--){if(snaps[i].turn===targetTurn){sn=snaps[i];break}}
if(!sn){aiToast('这一回合超出回溯范围（只保留最近 '+AI_SNAP_MAX+' 回合）',1);return false}
if(targetTurn===AIS.turn){aiToast('已经是这一回合了',1);return false}
var undone=AIS.turn-targetTurn;
AIS.turn=sn.turn;AIS.aff=JSON.parse(JSON.stringify(sn.aff));AIS.bg=sn.bg;AIS.bgm=sn.bgm;AIS.weather=sn.weather||'clear';AIS.time=sn.time||'noon';AIS.scene=sn.scene;
AIS.gameDate=sn.gameDate||'2026-09-01';AIS.timeSlot=sn.timeSlot||'morning';
AIS.clockMin=(typeof sn.clockMin==='number'&&!isNaN(sn.clockMin))?sn.clockMin:((typeof AI_SLOT_CANON!=='undefined'&&AI_SLOT_CANON[AIS.timeSlot])||480); /* 具体时刻跟着快照回去；旧快照没存 clockMin 时按时段落到 canonical 时间，别把回溯前的时刻留着 */
aiSyncDateHud(); /* 时钟跟着快照回去 */
AIS.slots=JSON.parse(JSON.stringify(sn.slots||[]));AIS.sex=sn.sex;
AIS.swp=JSON.parse(JSON.stringify(sn.swp));AIS.met=JSON.parse(JSON.stringify(sn.met));
AIS.genderLog=JSON.parse(JSON.stringify(sn.genderLog||[])).filter(function(g){return (g.turn||0)<=targetTurn});
AIS.lastToolCalls=(sn.lastToolCalls||[]).slice(); /* 上回合操作记录跟着快照走，回溯后不留作废回合的操作 */
AIS.summary=sn.summary;AIS.epiFrom=sn.epiFrom;AIS.endingPlan=sn.endingPlan||null;AIS.cgCount=sn.cgCount;
AIS.options=sn.options.slice();AIS.lastAction=sn.lastAction;
AIS.rel=JSON.parse(JSON.stringify(sn.rel||{}));AIS.affCap=JSON.parse(JSON.stringify(sn.affCap||{}));AIS.affCapCount=JSON.parse(JSON.stringify(sn.affCapCount||{}));
AIS.chapters=JSON.parse(JSON.stringify(sn.chapters||[])).filter(function(c){return (c.turn||0)<=targetTurn});
AIS.phoneMsgs=JSON.parse(JSON.stringify(sn.phoneMsgs||[])).filter(function(m){return (m.turn||0)<=targetTurn});
AIS.promises=JSON.parse(JSON.stringify(sn.promises||[])).filter(function(p){return (p.turn||0)<=targetTurn}).map(function(p){if(p.done!==false&&(p.doneTurn||0)>targetTurn){p.done=false;delete p.doneTurn}return p}); /* 回溯点之后才立的约定消失；回溯点之后才完成/取消的约定恢复成未完成 */
AIS.fxbw=!!sn.fxbw;AIS.fxbars=!!sn.fxbars;AIS.fxblood=!!sn.fxblood;AIS.fxflicker=!!sn.fxflicker;AIS.fxglitch=!!sn.fxglitch;AIS.aiAchLastTurn=sn.aiAchLastTurn||0;
AIS.history=(AIS.history||[]).filter(function(h){return h.turn<=targetTurn});
AIS.memos=(AIS.memos||[]).filter(function(m){return m.t<=targetTurn});
AIS.events=(AIS.events||[]).filter(function(e){return (e.turn||0)<=targetTurn});
AIS.midChoices=(AIS.midChoices||[]).filter(function(c){return (c.turn||0)<=targetTurn}); /* 回溯点之后的中途选择作废 */
AIS.endings=(AIS.endings||[]).filter(function(e){return (e.turn||0)<=targetTurn});
AIS.items=(AIS.items||[]).filter(function(it){return (it.givenAt||0)<=targetTurn});
AIS.snaps=snaps.filter(function(s){return s.turn<=targetTurn});
aiCGSession=aiCGSession.filter(function(c){return (c.turn||0)<=targetTurn});
Object.keys(aiItemImgSession).forEach(function(k){if(!AIS.items.some(function(it){return it.id===k}))delete aiItemImgSession[k]});
AIS.ended=false;AIS.busy=false;
AIS.backtrackNote='玩家回溯到了第 '+targetTurn+' 回合。之后的 '+undone+' 回合剧情已经作废，不要提及、不要记得、不要复述；从第 '+targetTurn+' 回合结束时的状态继续写。';
aiMarkPlotUndone(targetTurn,undone);
aiApplyStateToEngine();
if(!aiMenuWired)aiWireMenu();
window.XYL_AI_MODE=true;
var ec=aiEl('endc');if(ec)ec.classList.remove('on');
var eCont=aiEl('eCont');if(eCont)eCont.style.display='none';
aiEl('aiBadge').classList.add('on');aiEl('aiFree').classList.add('on');
aiSyncPotionBtn();
aiSave();aiRenderItems();
var last=AIS.history[AIS.history.length-1];
aiPlotCloseRestore();
if(last){var tObj=last.turnObj||{lines:last.lines||[],options:last.options||AIS.options};
aiShowTurn(tObj,function(){aiShowOptions((tObj.options&&tObj.options.length)?tObj.options:(AIS.options&&AIS.options.length?AIS.options:['继续','（自由输入）']))});}
else{aiShowTurn({lines:[{kind:'narrate',speaker:'',text:'回到了故事的开端。',done:true}]},function(){aiShowOptions(['重新开始本局','（自由输入）'])});}
aiToast('↶ 已回到第 '+targetTurn+' 回合，之后的 '+undone+' 回合已作废');
return true;
}
function aiBacktrackOne(){
if(!AIS||AIS.turn<=0){aiToast('已经在开局了，没法再往回退',1);return false}
return aiBacktrackTo(AIS.turn-1);
}
function aiBacktrackOpen(){
if(!AIS){aiToast('还没有开始 AI 故事',1);return}
var l=aiEl('rwl');if(!l)return;
l.innerHTML='';
var hint=aiEl('rwh');
if(hint)hint.textContent='回到之前某个回合重新选：好感、场景、立绘、音乐、道具都会还原到那一回合，之后的剧情作废，AI 也不会再记得。点一行直接跳回去，也可以按「回退一回合」一步一步退。';
var one=document.createElement('button');one.className='rwi';one.id='aiBackOne';
one.innerHTML='<b>↶ 回退一回合</b><span>回到第 '+Math.max(0,AIS.turn-1)+' 回合（当前第 '+AIS.turn+' 回合）</span>';
one.onclick=function(e){e.stopPropagation();if(aiBacktrackOne()){var rw=aiEl('rw');if(rw)rw.classList.remove('on')}};
l.appendChild(one);
var snaps=(AIS.snaps||[]).slice().sort(function(a,b){return b.turn-a.turn});
if(!snaps.length){var em=document.createElement('p');em.className='hint';em.textContent='还没有可以回溯的回合。';l.appendChild(em)}
snaps.forEach(function(sn){
if(sn.turn>=AIS.turn)return;
var h=(AIS.history||[]).filter(function(x){return x.turn===sn.turn})[0];
var b=document.createElement('button');b.className='rwi';
var t=document.createElement('b');t.textContent='第 '+sn.turn+' 回合 · '+(sn.scene||'');
var s=document.createElement('span');s.textContent=h&&h.playerAction?('你选了：'+h.playerAction):(sn.turn===0?'开局':'（这一回合）');
var m=document.createElement('em');
var opts=h&&h.turnObj&&h.turnObj.options?h.turnObj.options:(h&&h.options)||sn.options||[];
m.textContent=opts.length?('当时选项：'+opts.join(' / ').slice(0,60)):'';
b.appendChild(t);b.appendChild(s);if(m.textContent)b.appendChild(m);
b.onclick=function(e){e.stopPropagation();aiBacktrackTo(sn.turn);var rw=aiEl('rw');if(rw)rw.classList.remove('on')};
l.appendChild(b);
});
var B=aiBridge();if(B.openScr)B.openScr('rw');else{var p=aiEl('rw');if(p)p.classList.add('on')}
}
/* ---- 道具（背包）----
   item={id,name,desc,to,givenAt,imageUrl?}；base64 图只放内存 aiItemImgSession，不进存档
   （和 CG 同一条规则：aiSave 会把 data: 开头的 imageUrl 清掉）。 */
function aiItemImgUrl(it){
if(!it)return '';
if(aiItemImgSession[it.id])return aiItemImgSession[it.id];
return it.imageUrl||'';
}
function aiRenderItems(){
var list=aiEl('aiItemsList');if(!list)return;
var items=(AIS&&AIS.items)||[];
list.innerHTML='';
if(!items.length){list.innerHTML='<p class="hint">还没有道具。AI 觉得合适时，会给你道具（比如一杯豆浆），也会给你画一张小图；回溯到道具出现之前，它就会消失。</p>';return}
items.forEach(function(it){
var d=document.createElement('div');d.className='rwi';
var u=aiItemImgUrl(it);
if(u){var im=document.createElement('img');im.src=u;im.alt=it.name;im.style.cssText='max-width:120px;max-height:120px;border-radius:8px';im.onerror=function(){im.remove()};d.appendChild(im)}
var b=document.createElement('b');b.textContent=it.name;d.appendChild(b);
var s=document.createElement('span');s.textContent=it.desc||'';d.appendChild(s);
var m=document.createElement('em');m.textContent=(it.givenAt?('第 '+it.givenAt+' 回合获得'):('开局就有'))+(it.to&&it.to!=='player'?' · 给了'+AI_ENGINE.nameOf(it.to):'');d.appendChild(m);
if(it.use){var ub=document.createElement('button');ub.className='dbtn';ub.textContent='✦ 使用';ub.onclick=function(e){e.stopPropagation();aiUseUsableItem(it)};d.appendChild(ub)}
d.onclick=function(e){e.stopPropagation();aiShowItem(it)};
list.appendChild(d);
});
}
function aiOnItem(it){aiToast('🎒 获得道具：'+it.name);aiRenderItems()}
/* 背包里能使用的道具：点“使用”就执行 use 效果、进剧情记录、扣掉一件（消耗品，用完就没了）。 */
function aiUseUsableItem(it){
if(!AIS||!window.XYL_AI_MODE)return;
if(!it||!it.use)return;
var use=it.use, err=(typeof aiValidateItemUse==='function')?aiValidateItemUse(use):null;
if(err){aiToast('这件道具现在用不了：'+err,1);return}
var ix=(AIS.items||[]).indexOf(it);
function _consume(){if(ix>=0){AIS.items.splice(ix,1)}aiRenderItems();aiSave()}
if(use.type==='affection'){
var r=callTool('addAffection',{id:use.id,delta:use.delta},{bridge:aiBridge(),state:AIS,turnNo:AIS.turn,onAffection:function(id,d,nv){
var B=aiBridge();if(B.sfx)B.sfx(d>0?'heart':'down');
if(id!=='cyj')aiSyncAffToBridge();
if(AI_ROMANCE.indexOf(id)>=0&&nv>=50)aiAchUnlock('ai_heart'); /* 心动：任意一位可攻略角色好感到 50，不只常一江 */
}});
if(!r||!r.ok){aiToast('使用失败：'+(r&&r.error||'未知错误'),1);return}
_consume();
var nm=CHARACTERS[use.id]?CHARACTERS[use.id].name:use.id;
var evTxt='🎒 使用了道具：'+it.name+'（'+nm+'的好感 '+(use.delta>0?'+':'')+use.delta+'，现在 '+r.now+' / '+aiAffCap(use.id)+'）。';
aiToast('🎒 使用了'+it.name+'：'+nm+'的好感 '+(use.delta>0?'+':'')+use.delta,1);
AIS.summary=((AIS.summary?AIS.summary+' ':'')+'（'+evTxt+'）').slice(-900);
if(!Array.isArray(AIS.memos))AIS.memos=[];
AIS.memos.push({t:AIS.turn,m:'玩家使用了'+it.name+'：'+nm+'的好感 '+(use.delta>0?'+':'')+use.delta,a:''});
aiPlotRecord({turn:AIS.turn,time:Date.now(),playerAction:'',scene:AIS.scene,event:evTxt,lines:[],options:[],aff:[{id:use.id,delta:use.delta,now:r.now}],cg:[],changes:[]});
aiSave();
return;
}
if(use.type==='swap'){
if((AI_SWAPPABLE||[]).indexOf(use.id)<0){aiToast('这件道具现在用不了',1);return}
if(Date.now()<aiPotionCd){aiToast('等一下再用',1);return} /* 药水 1500ms 共用冷却：先拦住，别把道具扣了却没变 */
_consume();
aiPotionSwap(use.id); /* 走药水面板同一套：变性 + genderLog + 剧情记录 + 特效 */
return;
}
if(use.type==='text'){
_consume();
var txt=String(use.text||'');
aiToast('🎒 '+txt,1);
AIS.summary=((AIS.summary?AIS.summary+' ':'')+'（玩家使用了'+it.name+'：'+txt+'）').slice(-900);
if(!Array.isArray(AIS.memos))AIS.memos=[];
AIS.memos.push({t:AIS.turn,m:'玩家使用了'+it.name,a:''});
aiPlotRecord({turn:AIS.turn,time:Date.now(),playerAction:'',scene:AIS.scene,event:'🎒 使用了道具：'+it.name+'——'+txt,lines:[],options:[],aff:[],cg:[],changes:[]});
aiSave();
return;
}
}
function aiItemImage(it,prompt){
if(typeof aiCfgHasImage!=='function'||!aiCfgHasImage())return;
var cfg=aiCfgGet('img');
AI_ENGINE.callImage(prompt,cfg).then(function(r){
if(!r||!r.url)return;
if(String(r.url).indexOf('data:')===0)aiItemImgSession[it.id]=r.url;else it.imageUrl=r.url;
aiRenderItems();aiSave();
}).catch(function(){/* 图片失败就只显示文字，不弹窗、不卡回合 */});
}
function aiShowItem(it){
var u=aiItemImgUrl(it);
if(u)aiShowCG(u,it.name+' · '+String(it.desc||''));
else aiToast('🎒 '+it.name+'：'+String(it.desc||'（没有图）'));
}
/* ---- 回到标题 / 剧本模式 ---- */
/* 回标题要先弹窗确认：走引擎的 confirmBox（桥接，engine 的 IIFE 里不是全局）；
   点取消什么都不做，别回标题、别清状态。剧本模式菜单的 mTitle 本来就有确认，文案和它一致。 */
function aiConfirmToTitle(){
var B=aiBridge();
if(B.confirmBox)B.confirmBox('回到标题画面？（AI 存档会自动保存）',aiToTitle);
else aiToTitle();
}
function aiToTitle(){
aiMidChoiceCb=null; /* 回标题：中途选项的等待作废 */
var _ec=aiEl('eCont');if(_ec)_ec.style.display='none';
aiCGHide(); /* 回标题：CG 生成提示也清掉 */
aiUnwireMenu();aiUnhide(); /* 菜单接线还给剧本模式，隐藏状态也清掉 */
aiSyncPotionBtn(); /* m13：回标题了，药水按钮按在不在局里同步一次 */
var B=aiBridge();
if(B.toTitle)B.toTitle();
else{
window.XYL_AI_MODE=false;
aiEl('aiFree').classList.remove('on');aiEl('aiBadge').classList.remove('on');
aiEl('aiSetup').classList.remove('on');aiEl('aiGal').classList.remove('on');
aiEl('title').classList.add('on');
aiEl('box').classList.remove('on');aiEl('menu').classList.remove('on');aiEl('chs').classList.remove('on');
aiEl('endc').classList.remove('on');
}
aiSyncDateHud(); /* 回标题了：HUD 日期也藏起来（模式已清掉，同步会把它藏起来） */
}
/* ---- 变性记录 genderLog：每次变性记一条 {id, from, to, turn, via} ----
   存进 AIS（跟存档走）+ 快照（跟回溯走）；buildAiContext 每回合用它拼【性别状态】。
   turn 取“正在打的回合号”：生成中 AIS.turn 还是上一回合（busy=true 时 +1），
   播完/等点时 AIS.turn 已经是本回合。调用方必须在改 AIS.sex/AIS.swp 之前记，
   from 是改之前的性别。 */
function aiGenderTurnNo(){var t=(AIS?(AIS.turn||0):0)+((AIS&&AIS.busy)?1:0);return t<1?1:t}
function aiRecordGender(id,to,via){
if(!AIS)return;
var from=(typeof AI_ENGINE!=='undefined'&&AI_ENGINE.genderNow)?AI_ENGINE.genderNow(AIS,id):'男';
if(from===to)return;
if(!Array.isArray(AIS.genderLog))AIS.genderLog=[];
AIS.genderLog.push({id:id,from:from,to:to,turn:aiGenderTurnNo(),via:via||'药水'});
}
/* ---- 药水按钮：点一下打开药水面板（#aiPotion），里面是所有能变性的人、点谁变谁；
   按钮文案就是“🧪 药水”，不带性别——括号里的性别只代表常一江一个人，跟面板里其他人没关系，是误导。
   面板每行自己的现在/本来性别和“点一下变成…”是对的，不用动。下面 aiPotion 是面板里常一江那行点的换性（引擎 swapGender）。---- */
var aiPotionCd=0;
function aiPotion(){
if(AIS&&AIS.villain){aiToast('反派线里药水失效了',1);return} /* 反派线：药水整个失效 */
if(!aiPotionAllowed()){aiToast('选选项的时候才能用药水',1);return}
var now=Date.now();if(now<aiPotionCd)return;aiPotionCd=now+1500;
var B=aiBridge();if(!B.swapGender){aiToast('当前版本不支持变身',1);return}
/* 角色锁：常一江消失了变不了；锁了性转版的变不成女生；锁了原版的变不回男生 */
if(window.XYL_AI_MODE&&AIS){
if(typeof aiIsGone==='function'&&aiIsGone(AIS,'cyj')){aiToast('常一江本局已被锁定消失',1);return}
var _toGirl=(AIS.sex!=='g');
if(typeof aiLockBlocksSwap==='function'&&aiLockBlocksSwap(AIS,'cyj',_toGirl)){aiToast(_toGirl?'常一江已锁性转版，不可变性':'常一江已锁原版，不可变回',1);return}
}
var sex=B.swapGender();
if(B.fx)B.fx('flash');if(B.sfx)B.sfx('magic');
var isGirl=sex==='g';
aiToast(isGirl?'⚠ 常一江喝下药水，变成了女生……！':'⚠ 常一江喝下药水，变回男生了！',1);
var btn=aiEl('potionBtn');if(btn)btn.textContent='🧪 药水'; /* 按钮只是打开药水面板，不跟任何一个人的性别 */
if(window.XYL_AI_MODE&&AIS){
aiRecordGender('cyj',isGirl?'女':'男','药水'); /* 先记（读的是改之前的 AIS.sex），再改 */
AIS.sex=sex;
var _pc=((AIS.genderLog||[]).filter(function(g){return g.id==='cyj'})).length; /* 这是第几次变（刚记完这条） */
AIS.summary=((AIS.summary?AIS.summary+' ':'')+'（常一江喝下药水，变成了'+(isGirl?'女生':'男生')+'。）').slice(-900);
if(!Array.isArray(AIS.memos))AIS.memos=[];
AIS.memos.push({t:aiGenderTurnNo(),m:'玩家让常一江喝下药水，他/她变成了'+(isGirl?'女生':'男生'),a:''});
/* M7：药水事件只记剧情记录 + 故事摘要 + AIS.events（buildAiContext 会喂给 AI），
   不再往 AIS.history 里推一条——之前那条和上一回合 turn 号重复，
   还会变成一条空 assistant 消息发给 API（有的接口直接 400）。 */
aiPlotRecord({turn:aiGenderTurnNo(),time:Date.now(),playerAction:'',scene:AIS.scene,event:'🧪 常一江喝下药水，变成了'+(isGirl?'女生':'男生')+'（第 '+_pc+' 次）。',lines:[],options:[],aff:[],cg:[],changes:[]});
aiSave();
aiRenderPotion(); /* 药水面板开着时，行里的性别也要跟着变 */
}
}
/* 药水门禁：只有选项层显示时（#chs 带 on，出选项后、玩家还没选）才能用药水；
   打字中、AI 生成中、播剧情时药水按钮灰掉点不了。aiPotion/aiPotionSwap/aiPotionOpen
   开头都先判一次，不在选项时间就弹提示并返回；背包里喝药水走 aiPotion，也一起禁。
   其他能使用的道具（affection/text）不受影响。 */
function aiPotionAllowed(){var c=aiEl('chs');return !!(c&&c.classList.contains('on'))}
function aiSyncPotionBtn(){
var B=aiBridge(), btn=aiEl('potionBtn');if(!btn)return;
if(AIS&&AIS.villain){btn.style.display='none';return} /* 反派线：药水按钮整个藏起来 */
var inGame=B.getInGame?B.getInGame():false;
var titleOn=aiEl('title')&&aiEl('title').classList.contains('on');
var anyPanel=document.querySelector('.scr.on:not(#title)');
btn.style.display=(inGame&&!titleOn&&!anyPanel)?'':'none';
btn.disabled=!aiPotionAllowed(); /* 不在选项时间就灰掉点不了（disabled 的按钮不响应点击） */
btn.textContent='🧪 药水'; /* 按钮是打开药水面板（里面点谁变谁），文案不跟任何一个人的性别 */
}
/* ---- 药水面板：每个可变性角色各一行，点一下变一个，互不影响 ----
   行：主角（你）+ 常一江（同桌）+ 有性转版立绘的同学（AI_SWAPPABLE 减去这两位）。每行显示名字、现在性别/
   本来性别、已变性次数，点一下切性别：常一江走 aiPotion（引擎 swapGender），
   主角和同学直接改 V.swp + AIS.swp 并重画在场立绘；都记 genderLog + 事件 + memo + 剧情记录，
   下回合 buildAiContext 的【性别状态】会告诉 AI。 */
function aiRenderPotion(){
var list=aiEl('aiPotionList');if(!list||!AIS)return;
list.innerHTML='';
var rows=[{id:'player',name:'主角',sub:'你'},{id:'cyj',name:'常一江',sub:'同桌'}];
(AI_SWAPPABLE||[]).forEach(function(id){if(id==='cyj'||id==='player')return;if(AIS.roleplay&&id===AIS.roleplay)return; /* 扮演模式：本人就是主角那行，不再单列 */rows.push({id:id,name:CHARACTERS[id]?CHARACTERS[id].name:id,sub:CHARACTERS[id]?CHARACTERS[id].role:''})});
rows.forEach(function(rw){
/* 角色锁：两版都锁（消失）的角色不显示；只锁了一版的显示但点不了 */
if(typeof aiIsGone==='function'&&aiIsGone(AIS,rw.id))return;
var _lk=(typeof aiLockOf==='function')?aiLockOf(AIS,(AIS.roleplay&&rw.id==='player')?AIS.roleplay:rw.id):{pre:false,post:false}; /* 扮演模式：主角行的锁就是扮演角色的锁 */
var cur=(typeof AI_ENGINE!=='undefined'&&AI_ENGINE.genderNow)?AI_ENGINE.genderNow(AIS,rw.id):'男';
var orig=rw.id==='cyj'?'男':(rw.id==='player'?((AIS.pg==='f')?'女':'男'):((CHARACTERS[rw.id]&&CHARACTERS[rw.id].gender)||'男'));
var cnt=((AIS.genderLog||[]).filter(function(g){return g.id===rw.id})).length;
var b=document.createElement('button');b.className='rwi';
var t=document.createElement('b');t.textContent=rw.name+(rw.sub?'（'+rw.sub+'）':'');
var s=document.createElement('span');s.textContent='现在：'+cur+'　本来：'+orig+(cnt?'　已变性 '+cnt+' 次':'');
var m=document.createElement('em');
if(_lk.pre&&!_lk.post){m.textContent='已锁原版：开局即性转，不可变回';b.disabled=true}
else if(_lk.post&&!_lk.pre){m.textContent='已锁性转版：不可变性';b.disabled=true}
else if(AIS.roleplay&&rw.id==='player'){t.textContent=CHARACTERS[AIS.roleplay].name+'（你扮演的）';m.textContent=cur===orig?('点一下变成'+(orig==='女'?'男':'女')):('点一下变回'+orig)} /* 扮演模式：主角就是他，药水照常用（锁在 aiPotionSwap 里按他的锁判） */
else m.textContent=cur===orig?('点一下变成'+(orig==='女'?'男':'女')):('点一下变回'+orig);
b.appendChild(t);b.appendChild(s);b.appendChild(m);
b.onclick=function(e){e.stopPropagation();if(rw.id==='cyj')aiPotion();else aiPotionSwap(rw.id)};
list.appendChild(b);
});
}
function aiPotionOpen(){
if(!AIS)return;
if(AIS.villain){aiToast('反派线里药水失效了',1);return} /* 反派线：药水面板打不开 */
if(!aiPotionAllowed()){aiToast('选选项的时候才能用药水',1);return}
aiRenderPotion();
var B=aiBridge();
if(B.openScr)B.openScr('aiPotion');
else{var p=aiEl('aiPotion');if(p)p.classList.add('on')}
}
function aiPotionSwap(id){
if(AIS&&AIS.villain){aiToast('反派线里药水失效了',1);return} /* 反派线：药水整个失效 */
if(AIS&&AIS.roleplay&&id===AIS.roleplay)id='player'; /* 扮演模式：对本人用药 = 对主角用药 */
if(!aiPotionAllowed()){aiToast('选选项的时候才能用药水',1);return}
var now=Date.now();if(now<aiPotionCd)return;aiPotionCd=now+1500;
if(!AIS||!window.XYL_AI_MODE)return;
if((AI_SWAPPABLE||[]).indexOf(id)<0)return;
var B=aiBridge(), V=B.getV?B.getV():null;
var curSw=!!(AIS.swp&&AIS.swp[id]), toSw=!curSw;
/* 角色锁：消失的变不了；锁了性转版的变不成性转版；锁了原版的变不回原版（道具药水也走这里，一起拦） */
if(typeof aiIsGone==='function'&&aiIsGone(AIS,id)){aiToast('这个角色本局已被锁定消失',1);return}
if(typeof aiLockBlocksSwap==='function'&&aiLockBlocksSwap(AIS,id,toSw)){aiToast(toSw?'这个角色已锁性转版，不可变性':'这个角色已锁原版，不可变回',1);return}
var orig=id==='player'?((AIS.pg==='f')?'女':'男'):((CHARACTERS[id]&&CHARACTERS[id].gender)||'男');
/* 主角的 swp.player=true 就是女版（开局选女时建档就是 true），不是“和本来性别相反”；
   所以 toSw=true→女、false→男，不能拿 orig 翻。其他角色沿用老算法。 */
var toGender=id==='player'?(toSw?'女':'男'):(toSw?(orig==='女'?'男':'女'):orig);
if(AIS.roleplay&&id==='player'){var _prTo=(toGender!==CHARACTERS[AIS.roleplay].gender);if(typeof aiLockBlocksSwap==='function'&&aiLockBlocksSwap(AIS,AIS.roleplay,_prTo)){aiToast(_prTo?'主角已锁性转版，不可变性':'主角已锁原版，不可变回',1);return}} /* 扮演模式：锁按扮演角色的那份判 */
var nm=id==='player'?'主角':(CHARACTERS[id]?CHARACTERS[id].name:id);
aiRecordGender(id,toGender,'药水'); /* 先记（读的是改之前的 AIS.swp），再改 */
if(V){V.swp=V.swp||{};V.swp[id]=toSw}
AIS.swp=AIS.swp||{};AIS.swp[id]=toSw;
if(AIS.roleplay&&id==='player'){AIS.swp[AIS.roleplay]=(toGender!==CHARACTERS[AIS.roleplay].gender);var _pv=window.XYL_AI.getV();if(_pv){_pv.swp=_pv.swp||{};_pv.swp[AIS.roleplay]=AIS.swp[AIS.roleplay]}} /* 扮演模式：所扮角色的版本标记同步（立绘选文件靠它） */
var _slot=(typeof aiSlotOf==='function'?aiSlotOf(AIS,id):null);
if(_slot&&B.setSprite)B.setSprite(id,_slot.e||'nrm',_slot.side,(_slot.o||undefined),_slot.g);
if(B.fx)B.fx('flash');if(B.sfx)B.sfx('magic');
aiToast('🧪 '+nm+'喝下药水，变成了'+toGender+'。',1);
var _pc2=((AIS.genderLog||[]).filter(function(g){return g.id===id})).length; /* 这是第几次变（刚记完这条） */
var evTxt='🧪 '+nm+'喝下药水，变成了'+toGender+'（第 '+_pc2+' 次）。';
AIS.summary=((AIS.summary?AIS.summary+' ':'')+'（'+evTxt+'）').slice(-900);
if(!Array.isArray(AIS.memos))AIS.memos=[];
AIS.memos.push({t:aiGenderTurnNo(),m:'玩家让'+nm+'喝下药水，他/她变成了'+toGender,a:''});
aiPlotRecord({turn:aiGenderTurnNo(),time:Date.now(),playerAction:'',scene:AIS.scene,event:evTxt,lines:[],options:[],aff:[],cg:[],changes:[]});
aiSave();aiRenderPotion();
}
/* ---- 反派线固定开局：不随机抽、不 AI 现编、不让玩家自写 ----
   夜晚校园，郑老师和刘老师在场（🐴不在开局在场里，AI 后面回合再让她出场）；开局就是 🗡️ 加入反派小组。 */
function aiVillainOpening(){
return {id:'villain-'+Date.now().toString(36),
place:'10_school_night',
event:'晚自习后，夜晚的校园里，郑老师和刘老师把 🗡️ 叫到了教学楼后面：从今晚起，你就是反派小组的人了。',
hook:'教学楼后面很暗，只有远处路灯的光。郑老师抱着胳膊，刘老师手里捏着一串木珠子。',
chars:['zyj','lg']};
}
/* ---- AI 模式入口 ---- */
function aiBegin(){
/* 由 engine 的 sGo 钩子调用：此时 V 已由开局表单创建 */
var B=aiBridge(), V=B.getV?B.getV():{};
var opening=(V&&V.villain)?aiVillainOpening():aiPickOpening(); /* 反派线：固定开局，不抽正常开局 */
aiRoleSel=null; /* 每开一局，扮演选择从“原创主角”重新选 */
AIS=aiNewState(V.pn||'你',V.pg||'m',opening);
AIS.villain=!!(V&&V.villain); /* 反派线标志从引擎的 V 带过来 */
if(AIS.villain){AIS.timeSlot='night';AIS.time='night';AIS.clockMin=1200;} /* 反派开局是夜晚：时钟拨到晚上 8:00，别跟夜景对不上 */
if(AIS.villain){var _vIds=(typeof AI_ROMANCE!=='undefined')?AI_ROMANCE:['cyj','ljy','yxk','lxt','ctr','zny','zmy','zzy','wym','lsr','tqz','wzw','zab','gmx','wyx','wmh','lyh'];AIS.aff={};_vIds.forEach(function(id){AIS.aff[id]=-20;});} /* 反派线：所有人开局好感 -20 */
aiEnsureClock();aiSyncDateHud(); /* 新局时钟从 2026-09-01 早上起算，HUD 日期亮出来 */
AIS.openingObj=opening;
AIS.sex='b';
window.XYL_AI_MODE=true;
aiWireMenu(); /* 进 AI 模式就把正常菜单接成 AI 版 */
if(B.initV)B.initV({pn:AIS.pn,pg:AIS.pg,sex:'b',aff:AIS.villain?-20:0,chaos:0,fr:0,neg:0,swp:JSON.parse(JSON.stringify(AIS.swp||{})),villain:AIS.villain});
aiSyncAffToBridge(); /* 反派线：开局 -20 要同步给引擎侧 AIAFF，HUD/好感页才读得到（只写 AIS.aff 不够，HUD 读的是 getAff → AIAFF） */
if(B.setInGame)B.setInGame(true);
if(B.setBg)B.setBg('07_school_gate_sakura');
if(B.setWeather)B.setWeather('clear',AIS.villain?'night':'noon'); /* 新开一局：上一局的天气粒子/滤镜清掉，从晴朗·正午开始；反派线从夜晚开始 */
if(B.playBgm)B.playBgm(AIS.villain?'Dark1':'Upbeat1');
aiEl('aiBadge').classList.add('on');
aiEl('aiFree').classList.add('on');
aiSyncPotionBtn(); /* m13：进 AI 模式，同步一次药水按钮 */
aiShowSetup();
if(aiOpenMode==='ai')aiRefreshOpening(); /* AI 模式进设置面板就现编一个全新开局（失败/没 Key 时兜底固定开局）；自己写/固定模式不编 */
}
/* ---- 角色锁：开局前在开局面板里锁角色，分原版/性转版 ----
   aiCharLocks：{id:{pre,post}}，pre=锁原版（开局即性转、不可变回），post=锁性转版（不可变性），两版都锁=本局不存在。
   存在 localStorage（xyl_ai_charlocks）里，换设备/清数据就没了；开局时 aiStartFromOpening 把它抄进 AIS.charLock 再应用。
   可锁名单共 25 位：AI_SWAPPABLE 的 20 位 + 5 位老师（见 aiLockableIds）。老师没有性转版，只有一档：
   锁了=本局不存在，内部仍用 {pre:true,post:true} 两版同置走 aiIsGone，绝不能出现只锁一版的中间状态。
   主角两版不能都锁（主角消失了游戏没法玩），点第二版时弹提示不应用；
   下限（用户口径）：除主角外，必须至少留下一位角色的任意一个版本（性别）；老师没有版本之分，
   锁了就是整个人没了，不单独占名额——判断看“版本”不看“人头”：把这次操作假想应用后，
   若除主角外所有人都两版全锁（整个人没了），就拦下。 */
var AI_CHARLOCK_KEY='xyl_ai_charlocks';
var aiCharLocks={};
var aiLockCollapsed=true; /* 角色锁默认收起，点开才展开，别平铺占地方 */
try{var _cl=JSON.parse(localStorage.getItem(AI_CHARLOCK_KEY)||'{}');if(_cl&&typeof _cl==='object')aiCharLocks=_cl}catch(e){aiCharLocks={}}
function aiCharLockSave(){try{localStorage.setItem(AI_CHARLOCK_KEY,JSON.stringify(aiCharLocks))}catch(e){}}
function aiLockState(id){var l=aiCharLocks[id];return {pre:!!(l&&l.pre),post:!!(l&&l.post)}}
/* 老师名单（锁专用）：这五位没有性转版，绝不能加进 AI_SWAPPABLE 本身——药水名单、可性转数字（16）、
   提示词口径都靠 AI_SWAPPABLE，加了全乱。🐴（msh）绝不能进锁名单：普通线不能泄露她，反派线锁已全封禁。 */
var AI_LOCK_TEACHERS=['gp','hu','dean','zyj','lg'];
function aiLockableIds(){var ids=(typeof AI_SWAPPABLE!=='undefined')?AI_SWAPPABLE.slice():[];AI_LOCK_TEACHERS.forEach(function(id){if(ids.indexOf(id)<0)ids.push(id)});return ids}
function aiIsLockTeacher(id){return AI_LOCK_TEACHERS.indexOf(id)>=0}
/* 下限判断：假想把 id 的锁状态改成 nl 后，除主角外是否就一个人都不剩（人人两版全锁）。
   只要还有任意一位留着任意一个版本（老师留着=没锁），就不算“不剩”。 */
function aiLockWouldLeaveNone(id,nl){
var ids=aiLockableIds();
for(var i=0;i<ids.length;i++){
var cid=ids[i];if(cid==='player'||cid===id||cid===aiRoleSel)continue; /* 扮演角色就是主角，不占“至少留一位”的名额 */
var l=aiLockState(cid);
if(!(l.pre&&l.post))return false;
}
return !!(nl&&nl.pre&&nl.post);
}
function aiAnyLocks(){for(var k in aiCharLocks){var l=aiCharLocks[k];if(l&&(l.pre||l.post))return true}return false}
/* 锁或扮演一变，已生成的开局就作废：固定开局人物是写死的、直接禁用；AI 现编立刻按新设置重新生成开场。
   不然开始游戏用的还是改之前的开局——被锁的人还在开局里说话、扮演的人还被当成 NPC。 */
function aiSetupChanged(){
if(AIS&&AIS.villain)return;
if(aiOpenMode==='fixed'&&(aiRoleSel||aiAnyLocks())){aiSetOpenMode('ai');return} /* aiSetOpenMode 里会提示并重新生成 */
if(aiOpenMode==='ai'){aiCancelOpening();aiRefreshOpening()}
}
function aiGoneCharIds(){
var out=[];
Object.keys(aiCharLocks).forEach(function(id){var l=aiCharLocks[id];if(l&&l.pre&&l.post&&id!=='player')out.push(id)});
return out;
}
function aiGoneCharIdsState(st){
if(!st||!st.charLock)return [];
return Object.keys(st.charLock).filter(function(id){return id!=='player'&&st.charLock[id]&&st.charLock[id].pre&&st.charLock[id].post});
}
function aiLockEffectText(id){
var l=aiLockState(id);
if(id===aiRoleSel){if(l.pre)return '你演性转版，不可变回';if(l.post)return '你演原版，不可变性';return '你演原版'}
if(l.pre&&l.post)return '本局不出场';
if(l.pre)return '开局即性转，不可变回';
if(l.post)return '不可变性';
return '正常';
}
function aiRenderCharLocks(){
var box=aiEl('aiCharLocks');if(!box)return;
var tg=aiEl('aiLockToggle');
var sealed=!!(typeof AIS!=='undefined'&&AIS&&AIS.villain); /* 反派线：角色锁全封禁 */
var sec=aiEl('aiLockSec');if(sec)sec.classList.toggle('sealed',sealed);
if(sealed){
if(tg){tg.classList.remove('on');tg.classList.add('sealed');tg.innerHTML='🚫 角色锁（反派线已封禁）<span id="aiLockCount"></span>';}
var body=aiEl('aiLockBody');if(body)body.style.display='none';
box.innerHTML='';
aiLockCollapsed=true;
return;
}
if(tg){tg.classList.remove('sealed');tg.innerHTML='🔒 角色锁 <span id="aiLockCount"></span>';}
/* 伸缩：默认收起，点“🔒 角色锁”展开；收起时只显示已锁人数，不占地方 */
var body=aiEl('aiLockBody');if(body)body.style.display=aiLockCollapsed?'none':'';
var cnt=Object.keys(aiCharLocks).filter(function(id){var l=aiCharLocks[id];return l&&(l.pre||l.post)}).length;
var cc=aiEl('aiLockCount');if(cc)cc.textContent=cnt?('（已锁 '+cnt+' 人）'):'';
var tg=aiEl('aiLockToggle');if(tg)tg.classList.toggle('on',!aiLockCollapsed);
box.innerHTML='';
var ids=aiLockableIds();
ids.forEach(function(id){
var nm=id==='player'?'主角（你）':(CHARACTERS[id]?CHARACTERS[id].name:id);
var l=aiLockState(id);
if(aiRoleSel&&id==='player'){ /* 扮演模式：主角的锁就是扮演角色那一行，原创主角这行不适用 */
var rrow=document.createElement('div');rrow.className='ai-lock-row';
var rt=document.createElement('b');rt.textContent=nm;rrow.appendChild(rt);
var reff=document.createElement('span');reff.className='ai-lock-eff';reff.textContent='扮演模式下看扮演角色那行';rrow.appendChild(reff);
box.appendChild(rrow);return;
}
var row=document.createElement('div');row.className='ai-lock-row';
var t=document.createElement('b');t.textContent=nm+(id===aiRoleSel?'（主角·扮演中）':'');row.appendChild(t);
if(aiIsLockTeacher(id)){
/* 老师没有性转版：只有一个开关，锁了=本局不出场；内部两版同置/同清，不出现只锁一版的中间状态 */
var tb=document.createElement('button');tb.className='dbtn'+((l.pre&&l.post)?' on':'');tb.textContent=(l.pre&&l.post)?'已锁（本局不出场）':'锁（本局不出场）';
tb.title='老师没有性转版，只有一档：锁定后本局不会出现，再点一次取消';
tb.onclick=function(e){
e.stopPropagation();
var cur=aiLockState(id);
if(id===aiRoleSel&&!(cur.pre&&cur.post)){aiToast('扮演的角色就是主角，不能整位锁掉',1);return} /* 扮演模式：他就是你 */
if(!(cur.pre&&cur.post)&&aiLockWouldLeaveNone(id,{pre:true,post:true})){aiToast('至少要留一位角色',1);return} /* 锁了这位，除主角外就一个人都不剩了 */
if(cur.pre&&cur.post)delete aiCharLocks[id];else aiCharLocks[id]={pre:true,post:true};
aiCharLockSave();aiRenderCharLocks();aiSyncCustomCharsWithLocks();aiSetupChanged();
};
row.appendChild(tb);
var teff=document.createElement('span');teff.className='ai-lock-eff';teff.textContent=(l.pre&&l.post)?'本局不出场':'正常';row.appendChild(teff);
box.appendChild(row);
return;
}
var orig=id==='player'?((AIS&&AIS.pg==='f')?'女':'男'):(id==='cyj'?'男':((CHARACTERS[id]&&CHARACTERS[id].gender)||'男'));
var swName=orig==='女'?'男':'女';
[['pre','锁原版'],['post','锁性转版']].forEach(function(p){
var k=p[0],label=p[1];
var b=document.createElement('button');b.className='dbtn'+(l[k]?' on':'');b.textContent=label;
b.title=k==='pre'?('锁住'+orig+'版：开局就是'+swName+'版，不可变回'):('锁住'+swName+'版：不可变性，一直'+orig+'版');
b.onclick=function(e){
e.stopPropagation();
var cur=aiLockState(id);
if(!cur[k]&&(id==='player'||id===aiRoleSel)&&((k==='pre'&&cur.post)||(k==='post'&&cur.pre))){aiToast('主角两版不能都锁',1);return} /* 扮演角色就是主角，同一条规矩 */
var nl={pre:cur.pre,post:cur.post};nl[k]=!nl[k];
if(nl.pre&&nl.post&&id!=='player'&&id!==aiRoleSel&&aiLockWouldLeaveNone(id,nl)){aiToast('至少要留一位角色',1);return} /* 锁没最后一位的最后一个版本（主角/扮演角色不算在内） */
if(!nl.pre&&!nl.post)delete aiCharLocks[id];else aiCharLocks[id]=nl;
aiCharLockSave();aiRenderCharLocks();aiSyncCustomCharsWithLocks();aiSetupChanged();
};
row.appendChild(b);
});
var eff=document.createElement('span');eff.className='ai-lock-eff';eff.textContent=aiLockEffectText(id);row.appendChild(eff);
box.appendChild(row);
});
}
/* 自定义开局的在场角色跟角色锁联动：名单一人一项，勾选=这个人在场，以哪个版本出现由角色锁决定
   （锁原版→性转版在场、锁性转版→原版在场、都没锁→原版开局，性转靠局内药水）；
   只有两版都锁（本局不出场，老师被锁也是两版同置）才灰掉不可勾，灰掉时自动取消勾选 */
function aiSyncCustomCharsWithLocks(){
var box=aiEl('aiCustomChars');if(!box)return;
box.querySelectorAll('input[type=checkbox]').forEach(function(c){
var l=aiLockState(c.value), dis=!!(l.pre&&l.post)||c.value===aiRoleSel; /* 扮演中的人就是你，不能再作为 NPC 勾进在场名单 */
c.disabled=dis;
if(dis)c.checked=false;
var lb=c.parentNode;if(lb&&lb.classList)lb.classList.toggle('off',dis);
});
aiCustomFormRead();
}
/* ---- 扮演模式：在开局面板选一位现有角色来扮演，你就是 TA，本局没有转校生；
   不选（aiRoleSel=null）就是原创转校生主角。反派线不适用（主角固定 🗡️），面板里藏掉。
   开局时 aiStartFromOpening 把选择应用到 AIS（名字/性别/立绘映射/提示词都跟着变）。 ---- */
var aiRoleSel=null;
var aiRoleCollapsed=true; /* 角色扮演是折叠菜单：默认收起，只显示当前扮演谁；默认就是原创主角 */
function aiRenderRolePick(){
var box=aiEl('aiRolePick');if(!box)return;
var sec=aiEl('aiRoleSec');
if(AIS&&AIS.villain){if(sec)sec.style.display='none';aiRoleSel=null;var nt0=aiEl('aiRoleNote');if(nt0)nt0.textContent='';return}
if(sec)sec.style.display='';
var rbody=aiEl('aiRoleBody');if(rbody)rbody.style.display=aiRoleCollapsed?'none':'';
var rtg=aiEl('aiRoleToggle');if(rtg)rtg.classList.toggle('on',!aiRoleCollapsed);
var rcur=aiEl('aiRoleCur');if(rcur)rcur.textContent=aiRoleSel?('（当前：'+CHARACTERS[aiRoleSel].name+'）'):'（当前：原创主角）';
box.innerHTML='';
var mk=function(id,name,sub){
var b=document.createElement('button');b.type='button';b.className='ai-role-card'+(aiRoleSel===id?' on':'');
var th=aiCustomThumb(id||'player');
if(th){var im=document.createElement('img');im.src=th;im.alt='';im.loading='lazy';b.appendChild(im)}
var tx=document.createElement('span');tx.appendChild(document.createTextNode(name));
if(sub){var sm=document.createElement('small');sm.textContent=sub;tx.appendChild(sm)}
b.appendChild(tx);
b.onclick=function(e){e.stopPropagation();
aiRoleSel=id;
if(id){ /* 扮演的人不能再被锁、也不能作为 NPC 出现在自定义开局名单里：选了就清掉 */
if(aiCharLocks[id]&&aiCharLocks[id].pre&&aiCharLocks[id].post){delete aiCharLocks[id];aiCharLockSave()} /* 主角两版不能都锁：之前把他整位锁掉的，选他当主角时清掉；只锁一边保留着，决定你演哪个版本 */
aiCustomDraft.chars=(aiCustomDraft.chars||[]).filter(function(c){return c!==id});
}
aiRenderRolePick();aiRenderCharLocks();aiSyncCustomCharsWithLocks();aiSetupChanged();
};
box.appendChild(b);
};
mk(null,'原创主角','转校生 · 名字性别自定');
Object.keys(CHARACTERS).forEach(function(id){
if(id==='player'||id==='msh')return; /* 🐴 只在反派线存在，不能扮演 */
var c=CHARACTERS[id];
mk(id,c.name,(c.role||'')+' · '+c.gender);
});
var note=aiEl('aiRoleNote');
if(note)note.textContent=aiRoleSel?('将扮演 '+CHARACTERS[aiRoleSel].name+'：开局填的名字和性别会被 TA 的覆盖，本局没有转校生；TA 不会再作为 NPC 出现，别人都按老熟人跟你相处。演原版还是性转版看角色锁：锁他的原版 = 你演性转版，锁性转版 = 你演原版，两版不能都锁。'):'';
}
function aiShowSetup(){
var saved=aiLoad()||aiSlotLatest();
aiEl('aiContinue').style.display=saved?'':'none';
aiEl('aiSetup').classList.add('on');
var lt=aiEl('aiLockToggle');
if(lt)lt.onclick=function(e){e.stopPropagation();if(AIS&&AIS.villain){aiToast('反派线里角色锁封禁了',1);return}aiLockCollapsed=!aiLockCollapsed;aiRenderCharLocks()};
var rt=aiEl('aiRoleToggle');
if(rt)rt.onclick=function(e){e.stopPropagation();aiRoleCollapsed=!aiRoleCollapsed;aiRenderRolePick()};
aiRenderCharLocks(); /* 开局面板里的角色锁按上次的设置亮出来（默认收起） */
aiRenderRolePick(); /* 扮演选择也渲染出来（反派线自动藏掉） */
aiSetOpenMode(aiOpenMode); /* 按当前开局方式渲染面板：AI 现编 / 自己写 / 固定开局 */
}
function aiShowOpening(o,note){
o=aiScrubOpening(o); /* 角色锁：开局面板展示的就必须是清洗过的，消失的人名字都不出现 */
AIS.openingObj=o;
aiEl('aiOpenTxt').textContent=aiOpeningText(o);
aiOpenNote(note||'');
}
function aiOpenNote(t){var n=aiEl('aiOpenNote');if(n)n.textContent=t||''}
/* ---- AI 现编开局：调一次文字 API 编全新开局；没 Key、失败、超时都兜底固定开局，绝不卡死 ----
   aiOpeningGen 是代号：用户点了两次“重抽”，迟到的旧响应直接丢弃，只用最新一次的结果。 */
var aiOpeningGen=0, aiOpeningBusy=false, aiOpeningSig=''; /* aiOpeningSig：当前开局是按哪套锁/扮演生成的，切模式回来对不上就重编 */
/* ---- 开局三种方式：ai=AI 现编 / custom=自己写 / fixed=固定开局随机抽 ----
   自己写的草稿存在 aiCustomDraft 里，切模式、关面板都不会丢，再回来照样在。 */
var aiOpenMode='ai';
var aiCustomDraft={place:'07_school_gate_sakura',chars:['cyj'],text:''};
var aiCustomFormBuilt=false;
/* 自定义开局名单的立绘缩略图：从 AI_SPRITES 的文件清单里挑该角色原版的平常表情图（优先校服 sch、其次便服 cas）。
   常一江的文件前缀是 cyjb（不是 cyj），单独换算；王艺潇默认戴口罩版（sch），别挑到摘口罩的 opn。 */
function aiCustomThumb(id){
var prefix=id==='cyj'?'cyjb':id;
var files=(typeof AI_SPRITES!=='undefined'&&AI_SPRITES[id]&&AI_SPRITES[id].files)||[];
var pre='spr_'+prefix+'_',pick='';
['sch_nrm','cas_nrm'].forEach(function(suf){if(!pick&&files.indexOf(pre+suf)>=0)pick=pre+suf});
if(!pick)files.forEach(function(f){if(!pick&&f.indexOf(pre)===0&&/_nrm$/.test(f))pick=f});
if(!pick)files.forEach(function(f){if(!pick&&f.indexOf(pre)===0)pick=f});
return pick?aiAssetV('assets/sprites/'+pick+'.webp'):'';
}
function aiCustomFormBuild(){
if(aiCustomFormBuilt)return;aiCustomFormBuilt=true;
var sel=aiEl('aiCustomPlace');
if(sel&&(typeof AI_BG!=='undefined')){AI_BG.forEach(function(b){var o=document.createElement('option');o.value=b.n;o.textContent=b.n+'（'+String(b.d||'').slice(0,14)+'）';sel.appendChild(o)})}
var box=aiEl('aiCustomChars');
if(box&&(typeof CHARACTERS!=='undefined')){Object.keys(CHARACTERS).forEach(function(id){
if(id==='player')return;if(id==='msh')return; /* 🐴只在反派线出现，自定义开局（正常线）里不列；主角也不列 */
var mk=function(val,label){var lb=document.createElement('label');var cb=document.createElement('input');cb.type='checkbox';cb.value=val;lb.appendChild(cb);var th=aiCustomThumb(val);if(th){var im=document.createElement('img');im.className='ai-char-thumb';im.src=th;im.alt=label;im.loading='lazy';lb.appendChild(im)}lb.appendChild(document.createTextNode(label));box.appendChild(lb)};
mk(id,CHARACTERS[id].name); /* 一人一项、不分版本（用户定）：勾选=这个人在场，以哪个版本出现由角色锁决定 */
})}
aiSyncCustomCharsWithLocks(); /* 两版都锁的人（本局不出场）灰掉不可勾 */
if(sel)sel.addEventListener('change',function(){aiCustomDraft.place=sel.value});
if(box)box.addEventListener('change',function(){aiCustomFormRead()});
var tx=aiEl('aiCustomText');
if(tx)tx.addEventListener('input',function(){aiCustomDraft.text=tx.value});
}
function aiCustomFormRead(){
var sel=aiEl('aiCustomPlace'),tx=aiEl('aiCustomText'),box=aiEl('aiCustomChars');
if(sel)aiCustomDraft.place=sel.value;
if(tx)aiCustomDraft.text=tx.value;
if(box){var cs=[];box.querySelectorAll('input[type=checkbox]:checked').forEach(function(c){cs.push(c.value)});if(cs.length)aiCustomDraft.chars=cs}
}
function aiCustomFormFill(){
aiCustomFormBuild();
var sel=aiEl('aiCustomPlace'),tx=aiEl('aiCustomText'),box=aiEl('aiCustomChars');
if(sel)sel.value=aiCustomDraft.place||'07_school_gate_sakura';
if(tx)tx.value=aiCustomDraft.text||'';
if(box)box.querySelectorAll('input[type=checkbox]').forEach(function(c){c.checked=(aiCustomDraft.chars||[]).indexOf(c.value)>=0});
}
function aiSetOpenMode(m){
aiCustomFormRead(); /* 切模式前先把正在写的草稿存下来，别丢了 */
if(AIS&&AIS.villain){aiShowOpening(AIS.openingObj||aiVillainOpening(),'反派线开局固定：今晚加入反派小组，不可重抽、不可自写。');return} /* 反派线：开局方式锁死，不让切模式、不让重抽 */
var _fixBlocked=(m==='fixed'&&(aiRoleSel||aiAnyLocks()));
if(_fixBlocked){aiToast('锁了角色或选了扮演角色，不能用固定开局（固定开局的人物是写死的），已切回 AI 现编',1);m='ai'}
aiOpenMode=m;
['ai','custom','fixed'].forEach(function(k){var b=aiEl('aiMode'+(k==='ai'?'AI':k==='custom'?'Custom':'Fixed'));if(b)b.classList.toggle('on',k===m)});
var box=aiEl('aiCustomBox'),txt=aiEl('aiOpenTxt'),note=aiEl('aiOpenNote'),re=aiEl('aiReRoll');
if(m==='custom'){
if(box)box.style.display='';if(txt)txt.style.display='none';if(note)note.style.display='none';if(re)re.style.display='none';
aiCustomFormFill();
}else{
if(box)box.style.display='none';if(txt)txt.style.display='';if(note)note.style.display='';if(re)re.style.display='';
if(m==='fixed'){aiShowOpening(aiPickOpening(),'固定开局（随机抽一个）；点🎲可以换一个，点“开始 AI 故事”就按它开。')}
else if(m==='ai'){
var _sig=JSON.stringify(aiGoneCharIds())+'|'+(aiRoleSel||'');
if(AIS.openingObj&&!_fixBlocked&&aiOpeningSig===_sig)aiShowOpening(AIS.openingObj);else aiRefreshOpening()} /* 锁/扮演在自定义模式里改过，旧开局作废重编，别带着消失的人回来 */
}
}
function aiCallTimeout(promise,ms){
return Promise.race([promise,new Promise(function(_,rej){setTimeout(function(){rej(new Error('AI 编开局超时了'))},ms||60000)})]);
}
function aiGenOpening(){
if(AIS&&AIS.villain)return Promise.resolve({opening:aiVillainOpening(),ai:false,reason:'villain'}); /* 反派线：不开 AI 开局，固定就是那一个 */
if(!aiCfgHasText())return Promise.resolve({opening:aiPickOpening(),ai:false,reason:'noKey'});
var gen=++aiOpeningGen,cfg;
try{cfg=aiCfgGet('text')}catch(e){return Promise.resolve({opening:aiPickOpening(),ai:false,reason:'cfg'})}
var msgs=AI_ENGINE.buildOpeningMessages(aiGoneCharIds(), aiRoleSel); /* 角色锁：消失的角色开局里绝不能出现；扮演模式：扮演的人就是玩家，不进开局在场名单 */
function once(raw){
if(gen!==aiOpeningGen)throw new Error('__stale__');
var p=AI_ENGINE.parseOpening(raw,aiGoneCharIds()); /* 角色锁：开局里有消失的人整份作废，走修复重试/安全兜底 */
if(p.opening)return {opening:p.opening,ai:true};
return null;
}
return aiCallTimeout(AI_ENGINE.callText(msgs,cfg)).then(once).then(function(r){
if(r)return r;
var fix=msgs.concat([{role:'user',content:'上次输出不合要求，请只输出一个严格 JSON 对象，不要 markdown 代码块，不要任何其他文字。'}]);
return aiCallTimeout(AI_ENGINE.callText(fix,cfg)).then(once).then(function(r2){
return r2||{opening:aiPickOpening(),ai:false,reason:'bad'};
});
}).catch(function(e){
if(String(e&&e.message)==='__stale__')return {opening:null,ai:false,reason:'stale'};
return {opening:aiPickOpening(),ai:false,reason:String(e&&e.message||e).slice(0,60)};
});
}
function aiRefreshOpening(){
if(AIS&&AIS.villain){aiShowOpening(aiVillainOpening(),'反派线开局固定，不可重抽。');return} /* 反派线：🎲 重抽直接回到固定开局 */
if(aiOpeningBusy)return;
aiOpeningBusy=true;
var st=aiEl('aiStart'),re=aiEl('aiReRoll');
if(st)st.disabled=true;if(re)re.disabled=true;
aiEl('aiOpenTxt').textContent='AI 正在编一个全新开局…';
aiOpenNote('');
aiGenOpening().then(function(r){
aiOpeningBusy=false;
if(st)st.disabled=false;if(re)re.disabled=false;
if(!r.opening)return; /* 迟到的旧响应，已被新一次重抽取代 */
aiOpeningSig=JSON.stringify(aiGoneCharIds())+'|'+(aiRoleSel||'');
if(r.ai){aiShowOpening(r.opening)}
else{aiShowOpening(r.opening,r.reason==='noKey'?'未配文字 API，先用固定开局；去设置里填 Key 后点🎲换 AI 开局。':'AI 开局没编出来（'+r.reason+'），先用固定开局；点🎲可以重试。');
aiToast('AI 开局没编出来，先用固定开局',1)}
});
}
/* ---- 关开局面板：立刻生效；在途的 AI 编开局作废；开局还没开始就回标题 ----
   根因：sGo 进来时标题已被拿掉（title.classList.remove('on')），只剩开局面板；
   旧的关闭只做 closeScr，关完没有任何界面，开始游戏也点不到，看起来就是卡死。
   另外：关闭时不把在途请求作废，aiOpeningBusy 会卡住重进——重进时 aiRefreshOpening
   直接 return，开始按钮一直是灰的，直到旧请求落下（最长 2 分钟）。 */
function aiCancelOpening(){
aiOpeningGen++; /* 在途的响应变“迟到”，落下时按 __stale__ 丢弃，不写面板、不弹提示 */
aiOpeningBusy=false;
var st=aiEl('aiStart'),re=aiEl('aiReRoll');
if(st)st.disabled=false;if(re)re.disabled=false;
}
function aiCloseSetup(){
aiCustomFormRead(); /* 关面板前先把正在写的草稿存下来 */
aiCancelOpening();
aiEl('aiSetup').classList.remove('on');
if(!AIS||!AIS.history||!AIS.history.length){
/* 开局还没开始（故事只在 aiStartFromOpening / aiContinueSaved 里才开局，那两处不走这里）：
   回标题，别留在空白界面。注意：engine.js 整个包在 IIFE 里，toTitle 不是全局，
   必须走 aiToTitle（它调桥接 window.XYL_AI.toTitle），直接调 toTitle 是 undefined。 */
aiToTitle();
}
}
/* ---- 关设置后的兜底：别留在空白舞台 ----
   关设置时如果没有任何界面（没有 .scr 面板、对话框/选项/菜单/结局卡片都没开），
   说明是 aiDoTurn 没 API 那条路开的设置（或别的没 API 的入口），关掉就卡死。
   只在故事还没开始时恢复：局中途开设置，关掉后游戏界面本来就在下面，不动；
   标题上开设置，关掉后标题本来就在下面，也不触发。 */
function aiOnSettingsClosed(){
if(!window.XYL_AI_MODE)return;
if(document.querySelector('.scr.on'))return; /* 标题/开局/别的面板还在，不用管 */
var _vis=function(id){var e=aiEl(id);return !!(e&&e.classList.contains('on')&&getComputedStyle(e).display!=='none')};
if(_vis('box')||_vis('chs')||_vis('menu')||_vis('endc'))return; /* 对话/选项/菜单/结局还在，不用管 */
if(AIS&&AIS.history&&AIS.history.length)return; /* 已开局的局，游戏界面在下面，不用管 */
if(AIS&&AIS.openingObj){aiShowSetup();return} /* 还没开局：回开局面板再点开始 */
aiToTitle();
}
/* 开局时应用角色锁：把开局面板里设的 aiCharLocks 抄进 AIS.charLock；
   pre 锁（锁原版）的角色开局即性转（swp/sex 置成性转态，桥接的 V 一起同步，立绘直接就是性转版）；
   消失的角色从开局在场角色里去掉。o 是本次开局对象（可能还没写进 AIS.openingObj）。 */
function aiApplyCharLocks(o){
if(!AIS)return;
AIS.charLock={};
if(AIS.villain)return; /* 反派线：角色锁全封禁，localStorage 里上局正常线的锁绝不带进来 */
var _lockable=aiLockableIds();
Object.keys(aiCharLocks).forEach(function(id){
var l=aiCharLocks[id];if(!l||(!l.pre&&!l.post))return;
if(_lockable.indexOf(id)<0)return; /* 名单外的 id 不应用（手改 localStorage 也塞不进来，🐴 永远进不了锁） */
if(aiIsLockTeacher(id)){AIS.charLock[id]={pre:true,post:true};return} /* 老师没有性转版：强制两版同置=本局不存在，绝不能落到下面“pre 锁开局即性转”的路径上 */
AIS.charLock[id]={pre:!!l.pre,post:!!l.post};
});
var B=aiBridge(), V=B.getV?B.getV():null;
Object.keys(AIS.charLock).forEach(function(id){
var l=AIS.charLock[id];
if(l.pre&&!l.post){
if(id==='cyj'){AIS.sex='g';if(V)V.sex='g'}
else if(id==='player'){var _sw=(AIS.pg!=='f');AIS.swp=AIS.swp||{};AIS.swp.player=_sw;if(V){V.swp=V.swp||{};V.swp.player=_sw}}
else{AIS.swp=AIS.swp||{};AIS.swp[id]=true;if(V){V.swp=V.swp||{};V.swp[id]=true}}
}
});
/* 在场角色以哪个版本出现只看上面的角色锁（锁原版=性转开局、锁性转版/没锁=原版开局）：
   自定义开局的名单一人一项、不分版本，没有“勾性转版开局”这回事了，性转靠局内药水。 */
var gone=aiGoneCharIdsState(AIS);
if(gone.length&&o&&o.chars)o.chars=o.chars.filter(function(id){return gone.indexOf(id)<0});
if(gone.length&&AIS.openingObj&&AIS.openingObj.chars&&AIS.openingObj!==o)AIS.openingObj.chars=AIS.openingObj.chars.filter(function(id){return gone.indexOf(id)<0});
}
function aiStartFromOpening(){
if(AIS&&AIS.villain){/* 反派线：跳过自定义开局，直接用固定反派开局往下走 */}
else if(aiOpenMode==='custom'){
aiCustomFormRead();
var r=AI_ENGINE.buildCustomOpening(aiCustomDraft.place,aiCustomDraft.chars,aiCustomDraft.text);
if(r.error){aiToast(r.error,1);return} /* 自己写的开局没写内容/没选角色/场景不对时不开始 */
var _cuHit=aiOpeningNamesGone(r.opening,aiGoneCharIds());
if(_cuHit){aiToast('开局文字里提到了已锁定消失的角色（'+_cuHit+'），本局他不会出现，改一下再开始',1);return}
aiShowOpening(r.opening);
}
/* 没配文字 API 时先别关开局面板、也别改开局状态：直接往下走 aiDoTurn 会在里面开设置，
   关设置后标题/开局/对话全没了，只剩空白舞台。先 toast + 开设置，开局面板留在下面，
   填完关设置回来还能再点开始。aiDoTurn 里也有一道同样的校验，别动。 */
if(!aiCfgHasText()){aiToast('先在设置 › AI 设置里填文字 API 的 Key / Base / 模型',1);aiOpenSettingsAI();return}
var o=AIS.openingObj||aiPickOpening();
aiApplyCharLocks(o); /* 角色锁：抄进 AIS.charLock，pre 锁的开局即性转，消失的从在场角色里去掉 */
if(!o.chars||!o.chars.length||aiOpeningNamesGone(o,aiGoneCharIdsState(AIS))){o=aiPickOpening();aiApplyCharLocks(o);AIS.openingObj=o} /* 锁完在场空了、或开局文本还提着消失的人（改锁竞态/AI 不听话）：换安全开局，绝不带着他开始 */
/* 扮演模式应用：你就是选中的那个角色——名字/性别换成 TA 的、转校生不存在、TA 本人从开局在场 NPC 里去掉；
   他就是主角：演原版还是性转版看他的角色锁（锁原版=演性转版），引擎侧 V 同步（player 槽位的立绘映射靠 V.roleplayChar） */
if(aiRoleSel&&CHARACTERS[aiRoleSel]&&!AIS.villain){
var _rc=CHARACTERS[aiRoleSel];
AIS.roleplay=aiRoleSel;
AIS.pn=_rc.name;
AIS.pg=(_rc.gender==='女')?'f':'m';
AIS.swp=AIS.swp||{};
/* 演哪个版本看他的锁：锁原版（pre）=开局演性转版（aiApplyCharLocks 已按锁置好他的 swp/sex），没锁或锁性转版（post）=演原版。
   swp[本人] 记“现在是不是性转版”、swp.player 记“现在是不是女版”，都对齐到演的版本；他的锁留在 charLock 里（局内变性按它判），原创主角那份锁删掉不用。 */
var _lkR=(AIS.charLock&&AIS.charLock[aiRoleSel])||null;
var _swappedR=!!(_lkR&&_lkR.pre&&!_lkR.post);
AIS.swp[aiRoleSel]=_swappedR;
AIS.swp.player=_swappedR?(_rc.gender!=='女'):(_rc.gender==='女');
if(AIS.aff)delete AIS.aff[aiRoleSel]; /* 自己对自己没有好感度 */
if(AIS.charLock)delete AIS.charLock.player;
if(o.chars)o.chars=o.chars.filter(function(id){return id!==aiRoleSel});
var _bR=aiBridge();
if(_bR.initV)_bR.initV({pn:AIS.pn,pg:AIS.pg,sex:AIS.sex||'b',aff:(AIS.aff&&AIS.aff.cyj)||0,chaos:0,fr:0,neg:0,swp:JSON.parse(JSON.stringify(AIS.swp||{})),villain:false,roleplayChar:aiRoleSel});
}
AIS.opening=o.id;
AIS.openingText=aiOpeningText(o); /* m19：重抽/换开局后开局文本也要同步，不然上下文里的【开局】还是旧的 */
AIS.seed=o.id+'-'+Date.now();
AIS.bg='07_school_gate_sakura';
aiEl('aiSetup').classList.remove('on');
aiSyncDateHud(); /* 开局了：日期 HUD 亮出来（aiBegin 里调的时候 XYL_AI_MODE 还没置 true，HUD 是藏着的） */
var _bH=aiBridge();if(_bH.refreshHud)_bH.refreshHud(); /* 角色锁刚应用：左上角钉人按锁重算，别还钉着消失的人（开局前刷的那次锁还没进 AIS） */
var B=aiBridge();
if(B.setBg)B.setBg(o.place&&AI_BG_NAMES.indexOf(o.place)>=0?o.place:'07_school_gate_sakura');
if(B.setWeather)B.setWeather('clear',(AIS&&AIS.villain)?'night':'noon'); /* 按开局正式开局：上一局的天气粒子/滤镜清掉，从晴朗·正午开始；反派线从夜晚开始 */
AIS.bg=o.place||AIS.bg;AIS.scene=o.event;
aiPlotEnsureStory(); /* 新开一局：旧记录归档到「上一局」，本局从空开始记 */
aiPlotRecord({turn:0,time:Date.now(),opening:o.event+' '+(o.hook||''),scene:'',playerAction:'',lines:[],options:[],aff:[],cg:[],changes:[],tools:[],ending:null}); /* 开局事件单独记一条（第 0 条），不然剧情记录里开局那一节是空的 */
aiDoTurn('开局：'+o.event+' '+o.hook,false);
}
/* ---- 存档位面板：保存模式点槽存入（占用的槽连点两次确认覆盖），读取模式点槽读档；
   每槽带导出（下载 JSON）/导入（选 JSON 文件写回这个槽，导入即覆盖）。 ---- */
var aiSlotMode='load', aiSlotArm=0, aiSlotArmNew=0, aiSlotArmDel=0, aiSlotGo=null;
function aiOpenSlots(mode,go){
aiSlotMode=(mode==='save'||mode==='start')?mode:'load';aiSlotArm=0;aiSlotArmNew=0;aiSlotArmDel=0;
if(mode==='start')aiSlotGo=(typeof go==='function')?go:null;
aiRenderSlots();
var p=aiEl('aiSlots');if(p)p.classList.add('on');
}
function aiCloseSlots(){var p=aiEl('aiSlots');if(p)p.classList.remove('on')}
function aiSlotStartNew(n,overwrite){
if(overwrite){try{localStorage.removeItem(aiSlotKey(n))}catch(e){}}
aiSlotSet(n);
aiCloseSlots();
var go=aiSlotGo;aiSlotGo=null;
if(go)go();
}
function aiSlotSummaryHtml(inf){
if(!inf)return '<span class="ai-slot-empty">（空）</span>';
var tags=[];
if(inf.villain)tags.push('🗡️ 反派线');
else if(inf.roleplay&&typeof CHARACTERS!=='undefined'&&CHARACTERS[inf.roleplay])tags.push('扮演：'+CHARACTERS[inf.roleplay].name);
var when=inf.time?new Date(inf.time).toLocaleString('zh-CN',{hour12:false}):'';
return '<b>'+inf.pn+'</b> · '+(inf.date||'')+' · 第 '+(inf.turn||0)+' 回合'+(tags.length?' · '+tags.join(' '):'')+(when?'<br><span class="ai-slot-time">'+when+' 保存</span>':'');
}
function aiRenderSlots(){
var box=aiEl('aiSlotList');if(!box)return;
var ttl=aiEl('aiSlotTitle');if(ttl)ttl.textContent=(aiSlotMode==='save')?'💾 存档位 · 保存到':(aiSlotMode==='start')?'🎮 选择存档位 · 开始游戏':'📂 存档位 · 读取存档';
var hint=aiEl('aiSlotHint');if(hint)hint.textContent=(aiSlotMode==='start')?'选一个存档位开始：空位可以新建一局；有存档的位可以继续那一局，也可以覆盖掉重开一局。':'游戏会自动存档到「当前」存档位；在这里可以把这一局存到别的位、读取以前的存档。每个存档位还能导出成 JSON 文件带走，或把导出的文件导入回来。';
box.innerHTML='';
for(var n=1;n<=4;n++){(function(n){
var inf=aiSlotInfo(n);
var row=document.createElement('div');row.className='ai-slot-row';
var head=document.createElement('div');head.className='ai-slot-head';
head.innerHTML='存档位 '+n+(n===aiSlotCur()?' <span class="ai-slot-cur">当前</span>':'');
var body=document.createElement('div');body.className='ai-slot-body';body.innerHTML=aiSlotSummaryHtml(inf);
var acts=document.createElement('div');acts.className='ai-slot-acts';
var main=document.createElement('button');main.className='btn ai-slot-main';
if(aiSlotMode==='start'){
if(!inf){
main.textContent='＋ 新建存档';
main.onclick=function(e){e.stopPropagation();aiSlotStartNew(n,false)};
acts.appendChild(main);
var im2=document.createElement('button');im2.className='btn ai-slot-sub';im2.textContent='导入';
im2.onclick=function(e){e.stopPropagation();aiSlotImport(n)};
acts.appendChild(im2);
}else{
main.textContent='▶ 继续存档';
main.onclick=function(e){e.stopPropagation();aiCloseSlots();aiContinueSaved(n)};
acts.appendChild(main);
var ex2=document.createElement('button');ex2.className='btn ai-slot-sub';ex2.textContent='导出';
ex2.onclick=function(e){e.stopPropagation();aiSlotExport(n)};
acts.appendChild(ex2);
acts.appendChild(aiSlotDelBtn(n));
}
}else if(aiSlotMode==='save'){
main.textContent=inf?((aiSlotArm===n)?'再点一次确认覆盖':'存入（覆盖）'):'存入';
main.onclick=function(e){e.stopPropagation();aiSlotDoSave(n)};
}else{
main.textContent='读取';main.disabled=!inf;
main.onclick=function(e){e.stopPropagation();if(!inf)return;var p2=aiEl('aiSlots');if(p2)p2.classList.remove('on');aiContinueSaved(n)};
}
if(aiSlotMode!=='start'){
acts.appendChild(main);
var ex=document.createElement('button');ex.className='btn ai-slot-sub';ex.textContent='导出';ex.disabled=!inf;
ex.onclick=function(e){e.stopPropagation();aiSlotExport(n)};
var im=document.createElement('button');im.className='btn ai-slot-sub';im.textContent='导入';
im.onclick=function(e){e.stopPropagation();aiSlotImport(n)};
acts.appendChild(ex);acts.appendChild(im);
if(inf)acts.appendChild(aiSlotDelBtn(n));
}
row.appendChild(head);row.appendChild(body);row.appendChild(acts);
box.appendChild(row);
})(n)}
}
function aiSlotDelete(n){
var inf=aiSlotInfo(n);
var doDel=function(){
try{localStorage.removeItem(aiSlotKey(n))}catch(e){}
aiRenderSlots();
aiToast('存档位 '+n+' 的存档已删除');
};
var B=aiBridge();
if(B.confirmBox){
B.confirmBox('确定要删除存档位 '+n+' 的存档吗？'+(inf?('（'+inf.pn+' · 第 '+(inf.turn||0)+' 回合）'):'')+'删掉就没了，没法恢复。想在这个位重开，先删掉它，再新建或导入。',doDel,{y:'删除',n:'取消'});
}else{doDel()}
}
function aiSlotDelBtn(n){
var del=document.createElement('button');del.className='btn ai-slot-sub';
del.textContent='删除';
del.onclick=function(e){e.stopPropagation();aiSlotDelete(n)};
return del;
}
function aiSlotDoSave(n){
var inf=aiSlotInfo(n);
if(inf&&aiSlotArm!==n){aiSlotArm=n;aiRenderSlots();aiToast('存档位 '+n+' 已有存档，再点一次确认覆盖',1);return}
aiSlotArm=0;
aiSlotSet(n);
aiSave();
aiRenderSlots();
aiToast('已存入存档位 '+n);
}
function aiSlotExport(n){
var raw=aiSlotRaw(n);if(!raw){aiToast('这个存档位是空的',1);return}
var inf=aiSlotInfo(n);
try{
var blob=new Blob([raw],{type:'application/json'});
var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='学院路物语-存档'+n+'-'+(inf?inf.pn:'')+'.json';
document.body.appendChild(a);a.click();
setTimeout(function(){try{URL.revokeObjectURL(a.href);a.remove()}catch(e){}},500);
aiToast('存档位 '+n+' 已导出');
}catch(e){aiToast('导出失败了',1)}
}
var aiImportSlot=0;
function aiSlotImport(n){
aiImportSlot=n;
var f=aiEl('aiImportFile');if(!f)return;
f.value='';f.click();
}
function aiSlotImportFile(file){
var n=aiImportSlot;if(!n||!file)return;
var rd=new FileReader();
rd.onload=function(){
try{
var obj=JSON.parse(String(rd.result||''));
if(!obj||typeof obj!=='object'||!obj.state||typeof obj.state!=='object')throw new Error('bad');
localStorage.setItem(aiSlotKey(n),JSON.stringify(obj));
if(!aiLoad(n))throw new Error('bad2');
aiRenderSlots();
aiToast('已导入到存档位 '+n);
}catch(e){aiToast('导入失败：这不是有效的存档文件',1)}
};
rd.onerror=function(){aiToast('导入失败：读不到这个文件',1)};
rd.readAsText(file);
}
function aiContinueSaved(n){
var s=null;
if(n>=1&&n<=4){s=aiLoad(n);if(s)aiSlotSet(n)}
if(!s){s=aiLoad();if(!s){var _lt=aiSlotLatest();if(_lt){s=aiLoad(_lt);if(s)aiSlotSet(_lt)}}}
if(!s){aiToast('没有找到 AI 存档',1);return}
/* 续档先把标题拿掉（和 sGo 一样）：不然 #title 还盖在舞台上（.scr z-40），
   重播的台词点不动、选项出不来；aiSyncPotionBtn 也会因为 titleOn 而把药水按钮藏起来。
   #bCont 直达续档时就卡在这里。三种续档入口（#bCont/#aiContinue/mLoad）都走这里，一处修全覆盖。 */
var _ttl=aiEl('title');if(_ttl)_ttl.classList.remove('on');
['aiSetup','setup'].forEach(function(id){var _e=aiEl(id);if(_e)_e.classList.remove('on')});
AIS=s;AIS.busy=false; /* 存档里可能还记着 busy=true（存档时回合还没收尾），续档先清掉 */
aiEnsureClock(); /* 续档时钟按存档里的日期时段亮出来（aiSyncDateHud 要等 XYL_AI_MODE 置 true 后再调，不然 HUD 是藏着的） */
/* 旧存档的 events 可能是空的（变性事件只记在剧情记录里）：从本局剧情记录里
   把事件重建出来，AI 下一回合照样能看到，别丢了变性那条。 */
if((!AIS.events||!AIS.events.length)&&typeof aiPlotGet==='function'){
try{
var _pl=aiPlotGet();
(_pl.turns||[]).forEach(function(t){if(typeof aiPlotEntryEvents==='function')aiPlotEntryEvents(t).forEach(function(e){AIS.events.push(e)})});
while(AIS.events.length>20)AIS.events.shift();
}catch(err){}
}
aiPlotEnsureStory(); /* 续档：如果记录不属于这局，旧记录归档到「上一局」 */
aiSnapTake(); /* 续档也留一个快照，读档后能往回退 */
window.XYL_AI_MODE=true;
aiSyncDateHud(); /* 续档日期 HUD 亮出来 */
aiWireMenu(); /* 续档也把正常菜单接成 AI 版 */
var B=aiBridge();
var _cySlot2=(typeof aiSlotOf==='function'?aiSlotOf(AIS,'cyj'):null);
var _cyO=(_cySlot2&&_cySlot2.o)||'sch',_cd=(_cyO==='jul'||_cyO==='mad')?_cyO:'';
if(B.initV)B.initV({pn:AIS.pn,pg:AIS.pg,sex:AIS.sex||'b',aff:(AIS.aff&&AIS.aff.cyj)||0,chaos:0,fr:0,neg:0,swp:JSON.parse(JSON.stringify(AIS.swp||{})),cd:_cd,villain:!!AIS.villain,roleplayChar:AIS.roleplay||null});
aiSyncAffToBridge();
if(B.setInGame)B.setInGame(true);
if(B.setBg)B.setBg(AIS.bg||'07_school_gate_sakura');
if(B.setWeather)B.setWeather(AIS.weather||'clear',AIS.time||'noon');
if(!(typeof aiPlayerSprOn==='function'&&aiPlayerSprOn()))aiPlayerSprHide(); /* 开关关着时续档也不让主角上台 */
aiCleanGoneSlots(); /* 角色锁：存档里残留的消失角色立绘不恢复上台 */
if(B.setSprite)(typeof aiSlots==='function'?aiSlots(AIS):(AIS.slots||[])).forEach(function(s){B.setSprite(s.id,s.e||'nrm',s.side,s.o,s.g)});
if(B.playBgm&&AIS.bgm)B.playBgm(AIS.bgm);
if(B.refreshHud)B.refreshHud();
aiEl('aiSetup').classList.remove('on');
aiEl('aiBadge').classList.add('on');
aiEl('aiFree').classList.add('on');
aiSyncPotionBtn(); /* m13：续档进 AI 模式，同步一次药水按钮 */
if(AIS.ended){aiReshowEnd();return}
var last=AIS.history[AIS.history.length-1];
if(last){aiShowTurn({lines:last.lines&&last.lines.length?last.lines:null,speaker:last.speaker,dialogue:last.dialogue,narration:last.narration||''},function(){
/* M8：读档优先用存档里的选项（AIS.options，没有就用上一回合 turnObj 里的），别只剩通用「继续」 */
aiShowOptions((AIS.options&&AIS.options.length)?AIS.options:(last.options||(last.turnObj&&last.turnObj.options)||['继续','（自由输入）']));
})}else{aiDoTurn('（继续）',false)}
}
/* ---- 设置面板：AI 设置 ----
   文字/图片两栏只有只读展示（当前模型名 + Base + Key 是否已填），
   Base / Key / 模型名一律在模型库里改，这里不放任何输入框。 */
function aiSyncSettings(){
var t=aiCfgGet('text'), im=aiCfgGet('img');
var cur=function(id,cfg){
var e=aiEl(id);if(!e)return;
e.textContent=(cfg._modelName?cfg._modelName+' · ':'')+(cfg.model||'—')+'（'+(cfg.base||'—')+'）　Key：'+(cfg.apiKey?'● 已填':'○ 未填');
};
cur('aiTCur',t);cur('aiICur',im);
if(typeof aiRenderLib==='function')aiRenderLib();
if(typeof aiRenderModelSelects==='function')aiRenderModelSelects();
}
/* ---- 文字/图片设置里的「从模型库选择」下拉框 ---- */
function aiRenderModelSelects(){
if(typeof aiModelsFor!=='function')return;
[['text','aiTSelect'],['img','aiISelect']].forEach(function(pair){
var kind=pair[0], sel=aiEl(pair[1]);if(!sel)return;
var list=aiModelsFor(kind), active=aiModelActive(kind);
sel.innerHTML='';
if(!list.length){
var o=document.createElement('option');o.value='';o.textContent='模型库是空的，去上面点「＋ 新增模型」';
sel.appendChild(o);sel.disabled=true;return;
}
sel.disabled=false;
list.forEach(function(m){
var op=document.createElement('option');op.value=m.id;
op.textContent=m.name+'（'+(kind==='img'?(m.imageModel||'—'):(m.model||'—'))+'）'+(m.apiKey?'':' · 未填 Key');
sel.appendChild(op);
});
if(active)sel.value=active.id;
});
}
/* ---- 从 API 拉取模型列表（GET /v1/models），带内存 + localStorage 缓存（只按 Base 存，不存 Key）---- */
var aiFetchedCache={};
var AI_MODEL_CACHE_KEY='xyl_ai_model_list_cache';
/* m5：模型列表缓存按 Base + Key 哈希分键——同一 Base 换了 Key，旧 Key 的列表不能再用 */
function aiKeyHash(s){var h=5381,i;for(i=0;i<String(s||'').length;i++){h=((h<<5)+h+String(s).charCodeAt(i))|0}return (h>>>0).toString(36)}
function aiModelCacheKey(base,key){return String(base||'')+'|'+aiKeyHash(key)}
function aiModelCacheGet(base,key){
var k=aiModelCacheKey(base,key);
if(aiFetchedCache[k])return aiFetchedCache[k];
try{var c=JSON.parse(localStorage.getItem(AI_MODEL_CACHE_KEY)||'{}');var e=c[k];if(e&&Array.isArray(e.models)&&(Date.now()-e.time)<3600000){aiFetchedCache[k]=e.models;return e.models}}catch(err){}
return null;
}
function aiModelCacheSet(base,key,models){
var k=aiModelCacheKey(base,key);
aiFetchedCache[k]=models;
try{var c=JSON.parse(localStorage.getItem(AI_MODEL_CACHE_KEY)||'{}');c[k]={time:Date.now(),models:models};localStorage.setItem(AI_MODEL_CACHE_KEY,JSON.stringify(c))}catch(err){}
}
function aiFillModelPick(pickEl,models,kind){
if(!pickEl)return;
pickEl.innerHTML='';
var seen={};
models.forEach(function(name){
var k=aiModelKindOf(name);
if(kind==='img'&&k!=='image')return; /* 图片栏只列图片模型 */
if(kind==='text'&&k!=='text')return; /* 文字栏只列文字模型（视频也不列） */
if(seen[name])return;seen[name]=1;
var op=document.createElement('option');op.value=name;
op.textContent=name+(k==='image'?'（图片）':k==='video'?'（视频）':'');
pickEl.appendChild(op);
});
if(!pickEl.options.length){
var o=document.createElement('option');o.value='';o.textContent=kind==='img'?'没有找到图片模型':'没有找到文字模型';
pickEl.appendChild(o);
}
pickEl.style.display='';
}
function aiFetchModelsForLib(){
var get=function(i){var e=aiEl(i);return e?e.value.trim():''};
var type=get('aiLibType')||'both';
var cfg={base:get('aiLibBase'),apiKey:get('aiLibKey')};
var pick=aiEl('aiLibModelPick'), stat=aiEl('aiLibFetchStat');
if(!cfg.base||!cfg.apiKey){if(stat)stat.textContent='先填 API Base 和 API Key';return}
/* 拉取前先清洗表单里的 Key：手机粘贴带进的中文/空格/换行会让浏览器
   在发请求前就报 ISO-8859-1 错误。洗掉脏字符后把干净的 Key 写回表单
   和正在编辑的条目，免得下次对话/拉取还用脏 Key 再炸一次 */
var cleanKey=aiCleanApiKey(cfg.apiKey);
if(!cleanKey){if(stat)stat.textContent='Key 清理后是空的，请删掉 Key 重新粘贴（只留 sk- 开头的英文、数字和 - _）';return}
if(cleanKey!==cfg.apiKey){
cfg.apiKey=cleanKey;
var ke=aiEl('aiLibKey');if(ke)ke.value=cleanKey;
if(aiLibEditingId)aiModelUpdate(aiLibEditingId,{apiKey:cleanKey});
if(stat)stat.textContent='Key 里有多余字符，已自动清理，正在拉取…';
}
var cached=aiModelCacheGet(cfg.base,cfg.apiKey); /* m5：缓存按 Base+Key 哈希分键 */
function fill(models){
var texts=[],imgs=[];
models.forEach(function(name){var k=aiModelKindOf(name);if(k==='image')imgs.push(name);else if(k==='text')texts.push(name)});
function fillPick(el,list){if(!el)return;el.innerHTML='';list.forEach(function(name){var op=document.createElement('option');op.value=name;op.textContent=name;el.appendChild(op)})}
var useText=type!=='image', useImg=type!=='text';
fillPick(pick,useText?texts:[]);
var prow=aiEl('aiLibPickRow');if(prow)prow.style.display=(useText&&texts.length)?'':'none';
var ipick=aiEl('aiLibImagePick'), irow=aiEl('aiLibImagePickRow');
fillPick(ipick,useImg?imgs:[]);
if(irow)irow.style.display=(useImg&&imgs.length)?'':'none';
/* 拉到后自动填充：文字/图片各填列表里的第一个（下拉默认选中项），想换再在下拉里选 */
var tm=aiEl('aiLibModel'), im=aiEl('aiLibImageModel');
if(useText&&texts.length){if(tm)tm.value=texts[0];if(pick)pick.value=texts[0]}
if(useImg&&imgs.length){if(im)im.value=imgs[0];if(ipick)ipick.value=imgs[0]}
if(stat)stat.textContent=(useText||useImg)&&((useText&&texts.length)||(useImg&&imgs.length))?('拉到 '+models.length+' 个模型（文字 '+texts.length+'、图片 '+imgs.length+'），已自动填入第一个，可在下拉里换'):'拉到了 '+models.length+' 个模型，但没有这个类型能用的';
}
if(cached)fill(cached);
if(stat)stat.textContent=cached?'已用缓存先填好，正在后台刷新…':'拉取中…';
AI_ENGINE.fetchModels(cfg).then(function(r){
aiModelCacheSet(cfg.base,cfg.apiKey,r.models||[]);fill(r.models||[]);
}).catch(function(e){if(!cached&&stat)stat.textContent='拉取失败：'+String(e&&e.message||e)+'，可继续手动填写';else if(cached&&stat)stat.textContent='后台刷新失败，已显示缓存：'+String(e&&e.message||e)}); /* m16：有缓存时后台刷新失败别再说“正在刷新” */
}
/* ---- AI 模型库：列表 / 新增 / 编辑 / 删除 / 设为生效 / 单条测试 ---- */
var aiLibEditingId=null;
function aiLibTypeLabel(t){return t==='text'?'只文字':t==='image'?'只图片':'文字 + 图片'}
function aiRenderLib(){
var box=aiEl('aiLibList');if(!box||typeof aiModelsList!=='function')return;
var lib=aiModelsEnsure(), list=lib.models;
box.innerHTML='';
if(!list.length){box.innerHTML='<p class="hint">模型库是空的，点「＋ 新增模型」加一个。</p>';return}
list.forEach(function(m){
var card=document.createElement('div');
card.className='ai-lib-card'+((lib.activeTextId===m.id||lib.activeImageId===m.id)?' on':'');
var tags='<span class="ai-lib-tag">'+aiLibTypeLabel(m.type)+'</span>'
+(lib.activeTextId===m.id?'<span class="ai-lib-tag act">★ 文字生效中</span>':'')
+(lib.activeImageId===m.id?'<span class="ai-lib-tag act">★ 图片生效中</span>':'');
var models=m.type==='text'?('模型：'+m.model):m.type==='image'?('模型：'+(m.imageModel||'—')):('文字：'+m.model+'　图片：'+(m.imageModel||'—'));
card.innerHTML='<div><b></b>'+tags+'</div><div class="ai-lib-meta"></div><div class="ai-lib-btns"></div><span class="ai-stat" id="aiLibStat-'+m.id+'"></span>';
card.querySelector('b').textContent=m.name;
card.querySelector('.ai-lib-meta').textContent='Base：'+(m.base||'—')+'　｜　'+models+'　｜　Key：'+(m.apiKey?'● 已填':'○ 未填');
var btns=card.querySelector('.ai-lib-btns');
function mk(label,fn,dis){
var b=document.createElement('button');b.className='dbtn';b.textContent=label;b.disabled=!!dis;
b.onclick=function(e){e.stopPropagation();fn()};
btns.appendChild(b);return b;
}
if((m.type==='text'||m.type==='both')&&lib.activeTextId!==m.id)mk('设为文字',function(){aiModelSetActive('text',m.id);aiSyncSettings();aiToast('文字模型已切换为'+m.name)});
if((m.type==='image'||m.type==='both')&&lib.activeImageId!==m.id)mk('设为图片',function(){aiModelSetActive('img',m.id);aiSyncSettings();aiToast('图片模型已切换为'+m.name)});
mk('测试',function(){aiTestModel(m.id)});
mk('编辑',function(){aiLibOpenForm(m.id)});
mk('删除',function(){
if(aiModelsList().length<=1){aiToast('至少要留一个模型',1);return}
aiModelDelete(m.id);aiSyncSettings();aiToast('已删除'+m.name);
});
box.appendChild(card);
});
}
function aiLibOpenForm(id){
aiLibEditingId=id||null;
var m=id?aiModelGet(id):null;
var set=function(i,v){var e=aiEl(i);if(e)e.value=v===undefined||v===null?'':v};
set('aiLibName',m?m.name:'');set('aiLibType',m?m.type:'both');set('aiLibBase',m?m.base:'https://api.agnes-ai.cn/v1');
set('aiLibKey',m?m.apiKey:'');set('aiLibModel',m?m.model:'agnes-3.0-flash');set('aiLibImageModel',m?m.imageModel:'agnes-image-2.5-flash');
set('aiLibTemp',m?m.temperature:0.9);set('aiLibMaxTokens',m?m.maxTokens:4000);set('aiLibSize',m?m.size:'1024x1024');
var ntEl=aiEl('aiLibNoThink');if(ntEl)ntEl.checked=m?m.noThink!==false:true; /* 关闭深度思考：老条目没存过就默认开 */
var ipr=aiEl('aiLibImagePickRow');if(ipr)ipr.style.display='none'; /* 图片模型列表行：拉取后才出现 */
var tpr=aiEl('aiLibPickRow');if(tpr)tpr.style.display='none'; /* 文字模型列表行：拉取后才出现 */
var f=aiEl('aiLibForm');if(f)f.style.display='flex';
if(f)f.scrollIntoView({block:'nearest'});
}
function aiLibSaveForm(){
var get=function(i){var e=aiEl(i);return e?e.value.trim():''};
var rawKey=get('aiLibKey');
var entry={name:get('aiLibName')||'未命名模型',type:get('aiLibType')||'both',base:get('aiLibBase'),apiKey:aiCleanApiKey(rawKey),model:get('aiLibModel')||'agnes-3.0-flash',imageModel:get('aiLibImageModel'),temperature:(function(){var v=parseFloat(get('aiLibTemp'));return isNaN(v)?0.9:v})(),maxTokens:(function(){var v=parseInt(get('aiLibMaxTokens'),10);return (isNaN(v)||v<=0)?4000:v})(),noThink:(function(){var e=aiEl('aiLibNoThink');return e?!!e.checked:true})(),size:get('aiLibSize')||'1024x1024'}; /* m6：Temperature 填 0 是合法值，不能被 || 吞成 0.9 */
if(!entry.base){aiToast('请先填 API Base',1);return}
if(aiLibEditingId){aiModelUpdate(aiLibEditingId,entry);aiToast('已保存'+entry.name)}
else{var m=aiModelAdd(entry);aiToast('已新增模型'+m.name)}
if(aiApiKeyHasJunk(rawKey))aiToast('Key 里有多余字符（空格/中文/换行），已自动清理后保存');
aiLibEditingId=null;
var f=aiEl('aiLibForm');if(f)f.style.display='none';
aiSyncSettings();
}
function aiTestModel(id){
var m=aiModelGet(id);if(!m)return;
var st=aiEl('aiLibStat-'+id);
if(st)st.textContent='测试中…';
if(!m.apiKey||!m.base){if(st)st.textContent='请先填 API Key 和 API Base';return}
AI_ENGINE.testConnection({base:m.base,apiKey:m.apiKey}).then(function(r){
if(st)st.textContent='连接成功（'+(r.models||0)+' 个模型可用）';
}).catch(function(e){if(st)st.textContent='连接失败：'+String(e&&e.message||e)});
}
function aiOpenSettingsAI(){
var B=aiBridge();if(B.openScr)B.openScr('set');
var tab=document.querySelector('#set .tab[data-t="pAI"]');if(tab)tab.click(); /* M3：#set 是 div，tab 是它里面的 button，中间要有空格 */
setTimeout(aiSyncSettings,50);
}
function aiTest(kind){
var cfg=aiCfgGet(kind), st=aiEl(kind==='img'?'aiIStat':'aiTStat');
if(st)st.textContent='测试中…';
if(!cfg.apiKey||!cfg.base){if(st)st.textContent='请先填 API Key 和 API Base';return}
AI_ENGINE.testConnection(cfg).then(function(r){
if(st)st.textContent='连接成功（'+(r.models||0)+' 个模型可用）';
}).catch(function(e){if(st)st.textContent='连接失败：'+String(e&&e.message||e)});
}
/* ---- 成就面板：剧本 / AI 双页签 ---- */
function aiRenderAch(){
var g=aiAchGet(),n=0,box=aiEl('achg');if(!box)return;
box.innerHTML='';
AI_ACH.forEach(function(a){
var ok=!!g[a.id];if(ok)n++;
var d=document.createElement('div');d.className='ac'+(ok?' ok':'');
d.innerHTML='<div class="md">'+(ok?'★':'?')+'</div><div><h3></h3><p></p></div>';
d.querySelector('h3').textContent=a.n;
d.querySelector('p').textContent=a.d+(ok?'　·　'+new Date(g[a.id]).toLocaleDateString():'');
box.appendChild(d);
});
/* 自定义成就：和固定成就放一起，名字 + 说明 + 解锁时间；已解锁数和总数都算上 */
aiCustomAchList().forEach(function(a){
n++;
var d=document.createElement('div');d.className='ac ok';
d.innerHTML='<div class="md">★</div><div><h3></h3><p></p></div>';
d.querySelector('h3').textContent=a.name;
d.querySelector('p').textContent=(a.desc||'')+(a.time?'　·　'+new Date(a.time).toLocaleDateString():'');
box.appendChild(d);
});
var total=AI_ACH.length+aiCustomAchList().length;
aiEl('achc').textContent='已解锁 '+n+' / '+total+'（AI 模式，与剧本成就分开记）';
aiEl('achb').style.width=(total?n/total*100:0)+'%';
}
/* ---- 接线 ---- */
/* 只在浏览器里执行（tools/check-story.js 会把全部脚本拼进无 window 的 vm 里跑，只做语法/跳转检查） */
if(typeof window!=='undefined'&&typeof document!=='undefined')(function(){
var B=aiBridge();
window.XYL_AI.begin=aiBegin;
window.XYL_AI.syncDateHud=aiSyncDateHud; /* 工具组的 setTime 改完时钟后调这个刷新 HUD */
window.XYL_AI._syncHidden=function(h){aiHidden=!!h}; /* 引擎 setHidden 的同步钩子 */
window.XYL_AI.onCloseSetup=aiCloseSetup; /* 开局面板的 ✕ / Esc：作废在途开局生成，开局没开始就回标题 */
window.XYL_AI.onCloseSettings=aiOnSettingsClosed; /* 设置面板的 ✕：关掉后如果没有任何界面（空白舞台），回开局面板或标题 */
window.XYL_AI.achCount=aiAchCount;
/* 标题的“AI 成就 n / t”读这个：总数要跟着自定义成就走（固定 8 个 + 存档里的自定义），
   用 getter 让它每次都现算，静态数字会和面板对不上。 */
try{Object.defineProperty(window.XYL_AI,'achTotal',{get:function(){return AI_ACH.length+aiCustomAchList().length},configurable:true})}catch(e){window.XYL_AI.achTotal=AI_ACH.length}
window.XYL_AI.potion=aiPotion;
window.XYL_AI.hasSave=function(){return !!aiSlotLatest()};
window.XYL_AI.pickSlotStart=function(go){aiOpenSlots('start',go)};
window.XYL_AI.exportSave=aiExportSave;
window.XYL_AI.continueFromTitle=function(){aiContinueSaved()};
window.XYL_AI.renderAch=aiRenderAch;
window.XYL_AI.getItems=function(){return AIS?AIS.items||[]:[]};
/* 好感上限 / 关系阶段：好感页（engine.js renderAff）读这两个，旧存档/剧本模式下默认 72 / 同学 */
window.XYL_AI.getAffCap=function(id){return aiAffCap(id)};
window.XYL_AI.getRel=function(id){return aiRel(id)};
/* 左上角钉人：AIS.hudPin 存的是手动钉的人（null = 没手动钉过）；没手动钉过时显示好感最高的人（并列时常一江排最后，不默认他）。读档/回溯不丢，新开一局默认好感最高。 */
function aiTopAffId(state){
var aff=(state&&state.aff)||{};
var order=['ljy','yxk','lxt','ctr','zny','zmy','zzy','wym','lsr','tqz','wzw','zab','gmx','wyx','wmh','lyh','cyj'];
var best=null,bestV=-999;
order.forEach(function(id){if(state&&state.roleplay&&id===state.roleplay)return; /* 扮演模式：自己不参与"好感最高"评选 */if(typeof aiIsGone==='function'&&aiIsGone(state,id))return; /* 角色锁：消失的人不参与评选，HUD 别把他钉出来 */var v=(typeof aff[id]==='number')?aff[id]:0;if(v>bestV){bestV=v;best=id}});
if(best)return best;
var _rest=['fsx','gyf','gzx','cyj'];for(var i=0;i<_rest.length;i++){if(!(typeof aiIsGone==='function'&&aiIsGone(state,_rest[i])))return _rest[i]}
return 'cyj';
}
window.XYL_AI.getHudPin=function(){if(AIS&&AIS.hudPin&&!(typeof aiIsGone==='function'&&aiIsGone(AIS,AIS.hudPin)))return AIS.hudPin;return aiTopAffId(AIS)};
window.XYL_AI.goneIds=function(){return (typeof aiGoneIds==='function')?aiGoneIds(AIS):[]}; /* 好感页（engine.js）据此藏掉消失角色的页签 */
window.XYL_AI.setHudPin=function(id){if(!AIS)return;AIS.hudPin=(id||null);aiSave();var B=aiBridge();if(B.refreshHud)B.refreshHud()};
/* 左上角好感度实时刷新：setAff（常一江）与 setAffOther（同学）都会调引擎 updHud，aiSyncAffToBridge 同步后也一样。 */
window.XYL_AI.openPlotLog=aiPlotOpen;
window.XYL_AI.toggleAuto=function(on){aiSetAuto(on)};
window.XYL_AI.toggleSkip=function(on){aiSetSkip(!!on)}; /* 关也要处理：取消快进并灭灯（以前收到 false 直接丢掉，灯和状态都不同步） */
window.XYL_AI.advance=function(){if(aiTyping)aiDoneTyping();else if(aiWaiting)aiAdvance()};
window.XYL_AI.backtrackOne=aiBacktrackOne;
window.XYL_AI.backtrackTo=aiBacktrackTo;
window.openRw=aiBacktrackOpen;
var eContB=aiEl('eCont');
if(eContB)eContB.onclick=function(e){e.stopPropagation();aiContinueEnding()};
var sBack=aiEl('sBack');
if(sBack)sBack.addEventListener('click',function(){window.XYL_AI_START=false});
var re=aiEl('aiReRoll');
if(re)re.onclick=function(){if(aiOpenMode==='fixed')aiShowOpening(aiPickOpening(),'固定开局（随机抽一个）；点🎲可以换一个，点“开始 AI 故事”就按它开。');else aiRefreshOpening()}; /* 🎲 重抽：AI 模式重新编一个，固定模式再抽一个 */
['AI','Custom','Fixed'].forEach(function(k){var b=aiEl('aiMode'+k);if(b)b.onclick=function(){aiSetOpenMode(k==='AI'?'ai':k==='Custom'?'custom':'fixed')}}); /* 开局方式切换：AI 现编 / 自己写 / 固定开局 */
var st=aiEl('aiStart');
if(st)st.onclick=function(){aiStartFromOpening()};
var ct=aiEl('aiContinue');
if(ct)ct.onclick=function(){aiContinueSaved()};
var sb=aiEl('aiSetupBack');
if(sb)sb.onclick=function(){aiCloseSetup()}; /* 「返回」和 ✕ 走同一条路：别留在空白界面 */
var cgR=aiEl('cgGenRetry');
if(cgR)cgR.onclick=function(e){e.stopPropagation();aiCGRetry()};
var cgH=aiEl('cgGenHide');
if(cgH)cgH.onclick=function(e){e.stopPropagation();aiCGHide()}; /* 生成失败时点「继续看剧情」：提示收掉，回合照常继续 */
var send=aiEl('aiSend'), inp=aiEl('aiInput');
/* // 管理员命令变绿：开关（设置 › 开发者，xyl_ai_dev.adminCmd）开着、且输入（去前导空格后）以 // 或 ／／ 开头时，输入框加 cmd-on 变绿字，表示这条会按管理员命令执行；开关关着或不是 // 开头就不变色 */
function aiInputCmdSync(){
if(!inp)return;
var v=String(inp.value||'').replace(/^\s+/,'');
var isCmd=v.indexOf('//')===0||v.indexOf('／／')===0;
var cmdOn=!!(isCmd&&aiDevFlag('adminCmd'));
inp.classList.toggle('cmd-on',cmdOn);
aiInputHlSync(cmdOn);
}
/* 输入框高亮层同步：把输入内容画到盖在输入框上的那层里（括号内动作=灰色），
   位置/尺寸/字体/内边距都跟输入框本体对齐；命令变绿时关掉这层、本体直接显示绿字 */
function aiInputHlSync(cmdOn){
var hl=aiEl('aiInputHl'),hin=aiEl('aiInputHlIn');if(!hl||!hin||!inp)return;
if(cmdOn){hl.style.display='none';inp.classList.remove('hl-on');return}
inp.classList.add('hl-on');hl.style.display='flex';
var cs=getComputedStyle(inp);
hl.style.left=inp.offsetLeft+'px';hl.style.top=inp.offsetTop+'px';hl.style.width=inp.offsetWidth+'px';hl.style.height=inp.offsetHeight+'px';
hl.style.font=cs.font;hl.style.paddingLeft=cs.paddingLeft;hl.style.paddingRight=cs.paddingRight;
hin.innerHTML=aiTxHtml(inp.value);
hin.style.transform='translateX('+(-inp.scrollLeft)+'px)';
}
if(inp)inp.addEventListener('input',aiInputCmdSync);
if(inp)inp.addEventListener('scroll',function(){aiInputHlSync(inp.classList.contains('cmd-on'))});
if(inp)inp.addEventListener('focus',aiInputCmdSync);
window.addEventListener('resize',aiInputCmdSync);
function sendFree(){
if(!AIS||AIS.busy||!inp)return;
var _c=aiEl('chs');if(!_c||!_c.classList.contains('on'))return; /* 自由输入只在出选项的时候能发 */
var t=inp.value.trim();if(!t)return;
inp.value='';aiInputCmdSync(); /* 发送后清空输入：cmd-on 绿字也要复位 */
/* 中途选项时打自由输入：当作这次中途选择（继续播本回合剩下的台词），不进下一回合、不记 lastAction */
if(aiMidChoiceCb){var _cb=aiMidChoiceCb;aiMidChoiceCb=null;var _c2=aiEl('chs');if(_c2)_c2.classList.remove('on');_cb('（自由输入）'+t);return}
AIS.lastAction='（自由输入）'+t;
aiAchUnlock('ai_free');
aiDoTurn(AIS.lastAction,false);
}
if(send)send.onclick=function(e){e.stopPropagation();sendFree()};
if(inp)inp.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();sendFree()}e.stopPropagation()});
/* 底栏统一菜单里的 CG / 记录 / 道具：转给输入行里隐藏的原按钮（保持原有行为） */
[['mCG','aiGalBtn'],['mSpr','aiSprBtn'],['mPlot','aiPlotBtn'],['mItems','aiItemsBtn']].forEach(function(p){var m=aiEl(p[0]);if(m)m.onclick=function(e){if(e)e.stopPropagation();var t=aiEl(p[1]);if(t)t.click()}});
var sv=aiEl('aiSaveBtn');
if(sv)sv.onclick=function(e){e.stopPropagation();aiOpenSlots('save')};
var impF=aiEl('aiImportFile');
if(impF)impF.onchange=function(){if(impF.files&&impF.files[0])aiSlotImportFile(impF.files[0])};
var gb=aiEl('aiGalBtn');
if(gb)gb.onclick=function(e){e.stopPropagation();aiRenderGal();aiEl('aiGal').classList.add('on')};
var sb2=aiEl('aiSprBtn');
if(sb2)sb2.onclick=function(e){e.stopPropagation();aiSprOpen()};
var bk=aiEl('aiSprBack');
if(bk)bk.onclick=function(e){e.stopPropagation();aiSprBack()};
var rsb=aiEl('aiSprReset');
if(rsb)rsb.onclick=function(e){e.stopPropagation();aiSprZoomReset()};
var ib=aiEl('aiItemsBtn');
if(ib)ib.onclick=function(e){e.stopPropagation();aiRenderItems();var B2=aiBridge();if(B2.openScr)B2.openScr('aiItems');else{var p2=aiEl('aiItems');if(p2)p2.classList.add('on')}};
var ab=aiEl('aiBackBtn');
if(ab)ab.onclick=function(e){e.stopPropagation();aiBacktrackOpen()};
var plb=aiEl('aiPlotBtn');
if(plb)plb.onclick=function(e){e.stopPropagation();aiPlotOpen()};
var bpl=aiEl('bPlotLog');
if(bpl)bpl.onclick=function(e){e.stopPropagation();aiPlotOpen()};
var bag=aiEl('bAiGal');
if(bag)bag.onclick=function(e){e.stopPropagation();aiRenderGal();var B2=aiBridge();if(B2.openScr)B2.openScr('aiGal');else{var p2=aiEl('aiGal');if(p2)p2.classList.add('on')}};
var bsg=aiEl('bSprGal');
if(bsg)bsg.onclick=function(e){e.stopPropagation();aiSprOpen()};
var ban=aiEl('bAnnounce');
if(ban)ban.onclick=function(e){e.stopPropagation();aiAnnounceOpen()};
var pf=aiEl('aiPlotFilter');
if(pf)pf.addEventListener('input',function(){aiPlotRender()});
var psc=aiEl('aiPlotScope');
if(psc)psc.onclick=function(){
if(aiPlotScope==='cur'){
if(!aiPlotGet().prev){aiToast('没有上一局的记录',1);return}
aiPlotScope='prev';psc.textContent='看本局';
}else{aiPlotScope='cur';psc.textContent='看上一局'}
aiPlotRender();
setTimeout(function(){var p2=aiEl('aiPlotLog');var pn=p2?p2.querySelector('.panel'):null;if(pn)pn.scrollTop=pn.scrollHeight},60);
};
var pex=aiEl('aiPlotExport');
if(pex)pex.onclick=function(){aiPlotExport()};
var pcl=aiEl('aiPlotClear');
if(pcl)pcl.onclick=function(){aiPlotClear()};
var plg=aiEl('aiPlotLog');
if(plg){var pcb=plg.querySelector('[data-close]');if(pcb)pcb.addEventListener('click',aiPlotCloseRestore)}
/* ---- 开发者（设置 › 开发者）：开关是自己接线的按钮，不用引擎的 .seg[data-k]（引擎 loadSet 只认 DEF 里的键，未知键存不住） ---- */
var dlb=aiEl('aiDevLogBtn');
if(dlb)dlb.onclick=function(e){e.stopPropagation();aiDevLogOpen()};
var dseg=aiEl('aiDevErrSeg');
if(dseg)dseg.querySelectorAll('button').forEach(function(b){b.onclick=function(e){e.stopPropagation();var f=aiDevFlags();f.showToolErr=b.dataset.v==='1';aiDevSetFlags(f);aiDevSyncSwitches()}});
var dfb=aiEl('aiDevForceCGBtn');
if(dfb)dfb.onclick=function(e){e.stopPropagation();var f=aiDevFlags();f.forceCG=!f.forceCG;aiDevSetFlags(f);aiDevSyncSwitches();aiToast(f.forceCG?'已设置：下一回合 AI 必须生成一张 CG（只一次）':'已取消强制生成 CG')};
var asg=aiEl('aiDevAdminSeg');
if(asg)asg.querySelectorAll('button').forEach(function(b){b.onclick=function(e){e.stopPropagation();var f=aiDevFlags();f.adminCmd=b.dataset.v==='1';aiDevSetFlags(f);aiDevSyncSwitches();if(typeof aiInputCmdSync==='function')aiInputCmdSync();aiToast(f.adminCmd?'// 管理员命令已打开：输入 // 开头会变绿、按命令执行（所有模式可用）':'// 管理员命令已关闭：// 只当普通输入')}});
var deb=aiEl('aiDevExportBtn');
if(deb)deb.onclick=function(e){e.stopPropagation();aiDevExportData()};
var dcb=aiEl('aiDevClearBtn');
if(dcb)dcb.onclick=function(e){e.stopPropagation();if(!confirm('清空工具调用日志？（剧情记录不受影响）'))return;aiDevLogSet({turns:[]});aiToast('工具调用日志已清空')};
/* ---- 函数调用器（设置 › 开发者）：主函数下拉 + 参数表单（级联选择） ----
   第一级：主函数下拉（工具 / XYL_AI.* / AI_ENGINE.* 三组白名单）。
   第二级：参数表单随主函数变——贴图类（switchSprite）给角色+表情下拉（就是贴图列表）；
   天气/音效/特效/背景/BGM/关系档位这些有固定选项的都给下拉；成就（unlockAchievement /
   addAchievement）这类开放的给自由填的文本框；XYL_AI.* / AI_ENGINE.* 没有参数表，
   仍用 JSON 传参（数组=多个参数，对象=一个参数）。另有“直接写 JSON”可随时切回 JSON。
   只允许白名单，不用 eval、不执行任意代码；名字不在白名单、参数不是合法 JSON 都直接报错。
   开发者 ctx：复用回合 ctx 的回调（好感提示、CG 入库+展示、短信、章节卡等），
   但不经过 aiDoTurn 的回合流程——调完只把结果打进输出框，不记进剧情记录。 */
/* 下拉用的固定选项（[值, 显示名]） */
var AI_DEV_EXPR=[['nrm','平常'],['hap','开心'],['shy','害羞'],['sur','惊讶'],['ann','生气'],['irr','不耐烦'],['dis','嫌弃'],['cry','哭']];
var AI_DEV_OUTFIT=[['sch','校服'],['rst','运动服'],['cas','便服'],['cas2','黑色卫衣'],['jul','朱丽叶戏服'],['mad','男娘']];
var AI_DEV_WEATHER=[['clear','晴朗'],['rain','下雨'],['snow','下雪'],['petals','花瓣飘落'],['none','无']];
var AI_DEV_TIME=[['morning','清晨'],['noon','正午'],['sunset','黄昏'],['night','夜晚'],['keep','保持']];
var AI_DEV_POS=[['left','左边'],['right','右边']];
var AI_DEV_STAGE=[['同学','同学'],['朋友','朋友'],['暧昧','暧昧'],['恋人','恋人']];
var AI_DEV_ENDING=[['ai_good','真爱'],['ai_friend','友情'],['ai_distant','疏远'],['ai_funny','搞笑'],['ai_bitter','苦涩'],['ai_open','开放']];
function aiDevCharOpts(){
var order=['cyj','player','ljy','yxk','lxt','ctr','zny','zmy','wym','zzy','lsr','tqz','wzw','zab','xjt','gmx','wyx','wmh','lyh','gp','hu','dean'];
var out=[];
for(var i=0;i<order.length;i++){
var id=order[i];
var nm=(typeof CHARACTERS!=='undefined'&&CHARACTERS[id])?CHARACTERS[id].name:id;
if(id==='player')nm='主角（玩家）';
out.push([id,nm+'（'+id+'）']);
}
return out;
}
function aiDevOptList(t){
if(t==='char')return aiDevCharOpts();
if(t==='expr')return AI_DEV_EXPR;
if(t==='outfit')return AI_DEV_OUTFIT;
if(t==='weather')return AI_DEV_WEATHER;
if(t==='time')return AI_DEV_TIME;
if(t==='pos')return AI_DEV_POS;
if(t==='stage')return AI_DEV_STAGE;
if(t==='ending')return AI_DEV_ENDING;
if(t==='sfx')return (typeof AI_SFX!=='undefined'?AI_SFX:[]).map(function(s){return [s,s]});
if(t==='fx')return (typeof AI_FX!=='undefined'?AI_FX:[]).map(function(s){return [s,s]});
if(t==='bgm')return (typeof AI_BGM_NAMES!=='undefined'?AI_BGM_NAMES:[]).map(function(s){return [s,s]});
if(t==='bg')return (typeof AI_BG_NAMES!=='undefined'?AI_BG_NAMES:[]).map(function(s){return [s,s]});
if(t==='cg')return (typeof AI_BG_NAMES!=='undefined'?AI_BG_NAMES.filter(function(s){return s.indexOf('cg_')===0}):[]).map(function(s){return [s,s]});
return null;
}
/* 每个工具的参数表：[{k:参数名, t:字段类型}]。
   t：char/expr/outfit/weather/time/pos/stage/sfx/fx/bgm/bg/cg/ending 是下拉；
   bool 是 是/否 下拉；number 是数字框；json 是单个 JSON 文本框；
   text 是短文本框；long 是多行文本框。
   成就（unlockAchievement / addAchievement）按用户要求用自由填的文本框，不给下拉。 */
var AI_DEV_FIELDS={
speak:[{k:'speaker',t:'char'},{k:'dialogue',t:'long'}],
narrate:[{k:'text',t:'long'}],
switchScene:[{k:'background',t:'bg'}],
switchMusic:[{k:'bgm',t:'bgm'}],
setWeather:[{k:'weather',t:'weather'},{k:'time',t:'time'}],
switchSprite:[{k:'id',t:'char'},{k:'expression',t:'expr'},{k:'outfit',t:'outfit'},{k:'position',t:'pos'},{k:'swapped',t:'bool'}],
hideSprite:[{k:'id',t:'char'}],
addAffection:[{k:'id',t:'char'},{k:'delta',t:'number'}],
giveItem:[{k:'name',t:'text'},{k:'desc',t:'long'},{k:'to',t:'char'},{k:'imagePrompt',t:'long'}],
giveUsableItem:[{k:'name',t:'text'},{k:'desc',t:'long'},{k:'to',t:'char'},{k:'imagePrompt',t:'long'},{k:'use',t:'json'}],
showItem:[{k:'id',t:'text'},{k:'name',t:'text'}],
giveOptions:[{k:'options',t:'json'}],
generateCG:[{k:'prompt',t:'long'},{k:'moment',t:'text'},{k:'kind',t:'text'}],
showCG:[{k:'nameOrUrl',t:'cg'},{k:'caption',t:'text'}],
sendPhoneMessage:[{k:'from',t:'char'},{k:'text',t:'long'}],
setRelationship:[{k:'id',t:'char'},{k:'stage',t:'stage'}],
setAffectionCap:[{k:'id',t:'char'},{k:'cap',t:'number'}],
showChapter:[{k:'title',t:'text'}],
unlockAchievement:[{k:'id',t:'text'}],
playSound:[{k:'name',t:'sfx'}],
playEffect:[{k:'name',t:'fx'}],
setPromise:[{k:'who',t:'char'},{k:'what',t:'long'},{k:'when',t:'text'},{k:'date',t:'text'}],
cancelPromise:[{k:'id',t:'text'},{k:'done',t:'bool'}],
setTime:[{k:'slot',t:'time'},{k:'date',t:'text'},{k:'advanceDays',t:'number'}],
addAchievement:[{k:'name',t:'text'},{k:'desc',t:'long'}],
removeItem:[{k:'id',t:'text'},{k:'name',t:'text'}],
setFlag:[{k:'key',t:'text'},{k:'text',t:'long'}],
endGame:[{k:'endingId',t:'ending'},{k:'epilogue',t:'long'}]
};
/* 工具中文名：函数下拉里显示“中文（英文）”，值仍是英文名，运行逻辑不动 */
var AI_DEV_TOOL_ZH={
speak:'说台词',narrate:'显示旁白',switchScene:'切换场景',switchMusic:'切换音乐',setWeather:'改天气和时间',
switchSprite:'角色上台/换表情',hideSprite:'撤下立绘',addAffection:'加/扣好感',giveItem:'给道具',giveUsableItem:'给可使用道具',
showItem:'展示道具',giveOptions:'给出选项',generateCG:'生成 CG',showCG:'显示 CG',sendPhoneMessage:'发短信',
setRelationship:'改关系阶段',setAffectionCap:'调好感上限',showChapter:'显示章节卡',unlockAchievement:'解锁成就',
playSound:'放音效',playEffect:'放画面特效',setPromise:'立约定',cancelPromise:'取消/完成约定',setTime:'调时间',
addAchievement:'新加成就',removeItem:'拿走道具',setFlag:'记剧情标记',endGame:'打出结局'
};
function aiDevToolByName(name){
if(typeof AI_TOOLS==='undefined')return null;
for(var i=0;i<AI_TOOLS.length;i++)if(AI_TOOLS[i].name===name)return AI_TOOLS[i];
return null;
}
function aiDevFieldsFor(tool){
if(AI_DEV_FIELDS[tool.name])return AI_DEV_FIELDS[tool.name];
var out=[];
if(tool.params){for(var k in tool.params)out.push({k:k,t:'text'})}
return out;
}
/* 建一个参数行：label + 控件；下拉默认带“（不填/保持）”空选项，示例值有就预填 */
function aiDevFieldEl(f,val){
var row=document.createElement('div');row.className='ai-dev-param';
var lab=document.createElement('span');lab.textContent=f.k;row.appendChild(lab);
var opts=aiDevOptList(f.t);
var el;
if(opts){
el=document.createElement('select');
var oe=document.createElement('option');oe.value='';oe.textContent='（不填/保持）';el.appendChild(oe);
for(var i=0;i<opts.length;i++){
var o=document.createElement('option');o.value=opts[i][0];o.textContent=opts[i][1];el.appendChild(o);
}
if(val!==undefined&&val!==null&&String(val)!==''){
var has=false;
for(var j=0;j<opts.length;j++)if(opts[j][0]===String(val))has=true;
if(!has){var ox=document.createElement('option');ox.value=String(val);ox.textContent=String(val);el.appendChild(ox)}
el.value=String(val);
}
}else if(f.t==='bool'){
el=document.createElement('select');
var b0=document.createElement('option');b0.value='';b0.textContent='（不改）';el.appendChild(b0);
var b1=document.createElement('option');b1.value='true';b1.textContent='是 (true)';el.appendChild(b1);
var b2=document.createElement('option');b2.value='false';b2.textContent='否 (false)';el.appendChild(b2);
if(val===true||val==='true')el.value='true';
else if(val===false||val==='false')el.value='false';
}else if(f.t==='number'){
el=document.createElement('input');el.type='number';
if(val!==undefined&&val!==null)el.value=val;
}else if(f.t==='json'){
el=document.createElement('input');el.type='text';
if(val!==undefined&&val!==null)el.value=(typeof val==='string')?val:JSON.stringify(val);
}else if(f.t==='long'){
el=document.createElement('textarea');el.rows=2;
if(val!==undefined&&val!==null)el.value=String(val);
}else{
el=document.createElement('input');el.type='text';
if(val!==undefined&&val!==null)el.value=String(val);
}
el.setAttribute('data-k',f.k);
el.setAttribute('data-t',f.t);
row.appendChild(el);
return row;
}
/* 主函数下拉：工具 / XYL_AI.* / AI_ENGINE.* 三组 */
function aiDevFillFnSelect(){
var sel=aiEl('aiDevFnName');if(!sel)return;
sel.innerHTML='';
function grp(label,items){
if(!items||!items.length)return;
var g=document.createElement('optgroup');g.label=label;
for(var i=0;i<items.length;i++){
var it=items[i];
var o=document.createElement('option');
if(Object.prototype.toString.call(it)==='[object Array]'){o.value=it[0];o.textContent=it[1]}
else{o.value=it;o.textContent=it}
g.appendChild(o);
}
sel.appendChild(g);
}
var tools=(typeof AI_TOOLS!=='undefined')?AI_TOOLS.map(function(t){return t.name}):[];
grp('工具',tools.map(function(n){return [n,(AI_DEV_TOOL_ZH[n]||n)+' ('+n+')']}));
var B=(typeof aiBridge==='function')?aiBridge():{};
var xyl=Object.keys(B||{}).filter(function(k){return typeof B[k]==='function'}).sort().map(function(k){return 'XYL_AI.'+k});
grp('XYL_AI',xyl);
var eng=(typeof AI_ENGINE!=='undefined')?Object.keys(AI_ENGINE).filter(function(k){return typeof AI_ENGINE[k]==='function'}).sort().map(function(k){return 'AI_ENGINE.'+k}):[];
grp('AI_ENGINE',eng);
if(tools.indexOf('switchSprite')>=0)sel.value='switchSprite';
}
/* 参数表单随主函数变；XYL_AI / AI_ENGINE 没有参数表，直接用 JSON */
var aiDevJsonMode=false;
function aiDevRenderFnForm(){
var sel=aiEl('aiDevFnName');if(!sel)return;
var name=sel.value;
var paramsBox=aiEl('aiDevFnParams');
var jsonWrap=aiEl('aiDevFnJsonWrap');
var hint=aiEl('aiDevFnHint');
var jsonBtn=aiEl('aiDevFnJsonBtn');
var tool=aiDevToolByName(name);
var isTool=!!tool;
var showJson=!isTool||aiDevJsonMode;
if(paramsBox)paramsBox.innerHTML='';
if(isTool&&!aiDevJsonMode){
var fields=aiDevFieldsFor(tool);
var ex=(tool.ex&&tool.ex.args)||{};
for(var i=0;i<fields.length;i++){
if(paramsBox)paramsBox.appendChild(aiDevFieldEl(fields[i],ex[fields[i].k]));
}
if(jsonWrap)jsonWrap.style.display='none';
if(hint)hint.textContent='空着的可选参数不填也行；必填的没填会报错。示例已按该工具的例子填好，改一下就能跑。';
if(jsonBtn)jsonBtn.textContent='直接写 JSON';
}else{
if(jsonWrap)jsonWrap.style.display='';
if(hint)hint.textContent='数组表示多个参数，如 ["cyj"]；对象表示一个参数；不填表示无参数。';
if(jsonBtn)jsonBtn.textContent=isTool?'用表单填':'直接写 JSON';
}
var paramsRow=paramsBox?paramsBox.parentNode:null;
if(paramsRow)paramsRow.style.display=(isTool&&!aiDevJsonMode)?'':'none';
}
function aiDevCtx(){
return {bridge:aiBridge(),state:AIS,turnNo:((AIS&&AIS.turn)||0)+1,
onAffection:function(id,d,nv){aiToast('♥ '+(CHARACTERS[id]?CHARACTERS[id].name:id)+'的好感度 '+(d>0?'+':'')+d,1);if(id!=='cyj')aiSyncAffToBridge()},
onImage:function(url,prompt,moment){aiCGHide();aiAddCG(url,prompt,moment);aiQueueCGShow(url,'AI 生成 · '+moment)},
onCGStart:function(moment,prompt){aiCGStart(moment,prompt,null)},
onCGDone:function(){aiCGHide()},
onCGFail:function(moment,err){aiCGFail(moment,err)},
findCG:function(prompt,moment){var norm=function(s){return String(s||'').replace(/\s+/g,' ').trim().toLowerCase().slice(0,120)};var pk=norm(prompt),mk=norm(moment);var pool=aiCGSession.concat(aiGet(AI_CG_KEY,[]));for(var i=0;i<pool.length;i++){var c=pool[i];if(!c||!c.url)continue;if(pk&&norm(c.prompt)===pk)return {url:c.url,moment:c.moment||''};if(mk&&norm(c.moment)===mk)return {url:c.url,moment:c.moment||''}}return null},
requestImage:function(prompt,moment,kind){if(!aiCfgHasImage()){aiToast('图片 API 未配置',1);return}var cfg;try{cfg=aiCfgGet('img')}catch(e){aiCGFail(moment,String(e&&e.message||e));return}aiCGStart(moment,prompt,null);AI_ENGINE.callImage(prompt,cfg).then(function(r){aiCGHide();aiAddCG(r.url,prompt,moment);aiQueueCGShow(r.url,'AI 生成 · '+moment)}).catch(function(e){aiCGFail(moment,String(e&&e.message||e))})},
showCG:function(u,cap){aiShowCG(u,cap)},
onPhoneMessage:function(m){aiPhoneShow(m)},
onChapter:function(t,n){aiChapterShow(t,n)},
onItem:function(it){aiOnItem(it)},
onItemShow:function(it){aiShowItem(it)},
requestItemImage:function(it,p){aiItemImage(it,p)},
unlockAchievement:function(id){var g=aiAchGet();if(g[id])return {ok:true,already:true};aiAchUnlock(id);return {ok:true,already:false}},
endGame:function(eid,ep){aiEndGame(eid,ep)}
};
}
var dfr=aiEl('aiDevFnRun');
if(dfr)dfr.onclick=function(e){
e.stopPropagation();
var out=aiEl('aiDevFnOut');
var show=function(s){if(out){out.textContent=s;out.style.display='block'}};
var name=String((aiEl('aiDevFnName')||{}).value||'').trim();
if(!name){show('先选一个函数');return}
var tool=aiDevToolByName(name);
if(tool&&!AIS){show('还没开始游戏，先开始一局再调这个工具');return}
var useJson=!tool||aiDevJsonMode;
var args,argTxt;
if(useJson){
argTxt=String((aiEl('aiDevFnArgs')||{}).value||'').trim();
try{args=argTxt?JSON.parse(argTxt):undefined}catch(err){show('参数不是合法 JSON：'+err.message);return}
}else{
args={};
var box=aiEl('aiDevFnParams');
if(box){
var els=box.querySelectorAll('[data-k]');
for(var i=0;i<els.length;i++){
var el=els[i],k=el.getAttribute('data-k'),t=el.getAttribute('data-t'),v=el.value;
if(t==='number'){
if(v===''||v===null)continue;
var nv=Number(v);if(isNaN(nv)){show('参数 '+k+' 不是数字');return}
args[k]=nv;
}else if(t==='bool'){
if(v===''||v===null)continue;
args[k]=(v==='true');
}else if(t==='json'){
if(v===''||v===null)continue;
try{args[k]=JSON.parse(v)}catch(err){show('参数 '+k+' 不是合法 JSON：'+err.message);return}
}else{
if(v===''||v===null)continue;
args[k]=v;
}
}
}
}
try{
var r;
if(name.indexOf('XYL_AI.')===0){
var _m=name.slice(7),_B=aiBridge();
if(!_B||typeof _B[_m]!=='function')throw new Error('XYL_AI 里没有这个方法：'+_m);
r=_B[_m].apply(_B,args===undefined?[]:(Array.isArray(args)?args:[args]));
}else if(name.indexOf('AI_ENGINE.')===0){
var _m2=name.slice(10);
if(typeof AI_ENGINE==='undefined'||typeof AI_ENGINE[_m2]!=='function')throw new Error('AI_ENGINE 里没有这个方法：'+_m2);
r=AI_ENGINE[_m2].apply(AI_ENGINE,args===undefined?[]:(Array.isArray(args)?args:[args]));
}else if(tool){
var targs=useJson?((args&&typeof args==='object'&&!Array.isArray(args))?args:{}):(args||{});
r=callTool(name,targs,aiDevCtx());
if(r&&r.ok===false)throw new Error(r.error||'工具执行失败');
}else{
throw new Error('不在白名单里：只允许 XYL_AI.*、AI_ENGINE.* 或 callTool 工具名');
}
show('OK：'+JSON.stringify(r===undefined?null:r,null,2));
aiToast('已运行 '+name);
}catch(err){show('出错：'+(err&&err.message||err))}
};
var dfj=aiEl('aiDevFnJsonBtn');
if(dfj)dfj.onclick=function(e){
e.stopPropagation();
aiDevJsonMode=!aiDevJsonMode;
aiDevRenderFnForm();
};
var dfs=aiEl('aiDevFnName');
if(dfs)dfs.addEventListener('change',function(){aiDevJsonMode=false;aiDevRenderFnForm()});
aiDevFillFnSelect();
aiDevRenderFnForm();
var dflt=aiEl('aiDevFilter');
if(dflt)dflt.addEventListener('input',function(){aiDevRender()});
var dlex=aiEl('aiDevLogExport');
if(dlex)dlex.onclick=function(){aiDevLogExport()};
var dlc=aiEl('aiDevLogClear');
if(dlc)dlc.onclick=function(){if(!confirm('清空工具调用日志？'))return;aiDevLogSet({turns:[]});aiDevRender()};
var devTab=document.querySelector('#set .tab[data-t="pDev"]');
if(devTab)devTab.addEventListener('click',function(){aiDevSyncSwitches()});
aiDevSyncSwitches();
/* ---- 主角立绘开关（设置 › 画面）：和开发者开关一样自己接线，不用引擎的 .seg[data-k] ---- */
var psSeg=aiEl('aiPlayerSprSeg');
if(psSeg)psSeg.querySelectorAll('button').forEach(function(b){b.onclick=function(e){e.stopPropagation();var on=b.dataset.v==='1';aiPlayerSprSet(on);aiSyncPlayerSprSeg();if(!on)aiPlayerSprHide();aiToast(on?'主角立绘已显示':'主角立绘已隐藏')}});
var pvTab=document.querySelector('#set .tab[data-t="pV"]');
if(pvTab)pvTab.addEventListener('click',function(){aiSyncPlayerSprSeg()});
aiSyncPlayerSprSeg();
var tb=aiEl('aiTitleBtn');
if(tb)tb.onclick=function(e){e.stopPropagation();aiConfirmToTitle()};
var cg=aiEl('cgv');
if(cg)cg.addEventListener('click',function(){cg.classList.remove('on')});
var pb=aiEl('potionBtn');
if(pb)pb.addEventListener('click',function(e){e.stopPropagation();aiPotionOpen()});
/* 药水面板关掉后把入口按钮同步回来（生成剧情时面板开着也会藏按钮，关掉要请回来） */
var pp=aiEl('aiPotion');
if(pp){var pcb=pp.querySelector('[data-close]');if(pcb)pcb.addEventListener('click',function(){setTimeout(aiSyncPotionBtn,0)})}
/* m13：药水按钮不再每 500ms 轮询（剧本模式也在跑）。只在状态变化时同步一次：
   进 AI 模式 / 续档 / 台词出现 / 出选项 / 回标题 / 打结局时各调一次。 */
/* 文字/图片两栏没有 Base / Key 输入框了（都在模型库里改），这里只剩测试按钮 */
var tt=aiEl('aiTTest'),it=aiEl('aiITest');
if(tt)tt.onclick=function(){aiTest('text')};
if(it)it.onclick=function(){aiTest('img')};
/* 模型库接线 */
var la=aiEl('aiLibAdd');
if(la)la.onclick=function(){aiLibOpenForm(null)};
var ls=aiEl('aiLibSave');
if(ls)ls.onclick=function(){aiLibSaveForm()};
var lc=aiEl('aiLibCancel');
if(lc)lc.onclick=function(){aiLibEditingId=null;var f=aiEl('aiLibForm');if(f)f.style.display='none'};
var lk=aiEl('aiLibKey');
if(lk)lk.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();aiLibSaveForm()}});
/* 文字/图片设置里的「从模型库选择」下拉框 + 编辑跳转 */
var tSel=aiEl('aiTSelect'), iSel=aiEl('aiISelect');
if(tSel)tSel.onchange=function(){
if(!tSel.value)return;
if(aiModelSetActive('text',tSel.value)){aiSyncSettings();var m=aiModelGet(tSel.value);aiToast('文字模型已切换为'+(m?m.name:''))}
};
if(iSel)iSel.onchange=function(){
if(!iSel.value)return;
if(aiModelSetActive('img',iSel.value)){aiSyncSettings();var m2=aiModelGet(iSel.value);aiToast('图片模型已切换为'+(m2?m2.name:''))}
};
var tEd=aiEl('aiTEdit'), iEd=aiEl('aiIEdit');
if(tEd)tEd.onclick=function(){var m=aiModelActive('text');if(m)aiLibOpenForm(m.id);else aiToast('模型库是空的，先新增一个模型',1)};
if(iEd)iEd.onclick=function(){var m=aiModelActive('img');if(m)aiLibOpenForm(m.id);else aiToast('模型库是空的，先新增一个模型',1)};
/* 「从 API 拉取」只留在模型库表单里（aiLibFetch）：文字/图片两栏只选模型，
   不在这里改模型名，所以这里不再接拉取和挑模型的下拉框。 */
/* 模型库表单里的「从 API 拉取」 */
var libFetch=aiEl('aiLibFetch');
if(libFetch)libFetch.onclick=function(){
var get=function(i){var e=aiEl(i);return e?e.value.trim():''};
if(!get('aiLibBase')||!get('aiLibKey')){var s=aiEl('aiLibFetchStat');if(s)s.textContent='先填 API Base 和 API Key';return}
aiFetchModelsForLib();
};
var libPick=aiEl('aiLibModelPick');
if(libPick)libPick.onchange=function(){
if(!libPick.value)return;
var tm=aiEl('aiLibModel');if(tm)tm.value=libPick.value;
};
var libImagePick=aiEl('aiLibImagePick');
if(libImagePick)libImagePick.onchange=function(){
if(!libImagePick.value)return;
var im=aiEl('aiLibImageModel');if(im)im.value=libImagePick.value;
};
/* 教程里的可复制值（API Base、模型名）：点一下复制到剪贴板 */
document.addEventListener('click',function(e){
var t=e.target&&e.target.closest?e.target.closest('.copyable'):null;
if(!t)return;
var v=t.getAttribute('data-copy')||t.textContent.trim();
function done(){t.classList.add('copied');setTimeout(function(){t.classList.remove('copied')},1200);if(typeof toast==='function')toast('已复制：'+v)}
if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(v).then(done,function(){aiCopyFallback(v);done()})}
else{aiCopyFallback(v);done()}
});
function aiCopyFallback(v){var ta=document.createElement('textarea');ta.value=v;ta.style.cssText='position:fixed;opacity:0';document.body.appendChild(ta);ta.select();try{document.execCommand('copy')}catch(_){}document.body.removeChild(ta)}
/* 预设：不再直接改 Base/模型，而是切换到模型库里对应的条目
   （Agnes → m-agnes，OpenAI → m-openai，DeepSeek → m-deepseek）；
   自定义没有对应条目，提示去模型库新增。 */
var ps=aiEl('aiPreset');
if(ps)ps.onchange=function(){
var map={agnes:'m-agnes',openai:'m-openai',deepseek:'m-deepseek'};
var id=map[ps.value];
if(!id){aiToast('自定义请去模型库点「＋ 新增模型」',1);ps.value='';return}
var m=typeof aiModelGet==='function'?aiModelGet(id):null;
if(!m){aiToast('模型库里没有这条预设',1);ps.value='';return}
if(aiModelKindOk(m,'text'))aiModelSetActive('text',id);
if(aiModelKindOk(m,'img'))aiModelSetActive('img',id);
aiSyncSettings();aiToast('已切换到'+m.name);ps.value='';
};
/* 设置打开时同步 AI 字段 */
['bSet','mSet'].forEach(function(id){var e=aiEl(id);if(e)e.addEventListener('click',function(){setTimeout(aiSyncSettings,80)})});
/* 成就双页签 */
document.querySelectorAll('#achTabs button').forEach(function(b){
b.addEventListener('click',function(e){
e.stopPropagation();
document.querySelectorAll('#achTabs button').forEach(function(x){x.classList.toggle('act',x===b)});
if(b.dataset.t==='ai'){aiRenderAch()}
else{var ba=aiEl('bAch');if(ba)ba.click();setTimeout(function(){document.querySelectorAll('#achTabs button').forEach(function(x){x.classList.toggle('act',x.dataset.t==='script')})},50)}
});
});
/* 从标题/菜单打开成就时，如果当前停在 AI 页签，重新渲染 AI 成就（否则会被剧本成就覆盖） */
['bAch','mAch'].forEach(function(id){var e=aiEl(id);if(e)e.addEventListener('click',function(){setTimeout(function(){var t=document.querySelector('#achTabs button[data-t="ai"]');if(t&&t.classList.contains('act'))aiRenderAch()},0)})});
/* 舞台点击：AI 模式下点一下推进打字机 */
var stage=aiEl('stage');
if(stage)stage.addEventListener('click',function(e){
if(!window.XYL_AI_MODE)return;
/* 隐藏后点画面恢复：剧本模式这一步在 engine 里做，但 engine 的舞台点击
   在 AI 模式下直接 return，所以 AI 模式要自己处理（H 键隐藏的也一样能恢复，
   引擎 hidden 是唯一真相：aiHidden 靠 _syncHidden 同步，B.isHidden() 直接问引擎）。 */
var B=aiBridge();
if(aiHidden||(B.isHidden&&B.isHidden())){aiUnhide();return}
/* 点到底栏（菜单/输入行/选项/面板/徽章/药水/隐藏按钮）不推进台词：那些控件自己处理点击，
   否则点输入框想打字也会把台词翻过去。点对话框/背景/立绘才推进。 */
if(e.target&&e.target.closest&&e.target.closest('#menu,#aiFree,#chs,#hud,#qm,.scr,#cfm,#cap,#cgv,#cgGen,#aiBadge,#potionBtn,#hideBtn,#toast'))return;
if(aiTyping)aiDoneTyping(); /* 正在打字：点一下跳过打字，停在这句等再点一下 */
else if(aiWaiting)aiAdvance(); /* 打完字在等点：点一下播下一句 */
});
aiRenderGal();
if(B.refreshTitle)B.refreshTitle(); /* ai-ui 比 engine 晚加载：补刷标题，否则刷新页面后「继续游戏」会被错误置灰 */
})();
