// 用法：node tools/check-ai-prompt.js —— 检查 AI 提示词和代码、素材是否一致，并测试工具分发与长期记忆。
// 1) 提示词里必须逐个出现：全部背景、立绘文件名、BGM、AI 结局、角色代号、非字段类工具
// 2) 素材目录里的名字必须真有文件
// 3) callTool 的换装/性转/回退；memo 解析；memoText 预算；历史消息格式
const fs=require('fs'),vm=require('vm'),path=require('path');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const files=[...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m=>m[1]).filter(f=>f!=='js/engine.js');
const ctx={console};vm.createContext(ctx);
vm.runInContext(files.map(f=>fs.readFileSync(path.join(root,f),'utf8')).join('\n')+'\nthis.__x={AI_ENGINE,AI_BG,AI_BGM,AI_SPRITES,AI_ENDINGS,AI_TOOLS,CHARACTERS,callTool,AI_CY_OUTFIT_EXPR};',ctx);
const X=ctx.__x;let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
const sys=X.AI_ENGINE.buildSystemPrompt();
console.log('系统提示词长度',sys.length,'字');
// 1 目录完整
const miss=a=>a.filter(n=>sys.indexOf(n)<0);
ok(!miss(X.AI_BG.map(b=>b.n)).length,'全部 '+X.AI_BG.length+' 个背景都在提示词里 '+miss(X.AI_BG.map(b=>b.n)));
ok(!miss(X.AI_BGM.map(b=>b.n)).length,'全部 '+X.AI_BGM.length+' 首 BGM 都在提示词里');
const allSpr=Object.values(X.AI_SPRITES).flatMap(s=>s.files);
ok(!miss(allSpr).length,'全部 '+allSpr.length+' 个立绘文件名都在提示词里 '+miss(allSpr).slice(0,3));
ok(!miss(Object.keys(X.AI_ENDINGS)).length,'全部 AI 结局 id 都在提示词里');
ok(!miss(Object.keys(X.CHARACTERS).filter(k=>k!=='player')).length,'全部角色代号都在提示词里');
const actionTools=X.AI_TOOLS.filter(t=>!t.viaField).map(t=>t.name);
ok(!miss(actionTools.map(n=>'- '+n+'(')).length,'全部 actions 工具都在提示词里：'+actionTools.join('/'));
const cat=X.AI_ENGINE.toolCatalogText();
ok(['speak(','narrate(','giveOptions(','endGame('].every(n=>cat.indexOf('- '+n)<0),'speak/narrate/giveOptions/endGame 不在工具清单里（只作为输出字段）');
ok(/memo/.test(sys)&&/scene/.test(sys)&&/ending/.test(sys),'输出格式说明了 lines/actions/options/scene/memo/ending');
// 2 素材真有文件
const ex=(d,n,e)=>fs.existsSync(path.join(root,'assets',d,n+'.'+e));
ok(X.AI_BG.every(b=>b.n==='tsall'?ex('bg','tsall','png'):ex(b.n.startsWith('cg_')?'cg':'bg',b.n,'webp')),'目录里的背景/CG 都有文件');
ok(allSpr.every(n=>ex('sprites',n,'webp')),'目录里的立绘都有文件');
ok(X.AI_BGM.every(b=>fs.existsSync(path.join(root,'audio',b.n+'.mp3'))),'目录里的音乐都有文件');
const onDisk=fs.readdirSync(path.join(root,'assets/sprites')).map(f=>f.replace('.webp',''));
ok(onDisk.every(n=>allSpr.indexOf(n)>=0),'磁盘上的立绘全部收录进目录（没有漏的） '+onDisk.filter(n=>allSpr.indexOf(n)<0));
const bgDisk=[...fs.readdirSync(path.join(root,'assets/bg')),...fs.readdirSync(path.join(root,'assets/cg'))].map(f=>f.replace(/\.(webp|png)$/,''));
ok(bgDisk.every(n=>X.AI_BG.some(b=>b.n===n)),'磁盘上的背景/CG 全部收录 '+bgDisk.filter(n=>!X.AI_BG.some(b=>b.n===n)));
const bgmDisk=fs.readdirSync(path.join(root,'audio')).map(f=>f.replace('.mp3',''));
ok(bgmDisk.every(n=>X.AI_BGM.some(b=>b.n===n)),'磁盘上的音乐全部收录');
// 3 callTool
function mk(sex){const V={sex:sex||'b',cd:'',swp:{}},calls=[];return{V,calls,ctx:{bridge:{getV:()=>V,setProtagonist:(e,o)=>calls.push(['cy',e,o]),setNPC:(i,e,s)=>calls.push(['np',i,e,s]),setBg(){},playBgm(){}},state:{sex:sex||'b',cy:{on:false,o:'sch',e:'nrm'},np:{on:false},aff:{},swp:{}}}}}
let m=mk('b'),r=X.callTool('switchSprite',{id:'cyj',expression:'hap',outfit:'rst'},m.ctx);
ok(r.ok&&r.outfit==='rst'&&m.calls[0][2]==='rst'&&m.V.cd==='','主角换运动服');
let mc=mk('b');r=X.callTool('switchSprite',{id:'cyj',expression:'hap',outfit:'cas'},mc.ctx);
ok(r.ok&&r.outfit==='cas'&&mc.calls[0][2]==='cas','主角换便服 cas（米色卫衣）');
let gc=mk('g');r=X.callTool('switchSprite',{id:'cyj',expression:'sur',outfit:'cas2'},gc.ctx);
ok(r.ok&&r.outfit==='cas2'&&gc.calls[0][2]==='cas2','女生版也能换便服 cas2（黑色卫衣）');
r=X.callTool('switchSprite',{id:'cyj',expression:'sur',outfit:'jul'},m.ctx);
ok(r.ok&&r.expression==='sur'&&m.V.cd==='jul','朱丽叶戏服有 sur，直接用 sur 并设 V.cd=jul');
r=X.callTool('switchSprite',{id:'cyj',expression:'shy'},m.ctx);
ok(r.outfit==='jul'&&r.expression==='shy','不写 outfit 保持当前戏服');
r=X.callTool('switchSprite',{id:'cyj',expression:'nrm',outfit:'sch'},m.ctx);
ok(m.V.cd===''&&r.outfit==='sch','换回校服清掉 V.cd');
r=X.callTool('switchSprite',{id:'cyj',expression:'nrm',outfit:'xxx'},m.ctx);
ok(r.ok&&r.warn,'非法 outfit 回退并给 warn');
let g=mk('g');r=X.callTool('switchSprite',{id:'cyj',expression:'nrm',outfit:'mad'},g.ctx);
ok(r.outfit==='sch'&&g.V.cd==='','女生版没有男娘装，回退校服');
r=X.callTool('switchSprite',{id:'yxk',expression:'cry',position:'right'},m.ctx);
ok(r.expression==='nrm'&&r.position==='right','同学没有的表情回退 nrm，right 生效');
r=X.callTool('switchSprite',{id:'ljy',expression:'cry'},m.ctx);
ok(r.expression==='cry','李佳瑜现在 8 个表情全有，cry 不回退');
r=X.callTool('switchSprite',{id:'ljy',expression:'hap',swapped:true},m.ctx);
ok(r.swapped===true&&r.expression==='hap'&&m.V.swp.ljy===true,'李佳瑜性转版 8 个表情全有，hap 不回退');
r=X.callTool('switchSprite',{id:'yxk',expression:'hap',swapped:true},m.ctx);
ok(r.swapped===true&&r.expression==='nrm','性转版只有 nrm 的同学，hap 回退 nrm');
r=X.callTool('switchSprite',{id:'wym',expression:'hap',swapped:true},m.ctx);
ok(r.swapped===false,'没有性转立绘的同学 swapped 被忽略');
r=X.callTool('switchSprite',{id:'hu',expression:'nrm'},m.ctx);
ok(!r.ok,'没有立绘的角色（胡老师）报错而不崩');
// giveItem / showItem
let itCtx=mk('b');itCtx.ctx.state.items=[];let imgAsked=null;
itCtx.ctx.requestItemImage=function(it,p){imgAsked={it:it,p:p}};
itCtx.ctx.onItem=function(){};
r=X.callTool('giveItem',{name:'一杯热豆浆',desc:'常一江请的豆浆',to:'player',imagePrompt:'一杯豆浆'},itCtx.ctx);
ok(r.ok&&r.item&&r.item.name==='一杯热豆浆'&&itCtx.ctx.state.items.length===1,'giveItem 进背包');
ok(imgAsked&&imgAsked.p==='一杯豆浆','giveItem 带 imagePrompt 时请求生成道具图');
r=X.callTool('showItem',{name:'一杯热豆浆'},itCtx.ctx);
ok(r.ok&&r.item.name==='一杯热豆浆','showItem 能找到背包里的道具');
r=X.callTool('showItem',{name:'不存在的东西'},itCtx.ctx);
ok(!r.ok,'showItem 找不到道具时报错而不崩');
r=X.callTool('giveItem',{desc:'没名字'},itCtx.ctx);
ok(!r.ok,'giveItem 缺名字时报错');
// 4 memo / 上下文
const raw=JSON.stringify({lines:[{kind:'speak',speaker:'C',text:'……行。',done:true}],actions:[],options:['a','b'],scene:'教室',memo:'  常一江答应周六帮忙磨豆浆  '});
const p=X.AI_ENGINE.parseTurn(raw);
ok(p.turn&&p.turn.memo==='常一江答应周六帮忙磨豆浆','parseTurn 读出并清理 memo');
ok(X.AI_ENGINE.parseTurn(JSON.stringify({lines:[{kind:'narrate',speaker:'',text:'风。',done:true}]})).turn.memo==='','没写 memo 时为空串，不报错');
const st={pn:'小明',pg:'m',turn:30,seed:'ro1-1',openingText:'\n在场：常一江\n杯子',aff:{cyj:21,ljy:5},scene:'天台',bg:'04_school_rooftop',bgm:'Healing1',cy:{on:true,o:'jul',e:'shy'},np:{on:true,id:'ljy',e:'hap',side:'l'},sex:'b',cgCount:2,swp:{ljy:true},met:{ljy:1},events:[],memos:[],history:[]};
for(let i=1;i<=30;i++)st.memos.push({t:i,m:'第'+i+'回合发生的重要事实：'+'甲'.repeat(30),a:i>1?'选了「选项'+i+'」':''});
const c=X.AI_ENGINE.buildAiContext(st,'玩家选了：「好」');
ok(/第30回合/.test(c)&&c.indexOf('第1回合［')<0||/已省略/.test(c)||c.length<5000,'上下文长度合理 '+c.length+' 字');
const mt=X.AI_ENGINE.memoText(st);
ok(mt.length<=1800,'memoText 受预算限制（'+mt.length+' 字）且保留最近的：'+/第30回合/.test(mt));
ok(/名字“小明”/.test(c)&&/第 31 回合/.test(c),'上下文含玩家名字与回合号');
ok(/朱丽叶戏服/.test(c)&&/性转/.test(c),'上下文含主角服装与性转同学');
ok(/尚未登场/.test(c)&&/赵鸣远/.test(c),'上下文列出尚未登场的角色');
ok(/第 31 回合.*展开|升温|收束/.test(c)||/阶段/.test(c),'上下文带节奏提示');
st.turn=38;ok(/必须收尾/.test(X.AI_ENGINE.buildAiContext(st,'x')),'第 39 回合提示必须收尾');
const h={turn:3,playerAction:'p',scene:'教室',lines:[{kind:'speak',speaker:'cyj',text:'嗯',done:true}],turnObj:{actions:[{name:'generateCG',args:{prompt:'一二三四五六七八九十一二三四五六七八九十一二三四五六七八九十',moment:'m'}},{name:'addAffection',args:{id:'cyj',delta:1}}],options:['a','b'],memo:'记一下'}};
const ha=JSON.parse(X.AI_ENGINE.historyAssistant(h));
ok(ha.actions.length===2&&ha.actions[0].args.prompt.length<=25&&ha.lines[0].speaker==='C'&&ha.memo==='记一下'&&ha.scene==='教室','历史消息带 actions/scene/memo，说话人还原成 C，CG prompt 被截短');
const old=JSON.parse(X.AI_ENGINE.historyAssistant({turn:1,speaker:'ljy',dialogue:'喂',narration:'风',options:[]}));
ok(old.lines.length===2,'旧存档（只有 dialogue/narration）也能生成历史消息');
console.log(fails?('FAILED '+fails):'ALL PASS');process.exit(fails?1:0);
