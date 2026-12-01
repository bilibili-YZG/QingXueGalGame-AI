/* ---- AI 模式 · 界面与回合流程 ----
剧本模式（engine.js）完全不动；AI 模式用自己的状态 AIS，
只通过 window.XYL_AI 桥接调用引擎的渲染（背景/立绘/音乐/HUD）。
存档键 xyl_ai_save / 成就 xyl_ai_ach / CG xyl_ai_cg，与剧本存档互不干扰。 */
var AI_SAVE_KEY='xyl_ai_save', AI_ACH_KEY='xyl_ai_ach', AI_CG_KEY='xyl_ai_cg';
var AI_ACH=[
{id:'ai_first',n:'第一次 AI 对话',d:'完成 AI 模式的第一个回合'},
{id:'ai_10',n:'十回合',d:'一局 AI 故事里走完 10 回合'},
{id:'ai_30',n:'三十回合',d:'一局 AI 故事里走完 30 回合'},
{id:'ai_heart',n:'心动',d:'AI 模式里常一江好感达到 50'},
{id:'ai_cg',n:'第一张 CG',d:'AI 按剧情生成第一张 CG'},
{id:'ai_end',n:'第一个 AI 结局',d:'打出任意一个 AI 结局'},
{id:'ai_free',n:'自由发挥',d:'在 AI 模式里用自由输入说了一句话'},
{id:'ai_3char',n:'众星捧月',d:'一局里遇到 3 位以上不同角色'}
];
var AIS=null; /* 当前 AI 局状态 */
function aiBridge(){return window.XYL_AI||{}}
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
function aiAchCount(){return Object.keys(aiAchGet()).length}
/* ---- 随机开局 ---- */
function aiPickOpening(){
var i=Math.floor(Math.random()*RANDOM_OPENINGS.length);
return RANDOM_OPENINGS[i];
}
function aiOpeningText(o){
var names=o.chars.map(function(id){return CHARACTERS[id]?CHARACTERS[id].name:id}).join('、');
return '\n在场：'+names+'\n'+o.hook;
}
/* ---- 新局 / 继续 ---- */
function aiNewState(pn,pg,opening){
return {v:1,pn:pn,pg:pg,sex:'b',aff:{cyj:0},bg:'07_school_gate_sakura',bgm:'Upbeat1',
cy:{on:false,o:'sch',e:'nrm'},np:{on:false,id:'',e:'nrm',side:'l'},
scene:'开场',turn:0,seed:opening.id+'-'+Date.now(),opening:opening.id,
openingText:aiOpeningText(opening),history:[],summary:'',met:{},ended:false,cgCount:0};
}
function aiSave(){
if(!AIS)return;
try{localStorage.setItem(AI_SAVE_KEY,JSON.stringify({v:1,time:Date.now(),state:AIS}))}catch(e){}
}
function aiLoad(){
try{var d=JSON.parse(localStorage.getItem(AI_SAVE_KEY)||'null');return d&&d.state?d.state:null}catch(e){return null}
}
/* ---- 打字机（复刻剧本模式的手感）---- */
var aiTyping=false,aiTmr=null,aiFull='',aiCi=0;
function aiType(text,name,done){
var B=aiBridge(), st=B.getSettings?B.getSettings():{};
var sp=st.spd>=100?0:Math.max(8,70-(st.spd||60)*.62);
aiEl('nm').textContent=name||'';aiEl('nm').className=name?'':'none';
aiEl('tx').className=name?'':'nar';aiEl('tx').textContent='';
aiEl('box').classList.add('on');aiEl('menu').classList.remove('on');
aiFull=text||'';aiCi=0;aiTyping=true;aiEl('nx').style.visibility='hidden';
clearInterval(aiTmr);
if(sp===0){aiDoneTyping(done);return}
aiTmr=setInterval(function(){
aiCi++;aiEl('tx').textContent=aiFull.slice(0,aiCi);
if(aiCi>=aiFull.length)aiDoneTyping(done);
},sp);
}
function aiDoneTyping(done){
clearInterval(aiTmr);aiTyping=false;aiEl('tx').textContent=aiFull;aiEl('nx').style.visibility='visible';
if(done)done();
}
/* ---- 显示一回合：先旁白，再台词 ---- */
function aiShowTurn(turn,done){
var sp=turn.speaker||'';
var name=sp==='C'?'常一江':sp==='P'?(AIS.pn||'你'):sp===''?'':(CHARACTERS[sp]?CHARACTERS[sp].name:sp);
var text=(turn.narration?turn.narration+'\n':'')+(turn.dialogue||'');
if(!text){if(done)done();return}
aiType(text,name,done);
}
/* ---- 选项 ---- */
function aiShowOptions(options){
var box=aiEl('chs');box.innerHTML='';
options.forEach(function(t,i){
var b=document.createElement('button');b.className='ch';b.textContent=t;b.dataset.n=i+1;
b.onclick=function(e){e.stopPropagation();box.classList.remove('on');aiChoose(t)};
box.appendChild(b);
});
var fb=document.createElement('button');fb.className='ch rw';fb.textContent='✎ 自由输入…';
fb.onclick=function(e){e.stopPropagation();box.classList.remove('on');var inp=aiEl('aiInput');if(inp)inp.focus()};
box.appendChild(fb);
box.classList.add('on');
}
/* ---- 回合主流程 ---- */
function aiDoTurn(playerAction,retry){
if(!AIS||AIS.ended||AIS.busy)return;
if(!aiCfgHasText()){aiToast('先在设置 › AI 设置里填文字 API 的 Key / Base / 模型',1);aiOpenSettingsAI();return}
AIS.busy=true;
aiEl('tx').textContent='AI 正在写剧情…';aiEl('nm').textContent='';aiEl('box').classList.add('on');
var cfg=aiCfgGet('text');
var sys=AI_ENGINE.buildSystemPrompt();
var msgs=[{role:'system',content:sys}];
(AIS.history||[]).slice(-6).forEach(function(h){
msgs.push({role:'user',content:h.playerAction||'（继续）'});
msgs.push({role:'assistant',content:JSON.stringify(h.turn)});
});
msgs.push({role:'user',content:AI_ENGINE.buildAiContext(AIS,playerAction)});
AI_ENGINE.callText(msgs,cfg).then(function(raw){
var parsed=AI_ENGINE.parseTurn(raw);
if(parsed.error&&!retry){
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
var turn=parsed.turn;
if(parsed.warns&&parsed.warns.length)aiToast(parsed.warns[0],1);
var ctx={bridge:aiBridge(),state:AIS,
onAffection:function(id,d,nv){
if(d>0)aiToast('♥ '+(CHARACTERS[id]?CHARACTERS[id].name:id)+'的好感度 +'+d);
else if(d<0)aiToast('♥ '+(CHARACTERS[id]?CHARACTERS[id].name:id)+'的好感度 '+d);
var B=aiBridge();if(B.sfx)B.sfx(d>0?'heart':'down');
if(id==='cyj'&&nv>=50)aiAchUnlock('ai_heart');
},
onImage:function(url,prompt,moment){
aiAddCG(url,prompt,moment);
aiShowCG(url,'AI 生成 · '+moment);
},
showCG:function(u,cap){aiShowCG(u,cap)},
endGame:function(eid,ep){aiEndGame(eid,ep)}
};
return AI_ENGINE.runActions(turn,ctx).then(function(results){
var imgFail=results.some(function(r){return r.tool==='generateCG'&&!r.ok});
if(imgFail)aiToast('图片 API 未配置或生成失败，已用现有背景代替',1);
return turn;
});
}).then(function(turn){
AIS.turn=(AIS.turn||0)+1;
AIS.scene=turn.scene||AIS.scene;
var entry={turn:AIS.turn,speaker:turn.speaker||'',dialogue:turn.dialogue||'',narration:turn.narration||'',playerAction:playerAction,scene:AIS.scene};
AIS.history.push(entry);
if(AIS.history.length>40)AIS.history.shift();
var line='第'+AIS.turn+'回合（'+AIS.scene+'）：'+(turn.speaker?(CHARACTERS[turn.speaker]?CHARACTERS[turn.speaker].name:turn.speaker)+'：':'')+(turn.dialogue||'');
AIS.summary=((AIS.summary?AIS.summary+' ':'')+line).slice(-900);
(turn.actions||[]).forEach(function(a){
if(a&&a.name==='switchSprite'&&a.args&&a.args.id&&a.args.id!=='cyj')AIS.met[a.args.id]=1;
});
if(Object.keys(AIS.met||{}).length>=3)aiAchUnlock('ai_3char');
aiSave();
AIS.busy=false;
if(turn.ending){return} /* endGame 已由工具处理 */
aiShowTurn(turn,function(){
if(AIS.turn===1)aiAchUnlock('ai_first');
if(AIS.turn>=10)aiAchUnlock('ai_10');
if(AIS.turn>=30)aiAchUnlock('ai_30');
var opts=(turn.options&&turn.options.length)?turn.options:['继续','（自由输入）'];
aiShowOptions(opts);
});
}).catch(function(e){
AIS.busy=false;
aiEl('tx').textContent='AI 出错了：'+String(e&&e.message||e)+'。请检查设置 › AI 设置里的 Key / Base / 模型，或点选项里的重试。';
aiEl('nm').textContent='';aiEl('box').classList.add('on');
aiShowOptions(['重试','回到标题']);
});
}
function aiChoose(text){
if(!AIS||AIS.busy)return;
if(text==='回到标题'){aiToTitle();return}
if(text==='重试'){aiDoTurn(AIS.lastAction||'（继续）',true);return}
AIS.lastAction=text;
aiDoTurn(text,false);
}
/* ---- CG：生成、显示、收藏 ---- */
function aiAddCG(url,prompt,moment){
var g=aiGet(AI_CG_KEY,[]);
g.push({url:url,prompt:prompt,moment:moment||'',turn:AIS?AIS.turn:0,time:Date.now()});
aiSet(AI_CG_KEY,g);
if(AIS)AIS.cgCount=(AIS.cgCount||0)+1;
aiAchUnlock('ai_cg');
aiRenderGal();
}
function aiShowCG(url,caption){
var c=aiEl('cgv');
if(!c)return;
if(url.indexOf('cg_')===0){c.style.backgroundImage='url("assets/cg/'+url+'.webp")'}
else{c.style.backgroundImage='url("'+url+'")'}
c.classList.add('on');
if(caption)aiToast(caption);
}
function aiRenderGal(){
var g=aiEl('aiGalGrid');if(!g)return;
var list=aiGet(AI_CG_KEY,[]);
g.innerHTML=list.length?'':'<p class="hint">还没有 AI 生成的 CG。AI 在关键剧情时刻会自动生成。</p>';
list.slice().reverse().forEach(function(c){
var d=document.createElement('div');d.className='cgc';
d.innerHTML='<div class="cgi"></div><b></b><span></span>';
d.querySelector('.cgi').style.backgroundImage='url("'+c.url+'")';
d.querySelector('b').textContent=c.moment||'AI CG';
d.querySelector('span').textContent='第 '+c.turn+' 回合';
d.onclick=function(e){e.stopPropagation();aiShowCG(c.url,c.moment||'')};
g.appendChild(d);
});
}
/* ---- 结局 ---- */
function aiEndGame(eid,epilogue){
if(!AIS)return;
var e=AI_ENDINGS[eid]||{n:'AI 结局',tag:'AI'};
AIS.ended=true;AIS.busy=false;
aiEl('box').classList.remove('on');aiEl('menu').classList.remove('on');aiEl('chs').classList.remove('on');aiEl('aiFree').classList.remove('on');
aiEl('eT').textContent='AI 结局 · '+e.tag;aiEl('eN').textContent=e.n;
aiEl('eG').textContent='AI 模式 · 第 '+AIS.turn+' 回合';
aiEl('eC').textContent=epilogue||'';
aiEl('eChart').innerHTML='';
aiEl('eB').textContent='回到标题';
aiEl('endc').classList.add('on');
var B=aiBridge();if(B.playBgm)B.playBgm(eid==='ai_distant'||eid==='ai_bitter'?'Melancholy2':eid==='ai_funny'?'Funny1':eid==='ai_open'?'Healing2':'Happy1');
aiAchUnlock('ai_end');
aiSave();
}
/* ---- 回到标题 / 剧本模式 ---- */
function aiToTitle(){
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
}
/* ---- 药水按钮：常一江喝药水变性（AI 模式 + 剧本模式都可用）---- */
var aiPotionCd=0;
function aiPotion(){
var now=Date.now();if(now<aiPotionCd)return;aiPotionCd=now+1500;
var B=aiBridge();if(!B.swapGender){aiToast('当前版本不支持变身',1);return}
var sex=B.swapGender();
if(B.fx)B.fx('flash');if(B.sfx)B.sfx('magic');
var isGirl=sex==='g';
aiToast(isGirl?'⚠ 常一江喝下药水，变成了女生……！':'⚠ 常一江喝下药水，变回男生了！',1);
var btn=aiEl('potionBtn');if(btn)btn.textContent=isGirl?'🧪 药水（女）':'🧪 药水（男）';
if(window.XYL_AI_MODE&&AIS){
AIS.sex=sex;
AIS.summary=((AIS.summary?AIS.summary+' ':'')+'（常一江喝下药水，变成了'+(isGirl?'女生':'男生')+'。）').slice(-900);
AIS.history.push({turn:AIS.turn,speaker:'',dialogue:'',playerAction:'喝药水'});
aiSave();
}
}
function aiSyncPotionBtn(){
var B=aiBridge(), btn=aiEl('potionBtn');if(!btn)return;
var inGame=B.getInGame?B.getInGame():false;
var titleOn=aiEl('title')&&aiEl('title').classList.contains('on');
var anyPanel=document.querySelector('.scr.on:not(#title)');
btn.style.display=(inGame&&!titleOn&&!anyPanel)?'':'none';
if(inGame){
var V=B.getV?B.getV():{};
btn.textContent=(V&&V.sex==='g')?'🧪 药水（女）':'🧪 药水（男）';
}
}
/* ---- AI 模式入口 ---- */
function aiBegin(){
/* 由 engine 的 sGo 钩子调用：此时 V 已由开局表单创建 */
var B=aiBridge(), V=B.getV?B.getV():{};
AIS=aiNewState(V.pn||'你',V.pg||'m',aiPickOpening());
AIS.sex='b';
window.XYL_AI_MODE=true;
if(B.initV)B.initV({pn:AIS.pn,pg:AIS.pg,sex:'b',aff:0,chaos:0,fr:0,neg:0,swp:{}});
if(B.setInGame)B.setInGame(true);
if(B.setBg)B.setBg('07_school_gate_sakura');
if(B.playBgm)B.playBgm('Upbeat1');
aiEl('aiBadge').classList.add('on');
aiEl('aiFree').classList.add('on');
aiShowSetup();
}
function aiShowSetup(){
var saved=aiLoad();
aiEl('aiContinue').style.display=saved?'':'none';
aiShowOpening(AIS.openingObj||(AIS.openingObj=aiPickOpening()));
aiEl('aiSetup').classList.add('on');
}
function aiShowOpening(o){
AIS.openingObj=o;
aiEl('aiOpenTxt').textContent=aiOpeningText(o);
}
function aiStartFromOpening(){
var o=AIS.openingObj||aiPickOpening();
AIS.opening=o.id;
AIS.seed=o.id+'-'+Date.now();
AIS.bg='07_school_gate_sakura';
aiEl('aiSetup').classList.remove('on');
var B=aiBridge();
if(B.setBg)B.setBg(o.place&&AI_BG_NAMES.indexOf(o.place)>=0?o.place:'07_school_gate_sakura');
AIS.bg=o.place||AIS.bg;AIS.scene=o.event;
aiDoTurn('开局：'+o.event+' '+o.hook,false);
}
function aiContinueSaved(){
var s=aiLoad();if(!s){aiToast('没有找到 AI 存档',1);return}
AIS=s;
window.XYL_AI_MODE=true;
var B=aiBridge();
if(B.initV)B.initV({pn:AIS.pn,pg:AIS.pg,sex:AIS.sex||'b',aff:(AIS.aff&&AIS.aff.cyj)||0,chaos:0,fr:0,neg:0,swp:{}});
if(B.setInGame)B.setInGame(true);
if(B.setBg)B.setBg(AIS.bg||'07_school_gate_sakura');
if(AIS.cy&&AIS.cy.on&&B.setProtagonist)B.setProtagonist(AIS.cy.e||'nrm');
if(AIS.np&&AIS.np.on&&B.setNPC)B.setNPC(AIS.np.id,AIS.np.e||'nrm',AIS.np.side||'l');
if(B.playBgm&&AIS.bgm)B.playBgm(AIS.bgm);
aiEl('aiSetup').classList.remove('on');
aiEl('aiBadge').classList.add('on');
aiEl('aiFree').classList.add('on');
var last=AIS.history[AIS.history.length-1];
if(last){aiShowTurn({speaker:last.speaker,dialogue:last.dialogue,narration:last.narration||''},function(){
aiShowOptions((AIS.options&&AIS.options.length)?AIS.options:['继续','（自由输入）']);
})}else{aiDoTurn('（继续）',false)}
}
/* ---- 设置面板：AI 设置 ---- */
function aiSyncSettings(){
var t=aiCfgGet('text'), im=aiCfgGet('img');
var set=function(id,v){var e=aiEl(id);if(e)e.value=v||''};
set('aiTKey',t.apiKey);set('aiTBase',t.base);set('aiTModel',t.model);
set('aiIKey',im.apiKey);set('aiIBase',im.base);set('aiIModel',im.model);
}
function aiOpenSettingsAI(){
var B=aiBridge();if(B.openScr)B.openScr('set');
var tab=document.querySelector('#set.tab[data-t="pAI"]');if(tab)tab.click();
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
aiEl('achc').textContent='已解锁 '+n+' / '+AI_ACH.length+'（AI 模式，与剧本成就分开记）';
aiEl('achb').style.width=(n/AI_ACH.length*100)+'%';
}
/* ---- 接线 ---- */
/* 只在浏览器里执行（tools/check-story.js 会把全部脚本拼进无 window 的 vm 里跑，只做语法/跳转检查） */
if(typeof window!=='undefined'&&typeof document!=='undefined')(function(){
var B=aiBridge();
window.XYL_AI.begin=aiBegin;
window.XYL_AI.achCount=aiAchCount;
window.XYL_AI.achTotal=AI_ACH.length;
window.XYL_AI.potion=aiPotion;
var bAI=aiEl('bAI');
if(bAI)bAI.onclick=function(){
if(!aiCfgHasText()){aiToast('AI 模式要先配文字 API：去设置 › AI 设置里填 Key / Base / 模型',1);aiOpenSettingsAI();return}
window.XYL_AI_START=true;
var bn=aiEl('bNew');if(bn)bn.click();
};
var sBack=aiEl('sBack');
if(sBack)sBack.addEventListener('click',function(){window.XYL_AI_START=false});
var re=aiEl('aiReRoll');
if(re)re.onclick=function(){aiShowOpening(aiPickOpening())};
var st=aiEl('aiStart');
if(st)st.onclick=function(){aiStartFromOpening()};
var ct=aiEl('aiContinue');
if(ct)ct.onclick=function(){aiContinueSaved()};
var sb=aiEl('aiSetupBack');
if(sb)sb.onclick=function(){aiEl('aiSetup').classList.remove('on');window.XYL_AI_START=false;window.XYL_AI_MODE=false};
var send=aiEl('aiSend'), inp=aiEl('aiInput');
function sendFree(){
if(!AIS||AIS.busy||!inp)return;
var t=inp.value.trim();if(!t)return;
inp.value='';AIS.lastAction='（自由输入）'+t;
aiAchUnlock('ai_free');
aiDoTurn(AIS.lastAction,false);
}
if(send)send.onclick=function(e){e.stopPropagation();sendFree()};
if(inp)inp.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();sendFree()}e.stopPropagation()});
var sv=aiEl('aiSaveBtn');
if(sv)sv.onclick=function(e){e.stopPropagation();aiSave();aiToast('AI 存档已保存')};
var gb=aiEl('aiGalBtn');
if(gb)gb.onclick=function(e){e.stopPropagation();aiRenderGal();aiEl('aiGal').classList.add('on')};
var tb=aiEl('aiTitleBtn');
if(tb)tb.onclick=function(e){e.stopPropagation();aiToTitle()};
var cg=aiEl('cgv');
if(cg)cg.addEventListener('click',function(){cg.classList.remove('on')});
var pb=aiEl('potionBtn');
if(pb)pb.addEventListener('click',function(e){e.stopPropagation();aiPotion()});
setInterval(aiSyncPotionBtn,500);
/* 设置字段：输入即保存 */
[['aiTKey','text','apiKey'],['aiTBase','text','base'],['aiTModel','text','model'],
['aiIKey','img','apiKey'],['aiIBase','img','base'],['aiIModel','img','model']].forEach(function(cfg){
var el=aiEl(cfg[0]);if(!el)return;
el.addEventListener('input',function(){var p={};p[cfg[2]]=el.value.trim();aiCfgSet(cfg[1],p)});
});
[['aiTShow','aiTKey'],['aiIShow','aiIKey']].forEach(function(p){
var b=aiEl(p[0]),el=aiEl(p[1]);if(!b||!el)return;
b.onclick=function(){el.type=el.type==='password'?'text':'password';b.textContent=el.type==='password'?'显示':'隐藏'};
});
var tc=aiEl('aiTClear'),ic=aiEl('aiIClear');
if(tc)tc.onclick=function(){aiCfgClear('text');aiSyncSettings();aiToast('已清除文字 API 设置')};
if(ic)ic.onclick=function(){aiCfgClear('img');aiSyncSettings();aiToast('已清除图片 API 设置')};
var tt=aiEl('aiTTest'),it=aiEl('aiITest');
if(tt)tt.onclick=function(){aiTest('text')};
if(it)it.onclick=function(){aiTest('img')};
var ps=aiEl('aiPreset');
if(ps)ps.onchange=function(){
var p=AI_PRESETS[ps.value];if(!p)return;
if(p.textBase)aiCfgSet('text',{base:p.textBase,model:p.textModel});
if(p.imgBase)aiCfgSet('img',{base:p.imgBase,model:p.imgModel});
aiSyncSettings();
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
if(stage)stage.addEventListener('click',function(){
if(!window.XYL_AI_MODE)return;
if(aiTyping)aiDoneTyping();
});
aiRenderGal();
})();
