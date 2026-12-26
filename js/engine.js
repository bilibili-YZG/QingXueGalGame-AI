(function(){
var $=function(i){return document.getElementById(i)};
var stage=$('stage');
var TRK=['Upbeat1','Upbeat2','Upbeat3','Upbeat4','Healing1','Healing2','TechMysterious1','Cozy1','Happy1','Melancholy1','Melancholy2','Funny1','Playful1','Dark1','Dark2','Tense1','Tense2','Mysterious1','Mysterious2'];
var TRK_ZH={Upbeat1:'明快日常一',Upbeat2:'明快日常二',Upbeat3:'活力',Upbeat4:'热闹',Healing1:'静谧治愈',Healing2:'温柔治愈',TechMysterious1:'科技神秘',Cozy1:'温暖',Happy1:'甜蜜',Melancholy1:'雨与惆怅',Melancholy2:'遗憾',Funny1:'搞笑',Playful1:'俏皮',Dark1:'阴沉压迫一',Dark2:'阴沉压迫二',Tense1:'紧张对峙一',Tense2:'紧张对峙二',Mysterious1:'神秘一',Mysterious2:'神秘二'};
/* 素材版本号 XYL_BUILD：由 tools/gen-precache.js 按 precache 版本自动盖戳（脚本算哈希时把这一行按空值归一化，不会自引用）。
   本地素材 URL 统一经 assetV 带上 ?v=<版本>：同名文件换了内容、版本一变就是新地址，浏览器 HTTP 缓存里的旧图自然作废；
   版本为空（没盖戳）时不加参数，和旧行为一致。外链 / data / blob 不动。 */
var XYL_BUILD='db6a4520bb';
function assetV(u){if(!u||typeof u!=='string')return u;if(/^(https?:)?\/\//.test(u)||u.indexOf('data:')===0||u.indexOf('blob:')===0)return u;if(!XYL_BUILD)return u;return u+(u.indexOf('?')<0?'?v=':'&v=')+XYL_BUILD}
window.assetV=assetV;
function img(n){if(ASSETS&&ASSETS[n])return assetV(ASSETS[n]);if(n==='tsall')return assetV('assets/bg/tsall.png');var d=n.indexOf('spr_')===0?'sprites':n.indexOf('cg_')===0?'cg':'bg';return assetV('assets/'+d+'/'+n+'.webp')}
var IS_TOUCH=('ontouchstart' in window)||navigator.maxTouchPoints>0;

/* ---------- 存储 ---------- */
function sget(k){try{return localStorage.getItem(k)}catch(e){return null}}
function sset(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function sdel(k){try{localStorage.removeItem(k)}catch(e){}}
var MEM={};
function lget(k){var r=sget(k);return r!==null?r:(MEM[k]||null)}
function lset(k,v){MEM[k]=v;sset(k,v)}
function ldel(k){delete MEM[k];sdel(k)}
function jget(k,d){try{return JSON.parse(lget(k)||'null')||d}catch(e){return d}}

/* ---------- 设置 ---------- */
var DEF={vol:60,mute:0,bgPause:1,spd:60,aut:60,font:'m',opa:100,ui:'auto',rot:1,shake:1,motion:1,skipAll:0,keepMode:0,hud:1,afft:1,rdc:1,sfx:1,bgv:100,sev:100};
var settings={};
function loadSet(){settings=Object.assign({},DEF);var st=jget('xyl_set',{});
  try{if(!lget('xyl_set')&&window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches){settings.motion=0;settings.shake=0}}catch(e){}
 for(var k in st)if(k in DEF)settings[k]=st[k]}
loadSet();
function saveSet(){lset('xyl_set',JSON.stringify(settings))}

/* ---------- 状态 ---------- */
var V={},cur={i:0,bg:'',bgm:0,slots:{l:null,r:null},lbl:''};
var typing=false,tmr=null,full='',ci=0,hidden=false,logs=[],inGame=false,autoT=null;
function tok(t){
  if(typeof t==='function')t=t(V);
  var ta=V.sex==='g'?'她':'他',zh=V.pg==='f'?'她':'他';
  return t.replace(/\{P\}/g,V.pn||'你').replace(/\{他\}|\{她\}/g,ta).replace(/\{主\}/g,zh).replace(/\{组\}/g,PAIRN(V));
}

/* ---------- 缩放 / 横置 / 手机模式 ---------- */
var SC=1,TX=0,TY=0,ROT=false,MOB=false;
function insets(){var c=getComputedStyle($('safe'));return{t:parseFloat(c.paddingTop)||0,r:parseFloat(c.paddingRight)||0,b:parseFloat(c.paddingBottom)||0,l:parseFloat(c.paddingLeft)||0}}
function fit(){
  var w=window.innerWidth,h=window.innerHeight,ins=insets();
  var portrait=h>w;
  ROT=portrait&&settings.rot==1;
  var hint=portrait&&!ROT;
  $('rot').classList.toggle('on',hint);
  var aw=w-ins.l-ins.r,ah=h-ins.t-ins.b-(hint?44:0);
  if(ROT){
    SC=Math.min(ah/1280,aw/720);
    var ww=720*SC,hh=1280*SC;
    TX=ins.l+(aw-ww)/2+ww;TY=ins.t+(ah-hh)/2;
  }else{
    SC=Math.min(aw/1280,ah/720);
    TX=ins.l+(aw-1280*SC)/2;TY=ins.t+(ah-720*SC)/2;
  }
  var r=ROT?'90deg':'0deg';
  stage.style.setProperty('--sc',SC);stage.style.setProperty('--tx',TX+'px');stage.style.setProperty('--ty',TY+'px');stage.style.setProperty('--rot',r);
  stage.style.transform='translate('+TX+'px,'+TY+'px) rotate('+r+') scale('+SC+')';
  var m=settings.ui==='mob'||(settings.ui==='auto'&&((IS_TOUCH&&Math.min(w,h)<600)||SC<0.62));
  if(m!==MOB){MOB=m;stage.classList.toggle('mob',MOB);applyLook()}
}
window.addEventListener('resize',fit);
window.addEventListener('orientationchange',function(){setTimeout(fit,250)});
if(window.visualViewport)window.visualViewport.addEventListener('resize',fit);

function applyLook(){
  var fs={s:24,m:27,l:31}[settings.font]||27;
  stage.style.setProperty('--fs',(fs+(MOB?6:0))+'px');
  stage.style.setProperty('--boxa',settings.opa/100);
  stage.classList.toggle('nomo',settings.motion==0);
  updHud();
}

/* ---------- 音乐 ---------- */
/* 曲目以曲名（文件名去扩展名）为键：MU('Upbeat1')。MU(数字) 也兼容，按 TRK 顺序取。 */
var aud=null,audN='';
function normTrk(n){
  if(typeof n==='number')return TRK[n-1]||TRK[0];
  if(typeof n!=='string')return TRK[0];
  if(TRK.indexOf(n)>=0)return n;
  if(/^\d+$/.test(n))return TRK[+n-1]||TRK[0];
  return n;                                   // 未知曲名原样尝试，找不到时静音并在设置里标注
}
function trackUrls(n){var i=TRK.indexOf(n);var urls=['audio/'+n+'.mp3'];if(i>=0)urls.push('audio/'+(i+1)+'.'+n+'.mp3','audio/'+(i+1)+'.mp3');return urls.map(function(u){return assetV(u)})}
function tvol(){return settings.mute==1?0:settings.vol/100*settings.bgv/100}   // 音乐音量 = 总音量 × 音乐
function svol(){return settings.mute==1?0:settings.vol/100*settings.sev/100}   // 音效音量 = 总音量 × 音效
function fadeOut(a){var s=setInterval(function(){try{a.volume=Math.max(0,a.volume-.06)}catch(e){}if(a.volume<=.02){clearInterval(s);a.pause()}},60)}
function playBgm(n){
  n=normTrk(n);if(inGame&&TRK.indexOf(n)>=0)seenAdd('xyl_bgm',n);
  if(!n||n===audN&&aud&&!aud.paused)return;
  audN=n;
  if(aud){fadeOut(aud);aud=null}
  var urls=trackUrls(n),k=0;
  var a=new Audio();a.loop=true;a.volume=0;a.preload='auto';
  a.onerror=function(){k++;if(k<urls.length){a.src=encodeURI(urls[k]);a.load();tryPlay(a)}else {$('nowp').textContent=n+'（缺失）';console.warn('BGM missing:',urls)}};
  a.src=encodeURI(urls[0]);
  aud=a;tryPlay(a);
  var s=setInterval(function(){if(aud!==a){clearInterval(s);return}var t=tvol();a.volume=Math.min(t,a.volume+.04);if(a.volume>=t)clearInterval(s)},80);
  $('nowp').textContent=n+(TRK_ZH[n]?'·'+TRK_ZH[n]:'');
  setTimeout(warmBgm,4000);
}
var warmed=false;
function warmBgm(){if(warmed)return;warmed=true;var q=['Upbeat1','Cozy1','Playful1','Healing1','Upbeat3','TechMysterious1','Funny1','Healing2','Happy1','Melancholy1'],i=0;
  (function nx(){if(i>=q.length)return;var u=encodeURI(trackUrls(q[i++])[0]);fetch(u,{cache:'force-cache'}).then(function(r){return r.blob()}).then(function(){setTimeout(nx,1500)}).catch(function(){setTimeout(nx,1500)})})()}
function tryPlay(a){if(document.hidden&&settings.bgPause==1)return;var p=a.play();if(p&&p.catch)p.catch(function(){})}

/* ---- 合成音效（WebAudio，无需素材文件；音量跟随主音量/静音）---- */
var _ac=null;
function _ctx(){if(_ac)return _ac;try{var A=window.AudioContext||window.webkitAudioContext;if(A)_ac=new A()}catch(e){}return _ac}
function _tone(f,t0,d,type,g,f2){var a=_ctx();if(!a)return;var v=svol();if(!v)return;
  var o=a.createOscillator(),n=a.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f,a.currentTime+t0);
  if(f2)o.frequency.exponentialRampToValueAtTime(f2,a.currentTime+t0+d);
  var pk=Math.min(.5,(g||.15)*v*1.4);n.gain.setValueAtTime(.0001,a.currentTime+t0);n.gain.exponentialRampToValueAtTime(pk,a.currentTime+t0+.012);n.gain.exponentialRampToValueAtTime(.0001,a.currentTime+t0+d);
  o.connect(n);n.connect(a.destination);o.start(a.currentTime+t0);o.stop(a.currentTime+t0+d+.03)}
function _noise(t0,d,g,hp){var a=_ctx();if(!a)return;var v=svol();if(!v)return;
  var len=Math.floor(a.sampleRate*d),b=a.createBuffer(1,len,a.sampleRate),x=b.getChannelData(0);for(var i=0;i<len;i++)x[i]=(Math.random()*2-1)*(1-i/len);
  var s=a.createBufferSource(),n=a.createGain(),f=a.createBiquadFilter();f.type='highpass';f.frequency.value=hp||800;s.buffer=b;n.gain.value=Math.min(.5,(g||.1)*v*1.4);
  s.connect(f);f.connect(n);n.connect(a.destination);s.start(a.currentTime+t0)}
var _sfxT={};
function sfx(n){
  if(settings.sfx==0||svol()===0)return;
  var nw=Date.now();if(_sfxT[n]&&nw-_sfxT[n]<(n==='tick'?70:120))return;_sfxT[n]=nw;
  var a=_ctx();if(a&&a.state==='suspended'){try{a.resume()}catch(e){}}
  switch(n){
    case 'tick':_tone(1250,0,.035,'triangle',.035);break;
    case 'click':_tone(780,0,.05,'triangle',.07);break;
    case 'pop':_tone(520,0,.08,'sine',.1,880);_tone(880,.06,.08,'sine',.07);break;
    case 'pick':_tone(660,0,.07,'triangle',.1);_tone(990,.06,.12,'triangle',.1);break;
    case 'heart':_tone(784,0,.14,'sine',.12);_tone(988,.09,.14,'sine',.12);_tone(1319,.18,.28,'sine',.1);break;
    case 'down':_tone(440,0,.18,'sine',.1,300);_tone(300,.14,.26,'sine',.09,200);break;
    case 'zap':_tone(200,0,.16,'sawtooth',.08,900);_noise(0,.12,.05,2500);break;
    case 'thump':_tone(110,0,.22,'sine',.28,45);_noise(0,.1,.06,300);break;
    case 'flash':_noise(0,.28,.08,3500);_tone(1500,0,.22,'sine',.05,3000);break;
    case 'magic':_tone(392,0,.2,'sine',.1);_tone(523,.12,.2,'sine',.1);_tone(659,.24,.2,'sine',.1);_tone(784,.36,.2,'sine',.1);_tone(1047,.48,.5,'sine',.1);_noise(.1,.8,.03,5000);break;
    case 'friend':_tone(659,0,.1,'triangle',.1);_tone(988,.09,.22,'triangle',.1);break;
    case 'hit':_tone(880,0,.08,'triangle',.12);_tone(1320,.05,.14,'triangle',.1);break;
    case 'miss':_tone(180,0,.14,'square',.05,120);break;
    case 'ach':_tone(523,0,.12,'triangle',.1);_tone(659,.1,.12,'triangle',.1);_tone(784,.2,.12,'triangle',.1);_tone(1047,.3,.4,'triangle',.1);break;
    case 'end':[523,659,784,1047,784,1047,1319].forEach(function(f,i){_tone(f,i*.16,.5,'sine',.1)});break;
    case 'sad':_tone(392,0,.4,'sine',.09);_tone(330,.3,.4,'sine',.09);_tone(262,.6,.7,'sine',.09);break;
    case 'bell':_tone(1568,0,.6,'sine',.07);_tone(2093,0,.5,'sine',.04);break;
    case 'whoosh':_noise(0,.35,.05,1200);break;
    case 'rain':for(var i=0;i<14;i++)_noise(i*.07,.05,.03,5000);break;
  }
}
function applyVol(){if(aud)aud.volume=tvol()}
// 浏览器拦截自动播放时，下一次触摸/点击补播
document.addEventListener('pointerdown',function(){if(aud&&aud.paused&&!document.hidden)tryPlay(aud)},true);
document.addEventListener('visibilitychange',function(){
  if(!aud||settings.bgPause!=1)return;
  if(document.hidden)aud.pause();else tryPlay(aud);
});

/* ---------- 画面 ---------- */
var bgi=0;
function seenAdd(k,n){var o=jget(k,{});if(!o[n]){o[n]=1;lset(k,JSON.stringify(o))}}
function setBg(n,instant){
  if(inGame&&n.indexOf('cg_')===0)seenAdd('xyl_cg',n);
  if(!instant&&cur.bg&&cur.bg!==n&&inGame){if(n==='cg_storm'||/rain|storm/.test(n))sfx('rain');else if(n.indexOf('cg_')===0)sfx('bell');else sfx('whoosh')}
  cur.bg=n;
  var nx=$('bg'+(1-bgi)),pv=$('bg'+bgi);
  nx.style.backgroundImage='url("'+img(n)+'")';
  $('bgfill').style.backgroundImage='url("'+img(n)+'")';
  if(n==='tsall'||n.indexOf('cg_')===0){var tt=new Image(),fbk=n==='cg_gate'?'07_school_gate_sakura':'01_classroom_day';tt.onerror=function(){if(cur.bg!==n)return;var f='url("'+img(fbk)+'")';nx.style.backgroundImage=f;$('bgfill').style.backgroundImage=f};tt.src=img(n)}
  if(instant){nx.style.transition='none';pv.style.transition='none'}
  nx.classList.add('on');pv.classList.remove('on');
  if(instant){void nx.offsetWidth;nx.style.transition='';pv.style.transition=''}
  bgi=1-bgi;
}
/* 立绘：预载 + 缺图自动替换 + 交叉淡入 */
var EXP=['nrm','hap','shy','sur','ann','irr','dis','cry'];
var FB={hap:['shy','nrm'],shy:['hap','nrm'],sur:['nrm'],ann:['irr','nrm'],irr:['ann','dis','nrm'],dis:['irr','nrm'],cry:['dis','nrm'],nrm:['hap']};
var BAD={},PL={t:0,d:0};
function plTrack(i){PL.t++;var f=function(){PL.d++;var b=document.getElementById('ldbar');if(!b)return;b.firstChild.style.width=(100*PL.d/PL.t)+'%';if(PL.d>=PL.t)setTimeout(function(){b.classList.add('done')},600)};i.addEventListener('load',f);i.addEventListener('error',f)}
['b','g'].forEach(function(x){['sch','rst'].forEach(function(o){EXP.forEach(function(e){
  var n='spr_cyj'+x+'_'+o+'_'+e,i=new Image();
  i.onload=function(){if(!i.naturalWidth)bad(n)};i.onerror=function(){bad(n)};i.src=img(n);plTrack(i);
})})});
['01_classroom_day','02_classroom_sunset','03_school_corridor','04_school_rooftop','05_gymnasium','06_school_library','07_school_gate_sakura','08_infirmary','09_club_room','10_school_night'].forEach(function(n){var i=new Image();i.src=img(n);plTrack(i)});
var JULMAD={jul:['nrm','hap','shy','sur','cry'],mad:['nrm','hap','ann','shy','sur','cry']};
Object.keys(JULMAD).forEach(function(o){JULMAD[o].forEach(function(e){
  var n='spr_cyjb_'+o+'_'+e,i=new Image();
  i.onload=function(){if(!i.naturalWidth)BAD[n]=1};i.onerror=function(){BAD[n]=1};i.src=img(n);plTrack(i);
})});
function isFull(f){return /^spr_cyjb_(jul|mad)_/.test(f)}
function bad(n){if(BAD[n])return;BAD[n]=1;if(cyjSlot())showSlots();refreshTitleSprite()}
function cyjSlot(){return (cur.slots.l&&cur.slots.l.id==='cyj')?cur.slots.l:((cur.slots.r&&cur.slots.r.id==='cyj')?cur.slots.r:null)}
function sprName(x,o,e,nocd){
  if(o==='cas2')o='rst'; /* 老存档服装兼容：cas2 已改名 rst */
  var other=o==='sch'?'rst':'sch';
  if(!nocd&&V&&V.cd&&x==='b'){var pre=[e].concat(FB[e]||[],['nrm']);for(var k=0;k<pre.length;k++){var q='spr_cyjb_'+V.cd+'_'+pre[k];if(!BAD[q])return q}}
  var c=[[o,e]].concat((FB[e]||[]).map(function(f){return[o,f]}),[[other,e]],[[o,'nrm']],[[other,'nrm']]);
  for(var i=0;i<c.length;i++){var n='spr_cyj'+x+'_'+c[i][0]+'_'+c[i][1];if(!BAD[n])return n}
  return 'spr_cyj'+x+'_'+o+'_nrm';
}
/* CG（含全员变身图 tsall）本身已经画了人物：播 CG 时不再叠立绘，剧本里写没写 CY / NP 都一样 */
function onCg(){var b=cur.bg||'';return b==='tsall'||b.indexOf('cg_')===0}
/* ---- 立绘位：左右两个一样大的槽位，所有角色一视同仁 ----
   cur.slots={l:槽位|null, r:槽位|null}，槽位 {id, e, o?（仅常一江的服装）}。
   左槽位是 #spr（si0/si1 交叉淡入），右槽位是 #npc（npi0/npi1 交叉淡入），渲染逻辑同一套；
   常一江按性别/服装/戏服选文件（sprName），同学按 spr_<id>[x]_sch_<表情> 候选链选文件；
   老师和常爷爷不穿校服，他们的服装档是便服 cas（spr_<id>_cas_<表情>），名单见 CAS_NPC。
   常一江不再常驻中央、不再自动占位/让位：只有被叫上场才出现，同学上场不挤他。 */
var SLOT_EL={l:'spr',r:'npc'};
var SLOT_IMG={l:['si0','si1'],r:['npi0','npi1']};
var slotTog={l:0,r:0}, slotTok={l:0,r:0};
/* 立绘 id 归一化成基础代号（性转代号去尾 x：zmyx→zmy；'C'→'cyj'），
   判断“同一个人”时用它比，免得同一个人占两边。NPN 在下面声明，调用时已初始化。 */
function slotBase(id){if(!id)return id;if(id==='C')return 'cyj';if(id==='playerx')return 'player';if(NPN[id])return id;if(id.length>1&&id.charAt(id.length-1)==='x'&&NPN[id.slice(0,-1)])return id.slice(0,-1);return id}
/* 服装档是便服 cas 的成年人：老师（胡老师/李主任/郑老师/刘老师/🐴）和常爷爷，他们不穿校服 */
var CAS_NPC={gp:1,hu:1,dean:1,zyj:1,lg:1,msh:1};
function slotFile(slot){
  if(!slot)return null;
  if(slot.id==='player'&&typeof V!=='undefined'&&V&&V.roleplayChar){ /* 扮演模式：主角槽位显示所扮角色本人的立绘（原版，不带性转） */
    if(V.roleplayChar==='cyj')return sprName((V.swp&&V.swp.player)?'g':'b',slot.o||'sch',slot.e||'nrm'); /* 扮演常一江：版本跟着主角当前性别走（锁原版开局演女版、局内变性也跟着翻） */
    slot={id:V.roleplayChar,e:slot.e,o:slot.o,g:slot.g};
  }
  if(slot.id==='cyj')return sprName(V.sex,slot.o||'sch',slot.e||'nrm');
  if(slot.id==='player'){var _psw=V.swp&&V.swp.player;var px=(_psw===true||(_psw===undefined&&V.pg==='f'))?'x':'';var o=slot.o||'cas';var _tr=[slot.e,'nrm'];for(var _i=0;_i<_tr.length;_i++){var _n='spr_player'+px+'_'+o+'_'+_tr[_i];if(!NBAD[_n])return _n}return 'spr_player'+px+'_'+o+'_nrm'}
  if(slot.id==='wyx'){var _wo=slot.o==='opn'?'opn':'sch';var _wsw=(V.swp&&V.swp.wyx)?'x':'';var _wtr=[slot.e,'nrm','hap'];for(var _wi=0;_wi<_wtr.length;_wi++){var _wn='spr_wyx'+_wsw+'_'+_wo+'_'+_wtr[_wi];if(!NBAD[_wn])return _wn}return 'spr_wyx'+_wsw+'_'+_wo+'_nrm'}
  if(slot.id==='zny'){var _zid=(V.swp&&V.swp.zny)?'znyx':'zny';var _zo=slot.o==='cas'?'cas':'sch';var _ztr=[slot.e,'nrm','hap'];for(var _zi=0;_zi<_ztr.length;_zi++){var _zn='spr_'+_zid+'_'+_zo+'_'+_ztr[_zi];if(!NBAD[_zn])return _zn}return 'spr_'+_zid+'_'+_zo+'_nrm'} /* 张宁远男版女版都有两套衣服：sch 校服 / cas 便服，按槽位 o 选，缺表情回退 nrm */
  if(slot.id==='ljy'){var _lid=(V.swp&&V.swp.ljy)?'ljyx':'ljy';var _lo=(_lid==='ljy'&&slot.o==='cas')?'cas':'sch';var _ltr=[slot.e,'nrm','hap'];for(var _li=0;_li<_ltr.length;_li++){var _ln='spr_'+_lid+'_'+_lo+'_'+_ltr[_li];if(!NBAD[_ln])return _ln}return 'spr_'+_lid+'_'+_lo+'_nrm'} /* 李佳瑜女版有校服 sch / 便服 cas 两套，按槽位 o 选；性转男版只有校服，缺表情回退 nrm */
  var tr=[slot.e,'nrm','hap'],_swId=(slot.id==='gzx'?'gzxg':slot.id+'x'),ids=(V.swp&&V.swp[slot.id])?[_swId,slot.id]:[slot.id],cand=[];
  var _o=CAS_NPC[slot.id]?'cas':'sch'; /* 老师和常爷爷是便服 cas，学生是校服 sch */
  ids.forEach(function(id){tr.forEach(function(e){var n='spr_'+id+'_'+_o+'_'+e;if(cand.indexOf(n)<0&&!NBAD[n])cand.push(n)})});
  return cand[0]||null;
}
function badSlot(side,f){
  if(!f)return;
  if(/^spr_cyj/.test(f)){if(BAD[f])return;BAD[f]=1;refreshTitleSprite()}
  else{if(NBAD[f])return;NBAD[f]=1}
  if(cur.slots[side])showSlot(side);
}
function showSlot(side){
  var slot=cur.slots[side], el=$(SLOT_EL[side]);
  el.classList.toggle('spr-ghost',!!(slot&&slot.g)); /* 虚影槽位：半透明去色（单人效果，和整场黑白 fxbw 分开） */
  if(slot&&slot.id==='player'&&V&&V.villain){slotTok[side]++;el.classList.remove('on');return} /* 反派线：主角立绘绝不出现（槽位里有 player 也藏起来） */
  if(!slot||onCg()){slotTok[side]++;el.classList.remove('on');return}
  var f=slotFile(slot);
  if(!f){slotTok[side]++;el.classList.remove('on');return}
  var ids=SLOT_IMG[side], tog=slotTog[side];
  var a=$(ids[tog]), b=$(ids[1-tog]);
  var wasOn=el.classList.contains('on');
  el.classList.toggle('full',isFull(f));
  if(a.dataset.k!==f){
    var tk=++slotTok[side];
    var swap=function(){
      if(tk!==slotTok[side])return; /* 已被之后的指令取代（例如已撤下），不再显示 */
      b.onload=null;
      if(!wasOn){a.style.transition=b.style.transition='none'}
      b.classList.add('cur');a.classList.remove('cur');slotTog[side]=1-tog;
      if(!wasOn){void b.offsetWidth;a.style.transition=b.style.transition=''}
    };
    b.onerror=function(){b.onerror=null;if(tk===slotTok[side])badSlot(side,f)};
    if(b.dataset.k!==f){b.dataset.k=f;b.src=img(f)}
    if(b.complete&&b.naturalWidth)swap();else b.onload=swap;
  }
  if(!wasOn){el.classList.remove('pop');void el.offsetWidth;el.classList.add('pop')}
  el.classList.add('on');
}
function showSlots(){showSlot('l');showSlot('r')}
function hideSlot(side){slotTok[side]++;var el=$(SLOT_EL[side]);if(el){el.classList.remove('on');el.classList.remove('spr-ghost')}}
/* ---- 天气 + 时间（AI 模式 setWeather 用）----
   #wx 是粒子层（雨丝/雪花/花瓣，只用 transform 动画，数量封顶），#wt 是时间滤镜层
   （颜色盖在背景与立绘上，不换背景图本身）。当前天气时间记在 cur 上，存档/回溯由 ai-ui.js 管；
   反复调同一组值不重建粒子层，不叠加。低端机（CPU ≤4 核或内存 ≤4GB）粒子减半；
   动态效果关了（settings.motion==0）只改滤镜、不建粒子。 */
var AI_WX_N={rain:60,snow:40,petals:30}; /* 粒子数量上限：雨 60 条、雪 40 片、花瓣 30 片 */
function wxLowEnd(){try{if(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=4)return true;if(navigator.deviceMemory&&navigator.deviceMemory<=4)return true}catch(e){}return false}
function setWeather(weather,time){
  weather=weather||cur.weather||'clear';
  if(['clear','rain','snow','petals','none'].indexOf(weather)<0)weather=cur.weather||'clear';
  if(time===undefined||time===null||time==='keep')time=cur.time||'noon';
  if(['morning','noon','sunset','night'].indexOf(time)<0)time=cur.time||'noon';
  if(cur.weather===weather&&cur.time===time)return {weather:weather,time:time,unchanged:true};
  cur.weather=weather;cur.time=time;
  var wx=$('wx'),wt=$('wt');
  if(wx){
    wx.innerHTML=''; /* 先清掉旧粒子再建新的：反复调也不会叠加 */
    if((weather==='rain'||weather==='snow'||weather==='petals')&&settings.motion!==0){
      var n=AI_WX_N[weather]||0;
      if(wxLowEnd())n=Math.ceil(n/2); /* 低端机减半：雨 30、雪 20、花瓣 15 */
      var cls=weather==='rain'?'wxr':(weather==='snow'?'wxs':'wxp');
      for(var i=0;i<n;i++){
        var p=document.createElement('i');p.className=cls;
        p.style.left=(Math.random()*100)+'%';
        if(weather==='rain'){p.style.animationDuration=(0.7+Math.random()*0.5)+'s';p.style.animationDelay=(-Math.random()*1.2)+'s'}
        else if(weather==='snow'){var sd=6+Math.random()*5;p.style.width=p.style.height=(6+Math.random()*5)+'px';p.style.animationDuration=sd+'s';p.style.animationDelay=(-Math.random()*sd)+'s';p.style.setProperty('--dx',(Math.random()*60-30)+'px')}
        else{var pd=8+Math.random()*6;p.style.animationDuration=pd+'s';p.style.animationDelay=(-Math.random()*pd)+'s';p.style.setProperty('--dx',(Math.random()*80-40)+'px')}
        wx.appendChild(p);
      }
    }
  }
  if(wt)wt.className='wt-'+time;
  return {weather:weather,time:time};
}
/* 说话时把没说话那边的立绘压暗（w 是说话人代号：'C'=常一江，'P'=玩家，同学是代号，旁白传 ''）。
   代号和槽位 id 都先归一化成基础代号再比：'C'→'cyj'，'P'→'player'，性转版去尾 x（'zmyx'→'zmy'），
   中文名反查 NPN（'李佳瑜'→'ljy'，兼容旧调用）。旁白（w 为空）或玩家说话（台上没玩家）时两边都亮回来。 */
function slotDim(w){
  var base=function(x){
    if(!x)return '';
    if(x==='C')return 'cyj';
    if(x==='P')return 'player';
    if(NPN[x])return x; /* 已是同学代号 */
    if(typeof x==='string'&&x.length>1&&x.charAt(x.length-1)==='x'&&NPN[x.slice(0,-1)])return x.slice(0,-1); /* 性转版去尾 x */
    for(var k in NPN)if(NPN[k]===x)return k; /* 中文名反查 */
    if(x==='常一江')return 'cyj';
    return String(x);
  };
  var sp=base(w);
  var allBright=!sp||sp==='player'; /* 旁白或玩家说话：台上没玩家，两边都亮 */
  ['l','r'].forEach(function(side){
    var slot=cur.slots[side];if(!slot)return;
    var on=allBright||base(slot.id)===sp;
    $(SLOT_EL[side]).classList.toggle('dim',!on);
  });
}

/* ---- 立绘预载：缺图的先标记为坏图，之后不再请求 ---- */
var NPN={ljy:'李佳瑜',yxk:'杨小焜',lxt:'刘馨桐',ctr:'陈天睿',zny:'张宁远',zmy:'赵鸣远',wym:'闻一鸣',zzy:'赵子一',lsr:'李思睿',tqz:'仝启正',wzw:'王子文',zab:'张奥博',xjt:'邢进涛',gmx:'郭梦萱',wyx:'王艺潇',wmh:'吴墨菡',lyh:'鲁雨航',fsx:'冯绍轩',gyf:'管一凡',gzx:'郭子煦',gp:'常爷爷'}; /* fsx/gyf/gzx 好感页签别显示裸代号 */
var NBAD={};
/* 同学立绘预载：缺图的先标记为坏图，之后不再请求 */
var NPC_PRELOAD={"ljy": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "ljyx": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "yxk": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "yxkx": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "lxt": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "lxtx": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "ctr": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "ctrx": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "zny": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "znyx": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "zmy": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "zmyx": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "wym": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "wymx": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "zzy": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "zzyx": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "lsr": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "lsrx": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "tqz": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "tqzx": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "wzw": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "wzwx": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "zab": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "zabx": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "xjt": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "xjtx": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "gmx": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "gmxx": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "wyx": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "wyxx": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "wmh": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "wmhx": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "lyh": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "lyhx": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "gp": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "gpx": [], "hu": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "dean": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "player": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"], "playerx": ["nrm", "hap", "shy", "sur", "ann", "irr", "dis", "cry"]};
var NPC_X=["ljy", "yxk", "lxt", "ctr", "zny", "zmy", "wym", "zzy", "lsr", "tqz", "wzw", "zab", "xjt", "gmx", "wyx", "wmh", "lyh"];
setTimeout(function(){Object.keys(NPC_PRELOAD).forEach(function(id){NPC_PRELOAD[id].forEach(function(e){
  var n='spr_'+id+'_'+((id==='player'||id==='playerx'||CAS_NPC[id])?'cas':'sch')+'_'+e,i=new Image();i.onerror=function(){NBAD[n]=1};i.src=img(n)})});
  NPC_X.forEach(function(id){var nx='spr_'+id+'x_sch_nrm',im=new Image();im.onerror=function(){NBAD[nx]=1};im.src=img(nx)});},1200);
function hideSprTemp(){hideSlot('l');hideSlot('r')}
function restoreSpr(){showSlots()}
var tLast={};
function toast(t,c){var nw=Date.now();if(tLast[t]&&nw-tLast[t]<3000)return;tLast[t]=nw;
  var d=document.createElement('div');d.className='tt'+(c?' ch2':'');d.textContent=t;$('toast').appendChild(d);
  setTimeout(function(){d.remove()},2300);
}
/* 按章节标题自动套用演出（不新增剧情步骤，旧存档不受影响）：旧相册=黑白回忆；梦境章节=上下黑边 */
/* ---------- AI 模式桥接（js/ai-ui.js、js/ai-tools.js 只调这里，剧本模式不动）----------
   剧本存档/成就/结局一律不碰：AI 好感只写 V.aff（常一江）和 AIS 自己的 aff 表，
   不调 checkStat（不解锁剧本成就），不写 xyl_auto/xyl_s*。 */
var AIAFF={};
var aiAffCaps={}; /* AI 模式各人好感上限（setAffectionCap 设的，默认 72；剧本模式不用） */
window.XYL_AI={
  setBg:setBg,playBgm:playBgm,sfx:sfx,toast:toast,fx:fx,
  getV:function(){return V},
  getCur:function(){return cur},
  getSettings:function(){return settings},
  getInGame:function(){return inGame},
  setInGame:function(v){inGame=!!v},
  openScr:openScr,closeScr:closeScr,hideScr:hideScr,setHidden:setHidden,isHidden:function(){return hidden},
  confirmBox:confirmBox, /* 返回标题确认：ai-ui.js 走桥接调这里（engine 的 IIFE 里 confirmBox 不是全局） */
  /* 常一江好感设为 nv（正常线 -16，反派线 -80..各人上限），带提示/音效/HUD；其他角色好感只记 AIAFF，不进剧本 V */
  setAff:function(nv){
    var old=V.aff||0;V.aff=Math.max((V&&V.villain)?-80:-16,Math.min(aiAffCaps.cyj||AFF_MAX,nv));
    if(settings.afft==1){if(V.aff>old)toast('♥ 常一江的好感度 +'+(V.aff-old));else if(V.aff<old)toast('♥ 常一江的好感度 '+(V.aff-old))}
    if(V.aff>old)sfx('heart');else if(V.aff<old)sfx('down');
    updHud();
  },
  setAffOther:function(id,nv){AIAFF[id]=Math.max((V&&V.villain)?-80:-16,Math.min(aiAffCaps[id]||72,nv));updHud()},
  setAffCap:function(id,cap){aiAffCaps[id]=cap}, /* setAffectionCap：调单人好感上限（40~100） */
  getAff:function(id){return id==='cyj'?(V.aff||0):(AIAFF[id]||0)},
  initV:function(o){V=Object.assign({},o);updHud()},
  setSprite:function(id,e,side,outfit,ghost){if(id==='player'&&V&&V.villain)return; /* 反派线：主角立绘绝不出现（无论主角立绘开关开没开） */side=(side==='r')?'r':'l';var s={id:id,e:e||'nrm'};if((id==='cyj'||id==='player'||id==='wyx'||id==='zny'||id==='ljy')&&outfit)s.o=outfit;if(ghost)s.g=1; /* 虚影：被提到的人露脸用，半透明去色，一眼看出不在场 */var _o=side==='r'?'l':'r';if(cur.slots[_o]&&slotBase(cur.slots[_o].id)===slotBase(id)){cur.slots[_o]=null;hideSlot(_o)} /* 同一个人不能同时占两边：写新边前先清掉另一边的同一个人（换边/性转代号时旧边会残留，两边同时显示同一张立绘），按基础代号比 */cur.slots[side]=s;showSlot(side)},
  hideSprite:function(a){if(a==='l'||a==='r'){cur.slots[a]=null;hideSlot(a);return}['l','r'].forEach(function(side){if(cur.slots[side]&&cur.slots[side].id===a){cur.slots[side]=null;hideSlot(side)}})},
  dimSpeaker:function(w){slotDim(w)},
  setWeather:setWeather, /* 天气粒子 + 时间滤镜（AI 模式 setWeather 工具） */
  /* 药水：常一江喝药水变性，男 ↔ 女来回切换，返回新性别 'b'/'g'；反派线药水全部失效，直接拒绝 */
  swapGender:function(){if(V&&V.villain){toast('反派线里药水失效了',1);return V.sex}V.sex=V.sex==='g'?'b':'g';showSlots();updHud();return V.sex},
  refreshTitle:function(){refreshTitle()},
  refreshHud:function(){updHud()},
  toTitle:function(){toTitle()}
};
function fx(n){
  if(n==='shake')sfx('thump');if(n==='flash')sfx('flash');
  if(n==='shake'&&settings.shake==1){stage.classList.remove('shake');void stage.offsetWidth;stage.classList.add('shake');setTimeout(function(){stage.classList.remove('shake')},520)}
  if(n==='flash'&&settings.motion==1){var f=$('fl');f.classList.remove('go');void f.offsetWidth;f.classList.add('go')}
  /* v26 演出：bw/bwoff 黑白回忆；bars/barsoff 上下黑边；fadeblack 淡入黑场再淡出；pulse 画面轻跳一下（受“动态效果”开关控制） */
  if(n==='bw'){stage.classList.add('fxbw');cur.fxbw=1}
  if(n==='bwoff'){stage.classList.remove('fxbw');cur.fxbw=0}
  if(n==='bars'){stage.classList.add('fxbars');cur.fxbars=1}
  if(n==='barsoff'){stage.classList.remove('fxbars');cur.fxbars=0}
  /* 反派线恐怖滤镜（照 bw/bars 的模式）：blood 血红暗角、flicker 闪烁、glitch 故障；持久状态，用完记得调 *off 关掉 */
  if(n==='blood'){stage.classList.add('fxblood');cur.fxblood=1}
  if(n==='bloodoff'){stage.classList.remove('fxblood');cur.fxblood=0}
  if(n==='flicker'){stage.classList.add('fxflicker');cur.fxflicker=1}
  if(n==='flickeroff'){stage.classList.remove('fxflicker');cur.fxflicker=0}
  if(n==='glitch'){stage.classList.add('fxglitch');cur.fxglitch=1}
  if(n==='glitchoff'){stage.classList.remove('fxglitch');cur.fxglitch=0}
  if(n==='fadeblack'&&settings.motion==1){var k=$('fk');if(k){k.classList.remove('go');void k.offsetWidth;k.classList.add('go')}}
  if(n==='pulse'&&settings.motion==1){stage.classList.remove('pulse');void stage.offsetWidth;stage.classList.add('pulse');setTimeout(function(){stage.classList.remove('pulse')},600)}
}
function big(t,ms,cb){$('bigt').textContent=t;var b=$('big');b.classList.remove('on');void b.offsetWidth;b.classList.add('on');setTimeout(function(){b.classList.remove('on');cb&&cb()},ms)}

/* ---------- 好感度 ---------- */
var AFF_MAX=72,CH_MAX=15;
var LV=[[0,'刚认识的同桌','{他}只知道，你是坐在旁边的新同学。'],[10,'熟悉的同桌','{他}会把吸管没碰过的那头分给你了。'],[22,'朋友','遇到麻烦，{他}会第一个想到你。'],[34,'最好的搭档','你们之间，已经不需要太多解释。'],[48,'心动','{他}看你的时候，耳尖会悄悄变红。'],[62,'非你不可','这一年里，你是{他}最重要的人。']];
/* 负好感的关系：好感<0 时好感页面和 HUD 显示这几档（升序，取最后一个 ≤ 当前值的）*/
var LVN=[[-99,'彻底决裂','{他}看到你就绕开走。要不是同班，大概一句话都不想再跟你说。'],[-12,'厌恶','{他}对你只剩下“滚”这一个字。至少脸上是这么写的。'],[-7,'互相无视','{他}把椅子往外挪了一点。你们说话的次数，一只手数得过来。'],[-3,'嫌弃的同桌','{他}看你的眼神里，多了几分不耐烦。']];
var NEG_MIN=16;   // 好感页面红条的满格：-16
function lvOf(a){var r=LV[0];if(a<0){r=LVN[0];LVN.forEach(function(l){if(a>=l[0])r=l});return r}LV.forEach(function(l){if(a>=l[0])r=l});return r}
function updHud(){
  $('hud').classList.toggle('villain-dmg',!!(V&&V.villain)); /* 反派线：左上角好感徽章呈损坏效果 */
  stage.classList.toggle('villain-dark',!!(V&&V.villain)); /* 反派线：整体阴暗版（updHud 跟着 initV/好感同步走，开局/续档/回溯都覆盖；回标题时 toTitle 摘掉） */
  var on=inGame&&settings.hud==1&&!hidden&&V&&V.aff!=null;
  $('hud').classList.toggle('on',!!on);
  if(!on)return;
  /* 左上角只显示被钉的那个人（没手动钉过时默认好感最高的人）：名字 + 好感数值 + 档位。钉谁存在 AI 存档里（AIS.hudPin），
     没进 AI 模式时用本地默认值（null = 好感最高的人）。 */
  var pin=hudPinGet(), a=pin==='cyj'?(V.aff||0):(window.XYL_AI&&XYL_AI.getAff?XYL_AI.getAff(pin):0);
  $('hudName').textContent=pin==='cyj'?'常一江':(NPN[pin]||pin);
  $('hudn').textContent=a;$('hudl').textContent=pin==='cyj'?lvOf(a)[1]:lvOfSub(a)[1];
}
/* 钉人：AI 存档里的 AIS.hudPin 为准（null = 没手动钉过，按好感最高的人显示）；没存档/没进 AI 模式时用本地值（null = 按好感最高的人显示）。 */
var hudPinLocal=null;
function affGone(id){return !!(window.XYL_AI&&window.XYL_AI.goneIds&&window.XYL_AI.goneIds().indexOf(id)>=0)} /* 角色锁：本局已锁定消失的人，好感页/HUD 都不摆出来 */
function topAffId(){var order=['ljy','yxk','lxt','ctr','zny','zmy','zzy','wym','lsr','tqz','wzw','zab','gmx','wyx','wmh','lyh','cyj'],best=null,bestV=-999;order.forEach(function(id){if(affGone(id))return;var v=id==='cyj'?(V.aff||0):(AIAFF[id]||0);if(v>bestV){bestV=v;best=id}});if(best)return best;var _r=AFF_TABS.filter(function(t){return !affGone(t)});return _r[0]||'cyj'}
function hudPinGet(){if(window.XYL_AI&&window.XYL_AI.getHudPin){var p=window.XYL_AI.getHudPin();if(p)return p}if(hudPinLocal)return hudPinLocal;return topAffId()}
function hudPinSet(id){hudPinLocal=id||null;if(window.XYL_AI&&window.XYL_AI.setHudPin)window.XYL_AI.setHudPin(id||null);updHud()}
/* 好感页面十七页签：常一江 + 十六位同学（常爷爷不是攻略对象，没有好感度）。
   副可攻略的好感档位与主角刻度相同（-16~72），描述里 {N} 换成角色名。
   每个页签旁边有个钉按钮：点一下把这个人钉到左上角（📌），再点取消回默认（常一江）。 */
var AFF_TABS=['cyj','ljy','yxk','lxt','ctr','zny','zmy','zzy','wym','lsr','tqz','wzw','zab','gmx','wyx','wmh','lyh','fsx','gyf','gzx'],affTab=null; /* 好感页默认页签：null = 好感最高的人 */
var LV2=[[0,'刚认识','{N}只知道你是班里的新同学。'],[10,'熟悉起来','{N}见到你会主动打招呼了。'],[22,'好朋友','{N}遇到事会第一个想到你。'],[34,'亲近','你们之间已经不需要太多解释。'],[48,'心动','{N}看你的时候，耳尖会悄悄变红。'],[62,'非你不可','这一年里，你是{N}最重要的人。']];
var LVN2=[[-99,'彻底决裂','{N}看到你就绕开走。'],[-12,'厌恶','{N}对你只剩下冷脸。'],[-7,'互相无视','你们说话的次数，一只手数得过来。'],[-3,'嫌弃','{N}看你的眼神里多了几分不耐烦。']];
function lvOfSub(a){var r=LV2[0];if(a<0){r=LVN2[0];LVN2.forEach(function(l){if(a>=l[0])r=l});return r}LV2.forEach(function(l){if(a>=l[0])r=l});return r}
function affSpriteFor(id,a){
  var e=a<0?'ann':a>=48?'shy':a>=22?'hap':'nrm';
  var swp=V.swp&&V.swp[id];
  var _o=CAS_NPC[id]?'cas':'sch'; /* 老师和常爷爷是便服 cas；王艺潇的 sch 就是戴口罩版，好感头像默认戴口罩 */
  var _pfx=swp?(id==='gzx'?'gzxg':id+'x'):id; /* 郭子煦性转版代号是 gzxg，不是 id+x */
  var base='spr_'+_pfx+'_'+_o+'_'+e;
  if(!NBAD[base])return base;
  var fb='spr_'+_pfx+'_'+_o+'_nrm';
  if(!NBAD[fb])return fb;
  if(id==='wyx'){var fb2='spr_'+id+(swp?'x':'')+'_opn_'+e;if(!NBAD[fb2])return fb2;var fb3='spr_'+id+(swp?'x':'')+'_opn_nrm';if(!NBAD[fb3])return fb3}
  return null; /* 立绘全缺（比如还没发图的新角色）：别返回已知的坏文件名，调用方直接藏起立绘位 */
}
/* 好感页签是动态生成的（AFF_TABS 十六个人，每人一个页签 + 一个钉按钮）。 */
function renderAffTabs(){
  var tabs=$('affTabs');if(!tabs)return;
  tabs.innerHTML='';
  var pin=hudPinGet();
  AFF_TABS.forEach(function(tid){
    if(typeof V!=='undefined'&&V&&V.roleplayChar&&tid===V.roleplayChar)return; /* 扮演模式：自己没有好感页签 */
    if(affGone(tid))return; /* 角色锁：消失的人没有好感页签 */
    var w=document.createElement('span');w.className='aff-tab';
    var b=document.createElement('button');b.setAttribute('data-aff',tid);b.textContent=tid==='cyj'?'常一江':(NPN[tid]||tid);
    if(tid===affTab)b.classList.add('on');
    b.onclick=stop(function(){affTab=tid;renderAff()});
    var p=document.createElement('button');p.className='pin';p.setAttribute('data-pin',tid);
    p.title=tid===pin?'取消钉在左上角（回到好感最高的人）':'钉到左上角';
    p.textContent=tid===pin?'📌':'📍';
    p.onclick=stop(function(){hudPinSet(tid===pin?null:tid);renderAff()});
    w.appendChild(b);w.appendChild(p);tabs.appendChild(w);
  });
}
function renderAff(){
  if(!affTab)affTab=topAffId(); /* 好感页默认页签：好感最高的人 */
  if(typeof V!=='undefined'&&V&&V.roleplayChar&&affTab===V.roleplayChar)affTab=AFF_TABS.filter(function(t){return t!==V.roleplayChar})[0]; /* 扮演模式：默认页签不能是自己 */
  if(affGone(affTab))affTab=AFF_TABS.filter(function(t){return !affGone(t)&&!(V&&V.roleplayChar&&t===V.roleplayChar)})[0]||'cyj'; /* 角色锁：默认页签不能是消失的人 */
  var id=affTab, isMain=id==='cyj';
  var name=isMain?'常一江':NPN[id];
  var a=isMain?(V.aff||0):(window.XYL_AI&&XYL_AI.getAff?XYL_AI.getAff(id):0);
  var cap=(window.XYL_AI&&window.XYL_AI.getAffCap)?window.XYL_AI.getAffCap(id):AFF_MAX; /* 各人好感上限（默认 72，setAffectionCap 可改） */
  var rel=(window.XYL_AI&&window.XYL_AI.getRel)?window.XYL_AI.getRel(id):'同学'; /* 关系阶段（setRelationship 升档） */
  var l=isMain?lvOf(a):lvOfSub(a);
  renderAffTabs();
  var sub=$('affSub');if(sub)sub.textContent=name+'的好感度';
  var rl=$('affRel');if(rl)rl.textContent='关系：'+rel+'　·　上限 '+cap;
  $('affn').textContent=a;$('affm').textContent='/ '+cap;
  var bar=$('affbar'),ng=a<0;bar.classList.toggle('neg',ng);$('affp').classList.toggle('neg',ng);
  var LVs=isMain?LV:LV2, LVNs=isMain?LVN:LVN2;
  if(ng){bar.innerHTML='<i style="width:'+Math.min(100,-a/NEG_MIN*100)+'%"></i>'}
  else{bar.innerHTML='<i style="width:'+Math.max(0,Math.min(100,a/cap*100))+'%"></i>';
  LVs.slice(1).forEach(function(x){var s=document.createElement('s');s.style.left=(x[0]/cap*100)+'%';s.title=x[1];bar.appendChild(s)})}
  $('affl').textContent=l[1];
  $('affd').textContent=isMain?tok(l[2]):l[2].replace(/\{N\}/g,name);
  var nx=LVNs.concat(LVs).filter(function(x){return x[0]>a})[0];
  if(nx)$('affd').textContent+=(ng?'（再 +'+(nx[0]-a)+' 回升到「'+nx[1]+'」）':'（再 +'+(nx[0]-a)+' 达到「'+nx[1]+'」）');
  var ab=$('affB');if(ab)ab.style.display='none';
  var it=$('affItems');
  if(it){it.innerHTML='';var items=(window.XYL_AI&&window.XYL_AI.getItems)?window.XYL_AI.getItems():[];
    if(!items.length){var d=document.createElement('span');d.className='chip';d.textContent='暂无道具';it.appendChild(d)}
    else items.forEach(function(x){var c=document.createElement('span');c.className='chip ok';c.textContent=x.name;if(x.desc)c.title=x.desc;it.appendChild(c)})}
  var e2=a<0?'ann':a>=48?'shy':a>=22?'hap':'nrm';
  var _ai=$('affi'),_sp=isMain?sprName(V.sex||'b',(cyjSlot()&&cyjSlot().o)||'sch',e2,true):affSpriteFor(id,a);
  if(_ai){
    if(_sp){_ai.style.display='';_ai.onerror=function(){_ai.style.display='none'};_ai.src=img(_sp)}
    else{_ai.style.display='none';_ai.removeAttribute('src')} /* 立绘全缺时藏起立绘位（别挂坏图）；切回有图的角色时再显示 */
  }
}
function openAff(id){
  if(!inGame)return;
  if(id&&AFF_TABS.indexOf(id)>=0)affTab=id;
  renderAff();
  openScr('affp');
}

/* ---------- 成就 ---------- */
function openAch(){openScr('achp');if(window.XYL_AI&&window.XYL_AI.renderAch)window.XYL_AI.renderAch();}

/* ---------- 文字 ---------- */
function autoDelay(len){return 500+len*(120-settings.aut)}
function stopSkip(){}
function adv(){}

/* ---------- 引擎 ---------- */
/* ---------- 面板 ---------- */
var PANELS=['set','setup','affp','achp','rw','aiPlotLog','aiGal','aiSprGal','aiSetup','aiItems','aiPotion','aiPhone'];
function anyOpen(){return PANELS.some(function(i){return $(i).classList.contains('on')})||$('qm').classList.contains('on')||$('cfm').classList.contains('on')}
var scrBack={};
function openScr(id){
  clearTimeout(autoT);$('qm').classList.remove('on');var was=$(id).classList.contains('on');$(id).classList.add('on');var p=$(id).querySelector('.panel');if(p&&id!=='log')p.scrollTop=0;
  if(!was){var ae=document.activeElement;scrBack[id]=ae&&ae!==document.body?ae:null;if(p&&id!=='setup'){p.setAttribute('tabindex','-1');try{p.focus({preventScroll:true})}catch(e){}}}
}
function backFocus(id){var b=scrBack[id];scrBack[id]=null;if(b&&document.body.contains(b)&&b.offsetParent!==null){try{b.focus({preventScroll:true})}catch(e){}}}
PANELS.forEach(function(id){var el=$(id);if(!el)return;el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');var h=el.querySelector('h2');if(h){if(!h.id)h.id='h_'+id;el.setAttribute('aria-labelledby',h.id)}});
function closeScr(id){var wasOn=$(id).classList.contains('on');$(id).classList.remove('on');if(wasOn)backFocus(id);if(id==='set')stopPreview();if(id==='aiSetup'&&wasOn&&window.XYL_AI&&window.XYL_AI.onCloseSetup)window.XYL_AI.onCloseSetup();if(id==='set'&&wasOn&&window.XYL_AI&&window.XYL_AI.onCloseSettings)window.XYL_AI.onCloseSettings()}
function hideScr(){PANELS.forEach(function(i){var el=$(i);if(el)el.classList.remove('on')});$('qm').classList.remove('on');stopPreview()}
document.querySelectorAll('[data-close]').forEach(function(b){b.onclick=function(e){e.stopPropagation();closeScr(b.dataset.close);if(b.dataset.close==='achp'||b.dataset.close==='set')refreshTitle()}});
$('eB').onclick=function(){confirmBox('回到标题画面？（AI 存档会自动保存）',toTitle)}; /* 结局画面回到标题也要确认 */

/* ---------- 确认框 ---------- */
var cfmCb=null,cfmNo=null,cfmZc=null;
/* o：可选，{y,n,z 按钮文字；ncb 点“取消”时的回调；zcb 第三个按钮的回调} */
function confirmBox(t,cb,o){o=o||{};$('cfmt').textContent=t;cfmCb=cb;cfmNo=o.ncb||null;cfmZc=o.zcb||null;
  $('cfmY').textContent=o.y||'确定';$('cfmY').classList.toggle('warn',!o.y);$('cfmN').textContent=o.n||'取消';
  var z=$('cfmZ');z.style.display=o.z?'':'none';z.textContent=o.z||'';$('cfm').classList.add('on')}
$('cfmY').onclick=function(e){e.stopPropagation();$('cfm').classList.remove('on');var c=cfmCb;cfmCb=cfmNo=cfmZc=null;c&&c()};
$('cfmN').onclick=function(e){e.stopPropagation();$('cfm').classList.remove('on');var n=cfmNo;cfmCb=cfmNo=cfmZc=null;n&&n()};
$('cfmZ').onclick=function(e){e.stopPropagation();$('cfm').classList.remove('on');var z=cfmZc;cfmCb=cfmNo=cfmZc=null;z&&z()};

/* ---------- 标题 ---------- */
function refreshTitleSprite(){[['tsp','spr_znyx_sch_shy'],['tsp2','spr_cyjg_sch_shy']].forEach(function(p){var s=img(p[1]),t=$(p[0]);if(t&&t.getAttribute('src')!==s)t.src=s})}
(function(){
  setBg('07_school_gate_sakura',true);
  $('tbg').style.backgroundImage='url("'+img('07_school_gate_sakura')+'")';
  refreshTitleSprite();
  var t=$('title');
  for(var i=0;i<16;i++){var p=document.createElement('i');p.className='petal';p.style.left=(Math.random()*110)+'%';p.style.animationDuration=(7+Math.random()*7)+'s';p.style.animationDelay=(-Math.random()*12)+'s';t.insertBefore(p,t.querySelector('.ttl'))}
  playBgm('Healing2');   // 标题曲：首次加载会被浏览器拦截，点击后由 pointerdown 补播
})();
function refreshTitle(){
  var n=0,t=8;
  if(window.XYL_AI&&window.XYL_AI.achCount){n=window.XYL_AI.achCount();t=window.XYL_AI.achTotal||8}
  $('tft').textContent='AI 成就 '+n+' / '+t;
  $('bCont').disabled=!(window.XYL_AI&&window.XYL_AI.hasSave&&window.XYL_AI.hasSave());
}
function toTitle(){
  if(window.XYL_AI_MODE){window.XYL_AI_MODE=false;window.XYL_AI_START=false;['aiSetup','aiGal','aiFree','aiBadge'].forEach(function(i){var el=$(i);if(el)el.classList.remove('on')});var pb=$('potionBtn');if(pb)pb.style.display='none'}
  stage.classList.remove('fxbw','fxbars','fxblood','fxflicker','fxglitch','villain-dark');inGame=false;clearInterval(tmr);
  $('mAuto').classList.remove('act');$('mSkip').classList.remove('act');
  hidden=false;$('box').style.visibility='';$('menu').style.visibility='';
  ['aiFree','aiBadge','potionBtn','hideBtn','dateHud'].forEach(function(id){var e=$(id);if(e)e.style.visibility=''});
  if(window.XYL_AI&&typeof window.XYL_AI._syncHidden==='function')window.XYL_AI._syncHidden(false);
  hideScr();$('box').classList.remove('on');$('menu').classList.remove('on');$('chs').classList.remove('on');cur.slots={l:null,r:null};hideSlot('l');hideSlot('r');$('hud').classList.remove('on');$('endc').classList.remove('on');
  setWeather('clear','noon'); /* 回标题：天气粒子与时间滤镜清掉，别留在标题画面上（续档时 aiApplyStateToEngine 会按存档重新盖上） */
  
  setBg('07_school_gate_sakura');$('title').classList.add('on');refreshTitle();
  if(aud){fadeOut(aud);aud=null;audN=''}
  playBgm('Healing2');
}
refreshTitle();
var pg='m';
function setHint(){
  $('cp').innerHTML='你是刚转学到高二(4)班的新同学，故事从你开始。<br>开局由你自己选；之后会遇到谁、走向哪里，都看你的选择。<br><small>男生、女生的剧情有不同的台词和专属小场景。</small>';
}
function toSetup(){openScr('setup');var lp=jget('xyl_last',null);if(lp&&!$('pn').value){$('pn').value=lp.pn||'';(lp.pg==='f'?$('gf'):$('gm')).onclick()}setHint();if(!IS_TOUCH)$('pn').focus();playBgm('Upbeat1')}
/* 内容提示：首次开始游戏前出现一次（设备本地记录 xyl_cn，不随存档导出） */
$('bNew').onclick=function(){
  var go=function(){
    if(lget('xyl_cn')){toSetup();return}
    confirmBox('开始前的小提示：本作包含性别转换、男扮女装等轻喜剧题材，也有少量让人难过的分支和结局。不合口味随时可以退出。',function(){lset('xyl_cn','1');toSetup()},{y:'我知道了，开始',n:'返回'});
  };
  /* AI 模式：开始游戏先选存档位（新建/继续/覆盖），选完再走上面的取名流程 */
  if(window.XYL_AI&&window.XYL_AI.pickSlotStart){window.XYL_AI.pickSlotStart(go);return}
  go();
};
$('sBack').onclick=function(){closeScr('setup')};
$('gm').onclick=function(){pg='m';$('gm').classList.add('on');$('gf').classList.remove('on');setHint()};
$('gf').onclick=function(){pg='f';$('gf').classList.add('on');$('gm').classList.remove('on');setHint()};
$('pn').addEventListener('keydown',function(e){if(e.key==='Enter'){this.blur()}});
/* 隐藏反派线触发判断：起名 lgj / li gen jian（任意大小写空格写法）/ 拼音正好是 li-gen-jian 的 3 个汉字 / 直接叫 🗡️，任一满足即反派线。
   拼音查表只覆盖常见字：li（李理礼里丽莉力立黎励俐利历厉栗璃鲤篱郦吏荔俪砺痢笠隶澧鲡）、gen（根跟亘艮）、jian（坚建剑健见践鉴渐间简检减剪拣荐贱舰箭件键溅谏缄）。 */
function isVillainName(n){
  var s=String(n||'').replace(/\s+/g,'');
  if(!s)return false;
  if(s.indexOf('🗡️')>=0||s.indexOf('🗡')>=0)return true;
  var low=s.toLowerCase();
  if(low==='lgj'||low==='ligenjian')return true;
  if(s.length===3){
    var LI='李理礼里丽莉力立黎励俐利历厉栗璃鲤篱郦吏荔俪砺痢笠隶澧鲡';
    var GEN='根跟亘艮';
    var JIAN='坚建剑健见践鉴渐间简检减剪拣荐贱舰箭件键溅谏缄';
    if(LI.indexOf(s[0])>=0&&GEN.indexOf(s[1])>=0&&JIAN.indexOf(s[2])>=0)return true;
  }
  return false;
}
$('sGo').onclick=function(){
  var n=$('pn').value.trim();
  if(!n){toast('请先设置你的名字',1);$('pn').style.outline='2px solid #ff9fbd';$('pn').focus();return}
  /* 反派线触发（在角色重名检查之前）：触发后强制男性，V.villain=true */
  var _villain=isVillainName(n);
  if(_villain){pg='m';$('gm').classList.add('on');$('gf').classList.remove('on')}
  /* 主角起名不得与角色重名（全名或小名，精确匹配）：冲突时由该角色用自己的口吻拒绝 */
  var hit=null;for(var k in CHARACTERS){if(k==='player')continue;var c=CHARACTERS[k];if(n===c.name||n===c.short){hit=c;break}}
  if(hit){toast(hit.name+'：'+(hit.refuse||'这个名字已经有人用了，换一个吧。'),1);$('pn').style.outline='2px solid #ff9fbd';$('pn').focus();return}
  $('pn').style.outline='';$('pn').blur();
  V={pn:n,pg:pg,sex:'b',villain:_villain};lset('xyl_last',JSON.stringify({pn:n,pg:pg}));
  hideScr();$('title').classList.remove('on');
  cur={bg:'',bgm:0,slots:{l:null,r:null}};stage.classList.remove('fxbw','fxbars','fxblood','fxflicker','fxglitch');inGame=true;logs=[];hidden=false;
  hideSlot('l');hideSlot('r');$('chs').classList.remove('on');
  if(window.XYL_AI_START){window.XYL_AI_START=false;if(window.XYL_AI&&window.XYL_AI.begin){window.XYL_AI.begin();return}}
  if(window.XYL_AI&&window.XYL_AI.begin)window.XYL_AI.begin();
};
$('bCont').onclick=function(){if(window.XYL_AI&&window.XYL_AI.continueFromTitle)window.XYL_AI.continueFromTitle()};
$('bSet').onclick=function(){openSet()};
$('bAch').onclick=openAch;
/* ---------- 游戏内菜单 ---------- */
function stop(f){return function(e){e.stopPropagation();f.call(this,e)}}
/* 隐藏 UI（新版）：只藏菜单/输入行/徽章/药水/好感 HUD/隐藏按钮自己，
   对话框 #box 不藏——台词和立绘都留在画面上；选项层 #chs 也不藏，选项还能点。
   恢复靠点舞台任意处或按空格/回车/→/H，那一下只恢复、不翻页（见舞台点击与 keydown）。
   AI 模式的 aiHidden 标记由 XYL_AI._syncHidden 同步：H 键走引擎、mHide 走 ai-ui，
   两边都经过这里，不会各藏各的。 */
function setHidden(h){
  var was=hidden;hidden=h;
  $('menu').style.visibility=h?'hidden':'';
  ['aiFree','aiBadge','potionBtn','hideBtn','dateHud','chs','qm'].forEach(function(id){var e=$(id);if(e)e.style.visibility=h?'hidden':''});
  updHud(); /* 好感 HUD：hidden 时 updHud 本来就不显示 */
  if(h&&!was){toast('已隐藏，点击画面任意处恢复');var ae=document.activeElement;if(ae&&(ae.id==='mHide'||ae.id==='hideBtn'))ae.blur()}
  if(window.XYL_AI&&typeof window.XYL_AI._syncHidden==='function')window.XYL_AI._syncHidden(h);
}
$('mTitle').onclick=stop(function(){confirmBox('回到标题画面？（AI 存档会自动保存）',toTitle)});
$('mLog').onclick=stop(function(){
  if(window.XYL_AI&&window.XYL_AI.openPlotLog)window.XYL_AI.openPlotLog();
});
$('mRw').onclick=stop(function(){if(inGame&&typeof openRw==='function')openRw()});
$('mSet').onclick=stop(function(){openSet()});
$('mAch').onclick=stop(openAch);
$('mAff').onclick=stop(openAff);
/* 好感页签由 renderAffTabs() 动态生成，这里不用再绑静态按钮。点左上角进好感页时直接打开被钉那个人那一页。 */
$('hud').onclick=stop(function(){openAff(hudPinGet())});
$('hud').onkeydown=function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();openAff(hudPinGet())}};
$('mAuto').onclick=stop(function(){this.classList.toggle('act');if(window.XYL_AI&&window.XYL_AI.toggleAuto)window.XYL_AI.toggleAuto(this.classList.contains('act'))});
$('mSkip').onclick=stop(function(){this.classList.toggle('act');if(window.XYL_AI&&window.XYL_AI.toggleSkip)window.XYL_AI.toggleSkip(this.classList.contains('act'))});
$('mHide').onclick=stop(function(){setHidden(true)});
$('hideBtn').onclick=stop(function(){setHidden(true)}); /* 舞台常驻隐藏按钮：和菜单里的 mHide 同一套行为 */
$('mMore').onclick=stop(function(){$('qm').classList.add('on');clearTimeout(autoT)});
document.querySelectorAll('#qm [data-q]').forEach(function(b){b.onclick=function(e){e.stopPropagation();$('qm').classList.remove('on');if(b.dataset.q)$(b.dataset.q).click()}});
$('qm').onclick=function(e){if(e.target===this){e.stopPropagation();this.classList.remove('on')}};

/* ---------- 设置面板 ---------- */
function syncSet(){
  ['vol','bgv','sev','spd','aut','opa'].forEach(function(k){$(k).value=settings[k]});
  $('volv').textContent=settings.vol;$('bgvv').textContent=settings.bgv;$('sevv').textContent=settings.sev;
  $('spdv').textContent=settings.spd>=100?'瞬间':settings.spd;
  $('autv').textContent='约'+(autoDelay(20)/1000).toFixed(1)+'秒/句';
  $('opav').textContent=settings.opa+'%';
  document.querySelectorAll('#set .seg[data-k]').forEach(function(s){
    var k=s.dataset.k;s.querySelectorAll('button').forEach(function(b){var on=String(settings[k])===b.dataset.v;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false')});
  });
  var fsOk=!!(document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen);
  $('fsRow').style.display=fsOk?'':'none';
  $('fsB').textContent=(document.fullscreenElement||document.webkitFullscreenElement)?'退出全屏':'进入全屏';
}
function applyAll(){saveSet();applyVol();applyLook();fit();syncSet();updHud()}
['vol','bgv','sev','spd','aut','opa'].forEach(function(k){
  $(k).oninput=function(){settings[k]=+this.value;applyAll();if(k==='spd'||k==='aut')startPreview()};
  $(k).addEventListener('click',function(e){e.stopPropagation()});
});
document.querySelectorAll('#set .seg[data-k]').forEach(function(s){
  s.querySelectorAll('button').forEach(function(b){b.onclick=function(e){
    e.stopPropagation();var k=s.dataset.k,v=b.dataset.v;
    settings[k]=typeof DEF[k]==='number'?+v:v;applyAll();
  }});
});
document.querySelectorAll('#set .tab').forEach(function(t){t.onclick=function(e){
  e.stopPropagation();
  document.querySelectorAll('#set .tab').forEach(function(x){x.classList.toggle('on',x===t)});
  document.querySelectorAll('#set .pane').forEach(function(p){p.classList.toggle('on',p.id===t.dataset.t)});
  if(t.dataset.t==='pT')startPreview();else stopPreview();
}});
var pvT=null,PV='九月的风里，还夹着一点没来得及收走的夏天。樱花道尽头，是新学期的第一天。';
function startPreview(){
  stopPreview();var el=$('pvw'),i=0;el.textContent='';
  var sp=settings.spd>=100?0:Math.max(8,70-settings.spd*.62);
  (function step(){
    if(sp===0||i>=PV.length){el.textContent=PV;pvT=setTimeout(startPreview,autoDelay(PV.length));return}
    i++;el.textContent=PV.slice(0,i);pvT=setTimeout(step,sp);
  })();
}
function stopPreview(){clearTimeout(pvT);pvT=null}
function openSet(){offRefresh();syncSet();openScr('set');if($('pT').classList.contains('on'))startPreview()}
$('pvw').style.backgroundImage='linear-gradient(180deg,rgba(43,35,84,calc(.84*var(--boxa))),rgba(28,22,56,calc(.92*var(--boxa)))),url("'+img('01_classroom_day')+'")';
$('fsB').onclick=stop(function(){
  var d=document,el=d.documentElement;
  if(d.fullscreenElement||d.webkitFullscreenElement){(d.exitFullscreen||d.webkitExitFullscreen).call(d)}
  else{var p=(el.requestFullscreen||el.webkitRequestFullscreen).call(el);
    var lock=function(){try{screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape').catch(function(){})}catch(e){}};
    if(p&&p.then)p.then(lock).catch(function(){});else lock();}
});
document.addEventListener('fullscreenchange',function(){syncSet();setTimeout(fit,100)});
document.addEventListener('webkitfullscreenchange',function(){syncSet();setTimeout(fit,100)});
var PRESETS={def:null,read:{font:'l',spd:35,aut:80,opa:100,motion:0,shake:0,rdc:1},quiet:{mute:1,motion:0,shake:0,bgPause:1},fast:{spd:100,aut:20,skipAll:0,keepMode:0,afft:1}};
document.querySelectorAll('#presets [data-p]').forEach(function(b){b.onclick=stop(function(){
  var p=PRESETS[b.dataset.p];settings=Object.assign({},DEF,p||{});
  saveSet();applyAll();syncSet();toast('已应用“'+b.textContent+'”')})});
$('rsSet').onclick=stop(function(){confirmBox('把所有设置恢复为默认值？',function(){settings=Object.assign({},DEF);applyAll();toast('设置已恢复默认')})});
/* ---------- 数据页：清缓存 / 清数据 ---------- */
var AI_DATA_KEYS=['xyl_ai_save','xyl_ai_ach','xyl_ai_cg','xyl_ai_plot_log'];
function wipeKeys(keys){keys.forEach(function(k){ldel(k)})}
function allKeys(){var r=[];try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&k.indexOf('xyl_')===0)r.push(k)}}catch(e){}for(var m in MEM)if(r.indexOf(m)<0)r.push(m);return r}
function wipeCaches(){
  /* 严格时序：先等 Service Worker 全部注销完（防它在删缓存期间又把素材写回缓存），再删光所有 Cache Storage，两步都完成才返回。 */
  var unreg=Promise.resolve();
  if(navigator.serviceWorker&&navigator.serviceWorker.getRegistrations)unreg=navigator.serviceWorker.getRegistrations().then(function(rs){return Promise.all(rs.map(function(r){return r.unregister().catch(function(){return false})}))}).catch(function(){});
  return unreg.then(function(){
    if(!window.caches||!caches.keys)return;
    return caches.keys().then(function(ks){return Promise.all(ks.map(function(k){return caches.delete(k).catch(function(){return false})}))}).catch(function(){});
  });
}
/* 清缓存专用出口：全部删干净之后才硬刷新，不让刷新抢跑、读到没删净的旧缓存 */
function wipeAndHardRefresh(){return wipeCaches().then(function(){hardRefresh()})}
function reloadSoon(){setTimeout(function(){location.reload()},700)}
/* 硬刷新：地址后加时间戳，绕开浏览器 HTTP 缓存重新拉 index.html（location.reload(true) 已废弃，普通刷新可能还读旧缓存） */
function hardRefresh(){location.href=location.pathname+'?v='+Date.now()}
$('cacheClearBtn').onclick=stop(function(){confirmBox('清除离线资源和模型列表缓存？这是游戏自己的离线缓存，浏览器自身的缓存网页清不掉；清除后会硬刷新，重新拉最新版。存档、设置不受影响，之后需要时会重新下载素材。',function(){
  ldel('xyl_ai_model_list_cache');offList=null;
  wipeAndHardRefresh();
})});
$('aiClearBtn').onclick=stop(function(){confirmBox('清除全部 AI 存档、成就、CG 和剧情记录？清除后无法恢复，建议先导出存档。',function(){
  wipeKeys(AI_DATA_KEYS);toast('游戏数据已清除');reloadSoon();
})});
$('aiExBtn').onclick=stop(function(){
  if(window.XYL_AI&&window.XYL_AI.exportSave)window.XYL_AI.exportSave();else toast('没有可导出的存档',1);
});
$('allClearBtn').onclick=stop(function(){confirmBox('清空这台设备上的全部数据：存档、成就、设置、模型库和 Key、离线缓存都会删除，无法恢复。清空后会硬刷新，重新拉最新版。确定吗？',function(){
  wipeKeys(allKeys());wipeAndHardRefresh();
})});
/* ---------- 输入 ---------- */
stage.addEventListener('click',function(){
  if(window.XYL_AI_MODE)return;   // AI 模式下点舞台由 ai-ui.js 处理
  if(anyOpen())return;
  if(hidden){setHidden(false);return}
});
stage.addEventListener('wheel',function(e){
  if(!inGame||anyOpen()||$('title').classList.contains('on'))return;
  if(e.deltaY<-20&&logs.length)$('mLog').click();
},{passive:true});
document.addEventListener('keydown',function(e){
  if(e.key.length===1||e.key.indexOf('Arrow')===0||e.key==='Enter'||e.key==='Tab')document.body.classList.add('kbd');
  if(e.target&&e.target.tagName==='INPUT'&&e.target.type!=='range')return;
  if(e.key==='Escape'){
    if($('cfm').classList.contains('on')){$('cfmN').click();return}
    if($('qm').classList.contains('on')){$('qm').classList.remove('on');return}
    for(var i=PANELS.length-1;i>=0;i--)if($(PANELS[i]).classList.contains('on')&&PANELS[i]!=='setup'){closeScr(PANELS[i]);refreshTitle();return}
    if(inGame&&!$('title').classList.contains('on'))openSet();
    return;
  }
  if(anyOpen())return;
  if($('chs').classList.contains('on')){
    var cs=[].slice.call($('chs').querySelectorAll('.ch')),m=/^[1-9]$/.test(e.key)?+e.key-1:-1;
    if(m>=0&&cs[m]){e.preventDefault();if(hidden)setHidden(false);cs[m].click();return}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(hidden)setHidden(false);var ci2=cs.indexOf(document.activeElement);ci2=e.key==='ArrowDown'?(ci2+1)%cs.length:(ci2<=0?cs.length-1:ci2-1);cs[ci2].focus();return}
  }
  if(e.key===' '||e.key==='Enter'||e.key==='ArrowRight'){
    if(hidden){e.preventDefault();setHidden(false);return} /* 藏着时按空格/回车/→：只恢复，不翻页 */
    if(document.activeElement&&(document.activeElement.classList.contains('ch')||document.activeElement.tagName==='BUTTON'))return;
    e.preventDefault();
    if(window.XYL_AI_MODE&&window.XYL_AI&&window.XYL_AI.advance)window.XYL_AI.advance();}
  if((e.key==='h'||e.key==='H')&&inGame)setHidden(!hidden);
  if((e.key==='a'||e.key==='A')&&inGame)$('mAuto').click();
  if((e.key==='l'||e.key==='L')&&inGame)$('mLog').click();
  if((e.key==='r'||e.key==='R')&&inGame&&window.XYL_AI_MODE&&typeof openRw==='function')openRw();
});
document.addEventListener('pointerdown',function(){document.body.classList.remove('kbd')},true);

applyLook();fit();
/* ---------- 离线游玩（PWA）----------
   离线资源缓存和 SW 的 ASSETS 缓存是同一个：名字按 precache.json 的 version 走（xyl-assets-<version>），
   版本一变旧缓存就作废，同名文件换了新版也不会再读到旧图。没拿到 version 之前先用旧名兜底。 */
var OFFC='xyl-assets-v1',offList=null,offBusy=false,OFF_VERSION='';
function offCleanStale(){
  if(!window.caches||!caches.keys)return;
  caches.keys().then(function(ks){ks.forEach(function(k){if(k.indexOf('xyl-assets-')===0&&k!==OFFC)caches.delete(k)})}).catch(function(){});
}
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol))window.addEventListener('load',function(){navigator.serviceWorker.register('sw.js').catch(function(){})});
function offInfo(){
  if(offList)return Promise.resolve(offList);
  return fetch('precache.json').then(function(r){return r.json()}).then(function(j){offList=j;
    if(j.version&&j.version!==OFF_VERSION){OFF_VERSION=j.version;OFFC='xyl-assets-'+j.version;offCleanStale()}
    return j});
}
function offRefresh(){
  var st=$('offSt'),bt=$('offBtn');
  if(!window.caches||!/^https?:$/.test(location.protocol)){st.textContent='当前环境不支持';bt.disabled=true;return}
  offInfo().then(function(j){
    return caches.open(OFFC).then(function(c){return c.keys().then(function(ks){return [j,ks]})});
  }).then(function(r){
    var have={};r[1].forEach(function(q){have[new URL(q.url).pathname.replace(/^\//,'')]=1});
    var n=0;r[0].assets.forEach(function(a){if(have[a.u])n++});
    var T=r[0].assets.length;st.textContent=n>=T?'已全部可离线（'+T+' 个）':'已缓存 '+n+' / '+T;bt.textContent=n>=T?'已完成':'下载全部资源（约 '+(r[0].bytes/1048576).toFixed(0)+'MB）';bt.disabled=n>=T||offBusy;
  }).catch(function(){st.textContent='无法读取资源清单';bt.disabled=true});
}
$('offBtn').onclick=stop(function(){
  if(offBusy)return;
  confirmBox('下载全部素材以便断网游玩？约 '+((offList&&offList.bytes||21e6)/1048576).toFixed(0)+'MB，建议在 Wi-Fi 下进行。',function(){
    offBusy=true;$('offBtn').disabled=true;var fails=0,done=0;
    offInfo().then(function(j){return caches.open(OFFC).then(function(c){
      var q=j.assets.slice(),T=q.length;
      function one(){
        var a=q.shift();if(!a)return Promise.resolve();
        return c.match(a.u).then(function(h){if(h)return;return fetch(a.u).then(function(res){if(!res.ok)throw 0;return c.put(a.u,res)})}).catch(function(){fails++}).then(function(){done++;$('offSt').textContent='下载中 '+done+' / '+T;return one()});
      }
      return Promise.all([one(),one(),one(),one()]).then(function(){offBusy=false;offRefresh();toast(fails?'有 '+fails+' 个文件没下载成功，可再点一次重试':'离线资源已准备好',fails?1:0)});
    })}).catch(function(){offBusy=false;offRefresh();toast('下载失败，请检查网络',1)});
  });
});
/* ---------- v26：滑动手势 / 手柄 ---------- */
(function(){
  var tx=0,ty=0,tt=0,on=false;
  stage.addEventListener('touchstart',function(e){if(e.touches.length!==1){on=false;return}tx=e.touches[0].clientX;ty=e.touches[0].clientY;tt=Date.now();on=true},{passive:true});
  stage.addEventListener('touchend',function(e){
    if(!on)return;on=false;var t=e.changedTouches[0],dx=t.clientX-tx,dy=t.clientY-ty;
    if(Date.now()-tt>600||Math.abs(dx)<90||Math.abs(dx)<Math.abs(dy)*2)return;      // 只认明显的横向快速滑动
    if(!inGame||$('title').classList.contains('on'))return;
    if(document.querySelector('.scr.on:not(#title)')||$('mg').classList.contains('on')||$('ph').classList.contains('on'))return;
    if(dx>0&&typeof openRw==='function')openRw();                                          // 向右滑：回溯
    else if(settings.hud!==undefined)$('mLog')&&$('mLog').click();                     // 向左滑：日志
  },{passive:true});
  /* 手柄：A 继续/确认、B 日志、X 自动、Y 回溯、十字键上下选选项 */
  var prev={},poll=false;
  function press(i,pad){return pad.buttons[i]&&pad.buttons[i].pressed}
  function tick(){
    var pads=navigator.getGamepads?navigator.getGamepads():[],pad=null;
    for(var i=0;i<pads.length;i++)if(pads[i]){pad=pads[i];break}
    if(pad){
      var now={a:press(0,pad),b:press(1,pad),x:press(2,pad),y:press(3,pad),u:press(12,pad)||pad.axes[1]<-.6,d:press(13,pad)||pad.axes[1]>.6};
      function edge(k){return now[k]&&!prev[k]}
      var ch=document.querySelectorAll('#chs .ch:not(.rw)');
      if(edge('u')||edge('d')){if(ch.length){var f=document.activeElement,ix=Array.prototype.indexOf.call(ch,f);ix=edge('d')?Math.min(ch.length-1,ix+1):Math.max(0,ix<0?0:ix-1);ch[ix].focus()}}
      if(edge('a')){var f2=document.activeElement;if(f2&&f2.closest&&f2.closest('#chs')||f2&&f2.tagName==='BUTTON')f2.click();else stage.click()}
      if(edge('b')&&$('mLog'))$('mLog').click();
      if(edge('x')&&$('mAuto'))$('mAuto').click();
      if(edge('y')&&inGame&&typeof openRw==='function')openRw();
      prev=now;
    }
    requestAnimationFrame(tick);
  }
  window.addEventListener('gamepadconnected',function(){if(!poll){poll=true;requestAnimationFrame(tick);toast('🎮 已连接手柄')}});
})();
window.__dbg={V:function(){return V},cur:function(){return cur},settings:function(){return settings},openAff:function(id){return openAff(id)},renderAff:function(){return renderAff()}};
})();

