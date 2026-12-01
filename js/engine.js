(function(){
var $=function(i){return document.getElementById(i)};
var stage=$('stage');
var TRK=['Upbeat1','Upbeat2','Upbeat3','Upbeat4','Healing1','Healing2','Mysterious1','Cozy1','Happy1','Melancholy1','Melancholy2','Funny1','Playful1'];
var TRK_ZH={Upbeat1:'明快日常一',Upbeat2:'明快日常二',Upbeat3:'活力',Upbeat4:'热闹',Healing1:'静谧治愈',Healing2:'温柔治愈',Mysterious1:'神秘',Cozy1:'温暖',Happy1:'甜蜜',Melancholy1:'雨与惆怅',Melancholy2:'遗憾',Funny1:'搞笑',Playful1:'俏皮'};
/* 老存档里存的是 1-10 的曲号，读档时按当时的曲意映射到新曲目 */
var OLD_MAP={1:'Upbeat1',2:'Healing1',3:'Healing2',4:'Melancholy1',5:'Happy1',6:'Mysterious1',7:'Cozy1',8:'Melancholy2',9:'Happy1',10:'Melancholy2'};
/* 结局卡上播放的曲子 */
var END_BGM={e1:'Happy1',e2:'Cozy1',e3:'Melancholy2',e4:'Happy1',e5:'Happy1',e6:'Melancholy2',e7:'Funny1',e8:'Funny1',e9:'Happy1',e10:'Happy1',e11:'Melancholy1',e12:'Happy1',e13:'Melancholy1',e14:'Happy1',e15:'Melancholy2',e16:'Happy1',e17:'Healing2',e18:'Melancholy1',e19:'Happy1',e20:'Funny1'};
var SAVE_VER=21;
function img(n){if(ASSETS&&ASSETS[n])return ASSETS[n];if(n==='tsall')return 'assets/bg/tsall.png';var d=n.indexOf('spr_')===0?'sprites':n.indexOf('cg_')===0?'cg':'bg';return 'assets/'+d+'/'+n+'.webp'}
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
var DEF={vol:60,mute:0,bgPause:1,spd:60,aut:60,font:'m',opa:100,ui:'auto',rot:1,shake:1,motion:1,skipAll:0,keepMode:0,hud:1,afft:1,rdc:1,sfx:1,hint:0,bk:1,tip:1,bgv:100,sev:100};
var settings={};
function loadSet(){settings=Object.assign({},DEF);var st=jget('xyl_set',{});
  try{if(!lget('xyl_set')&&window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches){settings.motion=0;settings.shake=0}}catch(e){}
 for(var k in st)if(k in DEF)settings[k]=st[k]}
loadSet();
function saveSet(){lset('xyl_set',JSON.stringify(settings))}

/* ---------- 状态 ---------- */
var V={},cur={i:0,bg:'',bgm:0,cy:{on:false,o:'sch',e:'nrm'},np:{on:false,id:'',e:'nrm',side:'l'},lbl:''};
var typing=false,tmr=null,full='',ci=0,waiting=null,auto=false,skip=false,hidden=false,busy=false,logs=[],inGame=false,autoT=null;
var replay=null,lineHist=[],LH_MAX=40,lineId=0;   // replay：回想模式（不写存档/结局/成就）；lineHist：最近 40 句的状态，供日志点击跳回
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
  if(typeof n==='number')return OLD_MAP[n]||TRK[n-1]||TRK[0];
  if(typeof n!=='string')return TRK[0];
  if(TRK.indexOf(n)>=0)return n;
  if(OLD_MAP[n])return OLD_MAP[n];
  if(/^\d+$/.test(n))return OLD_MAP[n]||TRK[+n-1]||TRK[0];
  return n;                                   // 未知曲名原样尝试，找不到时静音并在设置里标注
}
function trackUrls(n){var i=TRK.indexOf(n);var urls=['audio/'+n+'.mp3'];if(i>=0)urls.push('audio/'+(i+1)+'.'+n+'.mp3','audio/'+(i+1)+'.mp3');return urls}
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
function warmBgm(){if(warmed)return;warmed=true;var q=['Upbeat1','Cozy1','Playful1','Healing1','Upbeat3','Mysterious1','Funny1','Healing2','Happy1','Melancholy1'],i=0;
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
['jul','mad'].forEach(function(o){EXP.forEach(function(e){
  var n='spr_cyjb_'+o+'_'+e,i=new Image();
  i.onload=function(){if(!i.naturalWidth)BAD[n]=1};i.onerror=function(){BAD[n]=1};i.src=img(n);plTrack(i);
})});
function isFull(f){return /^spr_cyjb_(jul|mad)_/.test(f)}
function bad(n){if(BAD[n])return;BAD[n]=1;if(cur.cy.on)showCy();refreshTitleSprite()}
function sprName(x,o,e,nocd){
  var other=o==='sch'?'rst':'sch';
  if(!nocd&&V&&V.cd&&x==='b'){var pre=[e].concat(FB[e]||[],['nrm']);for(var k=0;k<pre.length;k++){var q='spr_cyjb_'+V.cd+'_'+pre[k];if(!BAD[q])return q}}
  var c=[[o,e]].concat((FB[e]||[]).map(function(f){return[o,f]}),[[other,e]],[[o,'nrm']],[[other,'nrm']]);
  for(var i=0;i<c.length;i++){var n='spr_cyj'+x+'_'+c[i][0]+'_'+c[i][1];if(!BAD[n])return n}
  return 'spr_cyj'+x+'_'+o+'_nrm';
}
var sl=0;
/* CG（含全员变身图 tsall）本身已经画了人物：播 CG 时不再叠立绘，剧本里写没写 CY / NP 都一样 */
function onCg(){var b=cur.bg||'';return b==='tsall'||b.indexOf('cg_')===0}
function showCy(){
  var s=$('spr'),hide=!cur.cy.on||onCg();stage.classList.toggle('cyon',!hide);
  if(hide){s.classList.remove('on');return}
  var f=sprName(V.sex,cur.cy.o,cur.cy.e);
  var a=$('si'+sl),b=$('si'+(1-sl));
  var wasOn=s.classList.contains('on');
  if(a.dataset.k!==f){
    var swap=function(){
      b.onload=null;
      if(!wasOn){a.style.transition=b.style.transition='none'}
      s.classList.toggle('full',isFull(f));
      b.classList.add('cur');a.classList.remove('cur');sl=1-sl;
      if(!wasOn){void b.offsetWidth;a.style.transition=b.style.transition=''}
    };
    b.onerror=function(){b.onerror=null;bad(f)};
    if(b.dataset.k!==f){b.dataset.k=f;b.src=img(f)}
    if(b.complete&&b.naturalWidth)swap();else b.onload=swap;
  }
  if(!wasOn){s.classList.remove('pop');void s.offsetWidth;s.classList.add('pop')}
  s.classList.add('on');
}

/* ---- 第二立绘位：同学左右同屏。图缺失时自动不显示，常一江保持居中 ---- */
var NPN={ljy:'李佳瑜',yxk:'杨小焜',lxt:'刘馨桐',ctr:'陈天睿',zny:'张宁远',zmy:'赵鸣远',wym:'闻一鸣',zzy:'赵子一',gp:'常爷爷'};
var NBAD={};
/* 同学立绘预载：缺图的先标记为坏图，之后不再请求 */
setTimeout(function(){Object.keys(NPN).forEach(function(id){[id,id+'x'].forEach(function(k){['nrm','hap','ann'].forEach(function(e){
  var n='spr_'+k+'_sch_'+e,i=new Image();i.onerror=function(){NBAD[n]=1};i.src=img(n)})})})},1200);
function npHide(){npTok++;$('npc').classList.remove('on');stage.classList.remove('dual');stage.classList.remove('dualr')}
function npShow(){var r=cur.np.side==='r';$('npc').className='on'+(r?' r':'');stage.classList.toggle('dual',!r);stage.classList.toggle('dualr',r);npDim()}
function npDim(w){
  var on=cur.np&&cur.np.on&&$('npc').classList.contains('on');
  $('npc').classList.toggle('dim',!!(on&&w==='C'));
  $('spr').classList.toggle('dim',!!(on&&w&&w!=='C'&&w===NPN[cur.np.id]));
}
var npTok=0;
function showNp(){
  var tk=++npTok;
  if(!cur.np||!cur.np.on||!cur.np.id||onCg()){npHide();return}
  var tr=[cur.np.e,'nrm','hap'],ids=(V.swp&&V.swp[cur.np.id])?[cur.np.id+'x',cur.np.id]:[cur.np.id],cand=[];
  ids.forEach(function(id){tr.forEach(function(e){var n='spr_'+id+'_sch_'+e;if(cand.indexOf(n)<0&&!NBAD[n])cand.push(n)})});
  var im=$('npi');
  (function tryNext(k){
    if(tk!==npTok)return;                    // 已被之后的指令取代（例如已经 NPOFF），不再显示
    if(k>=cand.length){npHide();return}
    var n=cand[k];
    if(im.dataset.k===n&&im.complete&&im.naturalWidth){npShow();return}
    var t=new Image();
    t.onload=function(){
      if(tk!==npTok)return;
      im.onload=function(){im.onload=null;if(tk===npTok&&cur.np&&cur.np.on)npShow()};
      im.dataset.k=n;im.src=img(n);
      if(im.complete&&im.naturalWidth){im.onload=null;npShow()}
    };
    t.onerror=function(){NBAD[n]=1;tryNext(k+1)};
    t.src=img(n);
  })(0);
}
function hideSprTemp(){$('spr').classList.remove('on');$('npc').classList.remove('on');stage.classList.remove('dual');stage.classList.remove('dualr')}
function restoreSpr(){showCy();showNp()}
var tLast={};
function toast(t,c){var nw=Date.now();if(tLast[t]&&nw-tLast[t]<3000)return;tLast[t]=nw;
  var d=document.createElement('div');d.className='tt'+(c?' ch2':'');d.textContent=t;$('toast').appendChild(d);
  setTimeout(function(){d.remove()},2300);
}
/* 按章节标题自动套用演出（不新增剧情步骤，旧存档不受影响）：旧相册=黑白回忆；梦境章节=上下黑边 */
var CAPFX={'第八章·旧相册':'bw','第六章·第一夜':'bars','第七章·第二夜':'bars','第八章·第三夜':'bars','第九章·梦的对照':'bars','终章·同一个梦':'bars'};
function capFx(t){var m=CAPFX[t];cur.fxbw=m==='bw'?1:0;cur.fxbars=m==='bars'?1:0;stage.classList.toggle('fxbw',!!cur.fxbw);stage.classList.toggle('fxbars',!!cur.fxbars)}
window.XYL_DBG={capFx:capFx,setBg:setBg,showCy:showCy,showNp:showNp,onCg:onCg,cur:function(){return cur}};   // 仅供 tools/e2e-v26.js 调用
/* ---------- AI 模式桥接（js/ai-ui.js、js/ai-tools.js 只调这里，剧本模式不动）----------
   剧本存档/成就/结局一律不碰：AI 好感只写 V.aff（常一江）和 AIS 自己的 aff 表，
   不调 checkStat（不解锁剧本成就），不写 xyl_auto/xyl_s*。 */
var AIAFF={};
window.XYL_AI={
  setBg:setBg,playBgm:playBgm,sfx:sfx,toast:toast,fx:fx,
  getV:function(){return V},
  getCur:function(){return cur},
  getSettings:function(){return settings},
  getInGame:function(){return inGame},
  setInGame:function(v){inGame=!!v},
  openScr:openScr,closeScr:closeScr,hideScr:hideScr,
  /* 常一江好感设为 nv（-16..72），带提示/音效/HUD；其他角色好感只记 AIAFF，不进剧本 V */
  setAff:function(nv){
    var old=V.aff||0;V.aff=Math.max(-16,Math.min(AFF_MAX,nv));
    if(settings.afft==1){if(V.aff>old)toast('♥ 常一江的好感度 +'+(V.aff-old));else if(V.aff<old)toast('♥ 常一江的好感度 '+(V.aff-old))}
    if(V.aff>old)sfx('heart');else if(V.aff<old)sfx('down');
    updHud();
  },
  setAffOther:function(id,nv){AIAFF[id]=Math.max(-16,Math.min(72,nv))},
  getAff:function(id){return id==='cyj'?(V.aff||0):(AIAFF[id]||0)},
  initV:function(o){V=Object.assign({},o);updHud()},
  setProtagonist:function(e,o){cur.cy.on=true;if(o)cur.cy.o=o;cur.cy.e=e||'nrm';showCy()},
  hideProtagonist:function(){cur.cy.on=false;showCy()},
  setNPC:function(id,e,side){cur.np={on:true,id:id,e:e||'nrm',side:side||'l'};showNp()},
  hideNPC:function(){cur.np.on=false;showNp()},
  /* 药水：常一江喝药水变性，男 ↔ 女来回切换，返回新性别 'b'/'g' */
  swapGender:function(){V.sex=V.sex==='g'?'b':'g';showCy();updHud();return V.sex},
  refreshTitle:function(){refreshTitle()},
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
  var on=inGame&&settings.hud==1&&!hidden&&V&&V.aff!=null;
  $('hud').classList.toggle('on',!!on);
  if(!on)return;
  $('hudn').textContent=V.aff;$('hudl').textContent=lvOf(V.aff)[1];
}
function diff(a,c){
  if(V.aff>AFF_MAX)V.aff=AFF_MAX;
  var da=V.aff-a,dc=V.chaos-c;
  if(settings.afft==1){
    if(da>0)toast('♥ 常一江的好感度 +'+da);else if(da<0)toast('♥ 常一江的好感度 '+da);
    if(dc>0)toast('⚡ 校园混乱度 +'+dc,1);
  }
  if(da>0)sfx('heart');else if(da<0)sfx('down');if(dc>0)sfx('zap');
  if(da){var h=$('hud');h.classList.remove('bump');void h.offsetWidth;h.classList.add('bump')}
  updHud();checkStat();
}
var MEMS=[
  {k:function(v){return v.stall==1},n:'凌晨四点的秘密'},
  {k:function(v){return v.turtle==1},n:'手背上的小乌龟'},
  {k:function(v){return v.rain==1},n:'同一把伞'},
  {k:function(v){return v.club==='drama'},n:'罗密欧与朱丽叶'},
  {k:function(v){return v.improv==1},n:'台本外的那句话'},
  {k:function(v){return v.soda==1},n:'桂花味的汽水'},
  {k:function(v){return v.bake==1},n:'分成两半的奶油卷'},
  {k:function(v){return v.sea==1},n:'去看海的约定'},
  {k:function(v){return v.outfit>0},n:'第一套合身的衣服'},
  {k:function(v){return v.choice==='ask'&&v.aff>=B_MID},n:'“我想听你自己的想法”'}
];
function openAff(){
  if(!inGame)return;
  var a=V.aff||0,l=lvOf(a);
  $('affn').textContent=a;$('affm').textContent='/ '+AFF_MAX;
  var bar=$('affbar'),ng=a<0;bar.classList.toggle('neg',ng);$('affp').classList.toggle('neg',ng);
  if(ng){bar.innerHTML='<i style="width:'+Math.min(100,-a/NEG_MIN*100)+'%"></i>';[-3,-7,-12].forEach(function(t,ix){var s=document.createElement('s');s.style.left=(-t/NEG_MIN*100)+'%';s.title=LVN[3-ix][1];bar.appendChild(s)})}
  else{bar.innerHTML='<i style="width:'+Math.max(0,Math.min(100,a/AFF_MAX*100))+'%"></i>';
  LV.slice(1).forEach(function(x){var s=document.createElement('s');s.style.left=(x[0]/AFF_MAX*100)+'%';s.title=x[1];bar.appendChild(s)})}
  $('affl').textContent=l[1];$('affd').textContent=tok(l[2]);
  var nx=LVN.concat(LV).filter(function(x){return x[0]>a})[0];
  if(nx)$('affd').textContent+=(ng?'（再 +'+(nx[0]-a)+' 回升到「'+nx[1]+'」）':'（再 +'+(nx[0]-a)+' 达到「'+nx[1]+'」）');
  if(a<=TONE_SCOLD)$('affd').textContent+='　{他}现在一开口就是火药味，台词会带上骂人的话。';
  else if(a<0)$('affd').textContent+='　好感为负时，{他}说话会更冲更冷淡，不会再露出害羞的样子。';
  $('affd').textContent+='　默契 '+(V.mgt||0)+'（小游戏越准越高，默契≥8 能在关键处补足好感）';
  if(V.neg)$('affd').textContent+='　裂痕 '+V.neg+(V.neg>=WORST_NEG1?'（已经很深了……再这样下去，{他}会彻底不再理你）':'（每一次伤人的选择都会留下裂痕，完美结局要求零裂痕）');
  var B=V.club==='occult';$('affB').style.display=B?'':'none';
  if(B){
    var c=V.chaos||0,cb=$('chbar');
    cb.innerHTML='<i style="width:'+Math.min(100,c/CH_MAX*100)+'%"></i><s style="left:'+(CAUGHT/CH_MAX*100)+'%" title="警戒线"></s>';
    $('chd').textContent=c+' / '+CH_MAX+'　'+(c>=CAUGHT?'教导主任已经注意到你们了！':c>=5?'有点可疑……再闹下去要出事。':'风平浪静。');
    var it=$('items');it.innerHTML='';
    if(V.quest){[['i1','天台的晨露'],['i2','最古老的书签'],['i3','第一个进球']].forEach(function(x){var d=document.createElement('span');d.className='chip'+(V[x[0]]?' ok':'');d.textContent=(V[x[0]]?'✓ ':'')+x[1];it.appendChild(d)})}
    else{var d=document.createElement('span');d.className='chip';d.textContent='尚未知晓';it.appendChild(d)}
  }
  var m=$('mems');m.innerHTML='';
  MEMS.forEach(function(x){var d=document.createElement('span'),ok=x.k(V);d.className='chip'+(ok?' ok':'');d.textContent=ok?x.n:'？？？';m.appendChild(d)});
  $('affi').src=img(sprName(V.sex||'b',cur.cy.o||'sch',a<=TONE_SCOLD?'ann':a<0?'irr':a>=48?'shy':a>=22?'hap':'nrm',true));
  openScr('affp');
}

/* ---------- 成就 ---------- */
var ACHS=[
 {id:'day1',n:'转学第一天',d:'在高二(4)班度过第一天'},
 {id:'essay',n:'第一杯',d:'帮常一江写完八百字作文',h:1},
 {id:'soy',n:'豆浆之交',d:'请常一江喝一杯豆浆'},
 {id:'secret',n:'凌晨四点的秘密',d:'在天台听见早点铺的秘密'},
 {id:'turtle',n:'手背上的乌龟',d:'在图书馆留下一件作品',h:1},
 {id:'trick',n:'邪教投篮',d:'用奇怪的姿势赢下一球',h:1},
 {id:'umbrella',n:'一把伞，两个人',d:'雨天没有丢下他'},
 {id:'drama',n:'罗密欧登场',d:'加入戏剧社'},
 {id:'occult',n:'第七号试验品',d:'加入超自然现象研究会'},
 {id:'improv',n:'台本里没有这句',d:'在舞台上说出真心话',h:1},
 {id:'hands',n:'手握手的投篮',d:'和{他}一起投进第一个球',h:1},
 {id:'caught',n:'被抓现行',d:'把校园搞得太乱，被教导主任逮住',h:1},
 {id:'boom',n:'豪华加强版',d:'选择社长没测试过的那一版',h:1},
 {id:'aff15',n:'心动信号',d:'好感度达到 48'},
 {id:'aff22',n:'满格的心',d:'好感度达到上限 72'},
 {id:'shop',n:'凌晨四点的学徒',d:'加入常家豆浆铺的校外线'},
 {id:'routeC',n:'豆浆铺的掌柜们',d:'达成豆浆铺线的 3 个主要结局（常记新掌柜 / 打烊之后 / 常记·新招牌）'},
 {id:'perfect',n:'学院路的一年',d:'达成完美结局'},
 {id:'worst',n:'换座通知',d:'达成最坏结局',h:1},
 {id:'clean',n:'问心无愧',d:'整局没有选过任何伤人的选项，并走到了结局',h:1},
 {id:'varA',n:'三种演法',d:'戏剧社线的三个剧情版本都走过一遍',h:1},
 {id:'varB',n:'三种汽水',d:'研究会线的三个剧情版本都走过一遍',h:1},
 {id:'varC',n:'两种掌柜',d:'豆浆铺线的两个剧情版本都走过一遍',h:1},
 {id:'save',n:'时间旅行者',d:'第一次手动存档'},
 {id:'first',n:'故事的一种结局',d:'达成任意一个结局'},
 {id:'true',n:'晴雨之间',d:'达成真结局'},
 {id:'routeA',n:'戏剧社毕业生',d:'达成戏剧社线的全部 3 个结局'},
 {id:'routeB',n:'研究会毕业生',d:'达成研究会线的全部 9 个结局'},
 {id:'all',n:'学院路物语',d:'达成全部 20 个结局'}
];
function achGot(){return jget('xyl_ach',{})}
function unlock(id){
  if(replay)return;var g=achGot();if(g[id])return;
  var a=ACHS.filter(function(x){return x.id===id})[0];if(!a)return;
  g[id]=Date.now();lset('xyl_ach',JSON.stringify(g));
  sfx('ach');var d=document.createElement('div');d.className='tt ach';d.innerHTML='<em>🏆 成就解锁</em><span></span>';d.lastChild.textContent=a.n;$('toast').appendChild(d);
  setTimeout(function(){d.remove()},3300);
}
function checkStat(){if(!inGame)return;if(V.aff>=48)unlock('aff15');if(V.aff>=AFF_MAX)unlock('aff22')}
function openAch(){
  var g=achGot(),n=0,box=$('achg');box.innerHTML='';
  ACHS.forEach(function(a){
    var ok=!!g[a.id];if(ok)n++;
    var d=document.createElement('div');d.className='ac'+(ok?' ok':'');
    d.innerHTML='<div class="md">'+(ok?'★':'?')+'</div><div><h3></h3><p></p></div>';
    d.querySelector('h3').textContent=ok||!a.h?a.n:'隐藏成就';
    d.querySelector('p').textContent=ok||!a.h?a.d.replace(/\{他\}/g,'常一江')+(ok?'　·　'+new Date(g[a.id]).toLocaleDateString():''):'达成后揭晓';
    box.appendChild(d);
  });
  $('achc').textContent='已解锁 '+n+' / '+ACHS.length;
  $('achb').style.width=(n/ACHS.length*100)+'%';
  openScr('achp');
}

/* ---------- 已读记录 ---------- */
var RD=new Uint8Array(S.length),rdDirty=false,rdT=null;
(function(){var r=jget('xyl_read',null);if(r&&r.n===S.length&&r.d){for(var i=0;i<r.d.length&&i<S.length;i++)RD[i]=r.d.charCodeAt(i)===49?1:0}})();
function saveRead(){rdT=null;var s='';for(var i=0;i<RD.length;i++)s+=RD[i]?'1':'0';lset('xyl_read',JSON.stringify({n:S.length,d:s}))}
function markRead(i){if(RD[i])return;RD[i]=1;if(!rdT)rdT=setTimeout(saveRead,1500)}

/* ---------- 文字 ---------- */
function stopSkip(){skip=false;$('mSkip').classList.remove('act')}
function say(w,t,idx){
  var wasRead=RD[idx];
  if(skip&&settings.skipAll!=1&&!wasRead){stopSkip();toast('到达未读剧情，快进已停止',1)}
  markRead(idx);
  sfx('tick');var name=w===''?'':w==='P'?(V.pn||'你'):w==='C'?'常一江':w;
  t=tok(t);npDim(w===''?'':w==='P'?'P':w);$('sr').textContent=(name?name+'：':'')+t;
  var lid=0;if(inGame&&!skip){lid=++lineId;lineHist.push({id:lid,i:idx,s:snapshot(idx)});if(lineHist.length>LH_MAX)lineHist.shift()}
  logs.push({n:name,t:t,k:lid});if(logs.length>150)logs.shift();
  $('box').classList.add('on');$('menu').classList.add('on');updHud();
  var nm=$('nm');nm.textContent=name;nm.className=name?'':'none';
  $('tx').className=(name?'':'nar')+(wasRead&&settings.rdc==1?' rd':'');
  full=t;ci=0;$('tx').textContent='';typing=true;$('nx').style.visibility='hidden';
  clearInterval(tmr);
  var sp=settings.spd>=100?0:Math.max(8,70-settings.spd*.62);
  if(skip)sp=0;
  if(sp===0){doneTyping();return}
  tmr=setInterval(function(){
    ci++;$('tx').textContent=full.slice(0,ci);
    if(ci>=full.length)doneTyping();
  },sp);
}
function autoDelay(len){return 500+len*(120-settings.aut)}
function doneTyping(){
  clearInterval(tmr);typing=false;$('tx').textContent=full;$('nx').style.visibility='visible';
  waiting='say';schedule();
}
function schedule(){
  clearTimeout(autoT);
  if(waiting!=='say'||typing||anyOpen())return;
  if(skip)autoT=setTimeout(adv,55);
  else if(auto)autoT=setTimeout(adv,autoDelay(full.length));
}
function adv(){
  clearTimeout(autoT);
  if(window.XYL_AI_MODE)return;   // AI 模式下剧本推进停用，回合由 ai-ui.js 接管
  if(busy)return;
  if(typing){doneTyping();return}
  if(waiting==='say'){waiting=null;run()}
  else if(waiting==='cap'){endCap()}
  else if(waiting==='msg'&&$('ph').onclick){$('ph').onclick({stopPropagation:function(){}})}
}

/* ---------- 引擎 ---------- */
var capT=null;
function endCap(){if(waiting!=='cap')return;clearTimeout(capT);waiting=null;$('cap').classList.remove('on');run()}
/* 好感关卡（GATE）：按步骤序号建表，剧情走到这一步时检查，不管是跳转还是顺序读到 */
var GI=null;
function gateAt(idx,late){
  if(!GI){GI={};GT.forEach(function(g){var k=L[g.l];if(k===undefined)return;(GI[k]=GI[k]||[]).push(g)})}
  var gs=GI[idx];if(!gs)return false;
  for(var i=0;i<gs.length;i++){if(!late&&!gs[i].any)continue;if(gs[i].c(V)){cur.i=L[gs[i].r];return true}}
  return false}
/* ---------- 好感语气：低好感时常一江更冷淡（见 dsl.js 的 TONE_*）---------- */
var COLD_PRE=['啧。','……','哦。','别烦我。'];
var SCOLD_PRE=['你有病吧。','闭嘴。','滚远点。','烦死了！','你是不是听不懂人话？','别用那种语气跟我说话！','离我远点。','你还有脸说？'];
function coolen(t){return t.replace(/[？?][！!]+/g,'？').replace(/[！!]+/g,'。').replace(/[～~]+/g,'').replace(/同桌/g,'转学生')}
function toneText(w,t,idx){
  if(w!=='C'||typeof t!=='string')return t;var tr=toneTier(V);if(!tr)return t;
  if(/^[（(【]/.test(t))return t;                                   // 括号里的动作/系统提示不改
  if(tr===3){
    t=t.replace(/同桌/g,'转学生').replace(/[～~]+/g,'');
    if(t.length>=4&&idx%2===0&&!/^(滚|闭嘴|你有病|烦死|离我远)/.test(t))t=SCOLD_PRE[idx%SCOLD_PRE.length]+t;
    return t}
  t=coolen(t);
  if(tr===2&&t.length>=6&&idx%3===0&&!/^(……|啧|哦)/.test(t))t=COLD_PRE[idx%COLD_PRE.length]+t;
  return t;
}
function toneExpr(e){var tr=toneTier(V);if(!tr||typeof e!=='string')return e;
  if(tr===3)return e==='cry'?e:'ann';
  if(e==='shy')return tr===2?'irr':'nrm';
  if(e==='hap'&&tr===2)return 'nrm';
  return e}
function toneMsg(t,m){
  if(t!=='常一江'||!m||!toneTier(V))return m;
  var tr=toneTier(V);return m.map(function(x){return x[0]==='C'?['C',(tr===3?'烦死了。':'')+coolen(x[1])]:x})}
function run(){
  var g=0;
  while(g++<2000){
    var idx=cur.i,c=S[idx];
    if(!c)return;
    if(V&&V.pg&&gateAt(idx,!!(V.late||V.club))){continue}        // 好感关卡：改道后重新取这一步
    cur.i++;
    switch(c.k){
      case 'say':say(c.w,toneText(c.w,typeof c.t==='function'?c.t(V):c.t,idx),idx);return;
      case 'bg':
        /* 换到另一个场景时，上一场的立绘一律先撤下；这一场需要谁，剧本里再 CY / NP 一次 */
        if(c.n!==cur.bg&&(cur.cy.on||(cur.np&&cur.np.on))){cur.cy.on=false;if(cur.np)cur.np.on=false;showCy();showNp()}
        setBg(c.n);break;
      case 'bgm':cur.bgm=c.n;playBgm(c.n);break;
      case 'cy':var ee=typeof c.e==='function'?c.e(V):c.e;
        if(c.o){cur.cy.on=true;cur.cy.o=c.o}          // CY(o,e)：登场/换装；CYE(e)：只换表情，不会让已退场的人“复活”
        if(ee)cur.cy.e=toneExpr(ee);showCy();break;
      case 'cyoff':cur.cy.on=false;if(cur.np)cur.np.on=false;showCy();showNp();break;     // OFF() = 这一幕的人都退场
      case 'np':cur.np={on:true,id:c.id,e:c.e||'nrm',side:c.side||'l'};showNp();break;
      case 'npe':if(cur.np&&cur.np.on){cur.np.e=c.e;showNp()}break;
      case 'npoff':cur.np.on=false;showNp();break;
      case 'swp':V.swp=V.swp||{};V.swp[c.id]=c.on?1:0;if(cur.np&&cur.np.on&&cur.np.id===c.id){$('npi').dataset.k='';showNp()}break;
      case 'fx':fx(c.n);break;
      case 'do':var a=V.aff,k=V.chaos;c.f(V);diff(a,k);break;
      case 'ach':unlock(c.id);break;
      case 'fr':V.frl=V.frl||{};if(!V.frl[c.n]){V.frl[c.n]=1;V.fr=(V.fr||0)+1;toast('👥 新好友：'+c.n,1);sfx('friend')}break;
      case 'goto':cur.i=L[c.l];break;
      case 'if':if(c.f(V))cur.i=L[c.l];break;
      case 'cap':
        if(replay&&replay.kind==='ch'&&(c.a+'·'+c.b)!==replay.lbl){exitReplay();return}   // 章节回想：播到下一章标题就结束
        capFx(c.a+'·'+c.b);if(c.a!=='第一章')V.late=1;
        cur.cy.on=false;if(cur.np)cur.np.on=false;showCy();showNp();
        $('box').classList.remove('on');$('menu').classList.remove('on');
        $('cA').textContent=c.a;$('cB').textContent=c.b;$('cap').classList.add('on');
        waiting='cap';capT=setTimeout(endCap,skip?300:2600);
        cur.lbl=c.a+'·'+c.b;affRec();autoSave();cpSave();
        return;
      case 'ts':
        busy=true;sfx('magic');fx('flash');fx('shake');big('变身！',1800,null);
        setTimeout(function(){V.sex='g';showCy();toast('⚠ 常一江变成了女生……！',1)},520);
        setTimeout(function(){busy=false;run()},1900);return;
      case 'pts':busy=true;V.pg0=V.pg0||V.pg;sfx('magic');fx('flash');fx('shake');big('变身！',1800,null);
        setTimeout(function(){V.pg=V.pg==='f'?'m':'f';toast('⚠ '+(V.pn||'你')+'变成了'+(V.pg==='f'?'女生':'男生')+'……！',1)},520);
        setTimeout(function(){busy=false;run()},1900);return;
      case 'unpts':busy=true;sfx('magic');fx('flash');fx('shake');big('变回！',1800,null);
        setTimeout(function(){V.pg=V.pg0||V.pg},520);
        setTimeout(function(){busy=false;run()},1900);return;
      case 'unts':
        busy=true;sfx('magic');fx('flash');fx('shake');big('变回！',1800,null);
        setTimeout(function(){V.sex='b';showCy()},520);
        setTimeout(function(){busy=false;run()},1900);return;
      case 'msg':showMsg({t:c.t,m:toneMsg(c.t,c.m)});return;
      case 'mg':showMg(c);return;
      case 'choice':showChoice(c);return;
      case 'end':showEnd(c.id);return;
    }
  }
}
var mgT=null;
function showMg(c){
  waiting='mg';stopSkip();auto=false;$('mAuto').classList.remove('act');clearInterval(mgT);
  $('box').classList.remove('on');$('menu').classList.remove('on');hideSprTemp();
  var el=$('mg'),m=$('mgm'),z=$('mgz'),R=c.n||5,hits=0,rd=0,pos=0,dir=1,zl=0,zw=24,sp=settings.motion==0?.7:1.3,lock=false;
  $('mgt').textContent=c.t;$('mgh').textContent=c.h;
  function nz(){zl=8+Math.random()*(84-zw);z.style.left=zl+'%';z.style.width=zw+'%'}
  function info(t){$('mgs').textContent=t}
  function fin(){clearInterval(mgT);V.mg=hits;V.mgt=(V.mgt||0)+hits;var bo=hits>=R-1?3:hits>=3?2:hits>=2?1:0;if(bo){var a0=V.aff,k0=V.chaos;V.aff+=bo;diff(a0,k0)}info(hits>=R-1?'完美！':hits>=2?'不错！':'下次加油～');
    setTimeout(function(){el.classList.remove('on');waiting=null;logs.push({n:'',t:'🎮 '+c.t+'：'+hits+'/'+R,c:1});restoreSpr();run()},900)}
  function hit(){if(lock)return;var ok=pos>=zl&&pos<=zl+zw;if(ok)hits++;sfx(ok?'hit':'miss');rd++;info((ok?'命中！':'偏了…')+'　'+rd+'/'+R);
    if(rd>=R){lock=true;fin();return}zw=Math.max(12,zw-2);sp+=.22;nz()}
  $('mgbtn').onclick=function(e){e.stopPropagation();hit()};
  $('mgsk').onclick=function(e){e.stopPropagation();if(lock)return;lock=true;hits=Math.floor(R/2);fin()};
  nz();info('准备好了吗？　0/'+R);el.classList.add('on');
  mgT=setInterval(function(){pos+=dir*sp;if(pos>=98){pos=98;dir=-1}if(pos<=0){pos=0;dir=1}m.style.left=pos+'%'},16);
}
function showMsg(c){
  waiting='msg';stopSkip();auto=false;$('mAuto').classList.remove('act');
  $('box').classList.remove('on');$('menu').classList.remove('on');hideSprTemp();
  var m=$('phm'),k=0;m.innerHTML='';$('pht').textContent=c.t;$('ph').classList.add('on');
  function nxt(){
    if(k>=c.m.length){$('ph').classList.remove('on');$('ph').onclick=null;waiting=null;restoreSpr();run();return}
    var x=c.m[k++],d=document.createElement('div'),me=x[0]==='P',tx=(x[0]!=='P'&&x[0]!=='C'?x[0]+'：':'')+tok(x[1]);
    d.className='bb '+(me?'r':'l');d.textContent=tx;m.appendChild(d);
    while(m.scrollHeight>m.clientHeight&&m.children.length>1)m.removeChild(m.firstChild);
    logs.push({n:me?(V.pn||'你'):(x[0]==='C'?'常一江':x[0]),t:'📱 '+tx});
  }
  $('ph').onclick=function(e){e.stopPropagation();nxt()};nxt();
}
/* 选项太多时按当前进度做确定性抽样（同一进度读档，看到的是同一批） */
function pickSome(list,n){
  var seed=((V.hub||0)*131+(V.aff||0)*17+(V.fr||0)*7+(V.wk||0)*3+list.length)>>>0;
  function rnd(){seed=(seed+0x6D2B79F5)>>>0;var t=seed;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}
  var keep=list.filter(function(o){return o.keep}),rest=list.filter(function(o){return !o.keep});
  for(var i=rest.length-1;i>0;i--){var j=Math.floor(rnd()*(i+1)),x=rest[i];rest[i]=rest[j];rest[j]=x}
  var pick=keep.concat(rest.slice(0,Math.max(0,n-keep.length)));
  return list.filter(function(o){return pick.indexOf(o)>=0});
}
function showChoice(c){
  if(!V.dice&&c.opts.some(function(o){return o.rnd})){V.dice=1;setTimeout(function(){toast('🎲 带骰子的选项，有小概率触发意外',1)},400)}
  waiting='choice';sfx('pop');var box=$('chs');box.innerHTML='';
  if(settings.keepMode!=1){stopSkip();auto=false;$('mAuto').classList.remove('act')}
  var list=c.opts.filter(function(o){return !o.show||o.show(V)});
  if(c.max&&list.length>c.max)list=pickSome(list,c.max);
  box.classList.toggle('many',list.length>=5);
  /* 回溯：记下“这个选项出现之前”的状态。同一个选项没选就重新出现时不重复记录 */
  var hi=cur.i-1,lastT='';
  for(var q=logs.length-1;q>=0;q--)if(!logs[q].c&&logs[q].t){lastT=logs[q].t;break}
  if(!(hist.length&&hist[hist.length-1].i===hi&&!hist[hist.length-1].p)){hist.push({i:hi,s:snapshot(hi),l:cur.lbl||'',q:lastT,p:''});if(hist.length>HIST_MAX)hist.shift()}
  var hl=hintLv();
  list.forEach(function(o,oi){
    var b=document.createElement('button');b.className='ch';b.textContent=tok(o.t)+(o.rnd?' 🎲':'');b.dataset.n=oi+1;b.setAttribute('aria-keyshortcuts',String(oi+1));
    if(hl){var hu=hurtOf(o);if(hu){b.classList.add('hurt');b.textContent+='　⚠'+(hl===2&&hu.aff>0?' −'+hu.aff:'')}}
    b.onclick=function(e){
      e.stopPropagation();sfx('pick');
      box.classList.remove('on');waiting=null;
      if(hist.length)hist[hist.length-1].p=tok(o.t);
      if(!replay)recChoice(hi,c.opts.indexOf(o));
      logs.push({n:'',t:'▶ '+tok(o.t),c:1});
      var tg=o.l;if(o.lt){var ab=V.aff||0;o.lt.forEach(function(x){if(ab>=x[0])tg=x[1]})}   // 按选择前的好感选分支
      var a=V.aff,k=V.chaos;if(o.f)o.f(V);diff(a,k);
      if(o.rnd&&Math.random()<o.rnd[0]){tg=o.rnd[1];toast('🎲 意外发生了！',1)}cur.i=L[tg];run();
    };
    box.appendChild(b);
  });
  if(hist.length>1){var rb=document.createElement('button');rb.className='ch rw';rb.textContent='↶ 回溯到更早的选项';rb.onclick=function(e){e.stopPropagation();openRw()};box.appendChild(rb)}
  box.setAttribute('role','group');box.setAttribute('aria-label','选项，可按数字键选择');
  box.classList.add('on');$('menu').classList.remove('on');
  if(!IS_TOUCH){var f=box.querySelector('.ch');if(f)f.focus()}
}
function endsGot(){return jget('xyl_end',{})}
/* 记录走过的剧情版本（跨存档保存）：A1-3 戏剧社、B1-3 研究会、C1-2 豆浆铺 */
function recVar(){
  if(!V)return;var vv=jget('xyl_var',{});
  if(V.club==='drama'&&V.avar)vv['A'+V.avar]=1;
  if(V.club==='occult'&&V.bvar)vv['B'+V.bvar]=1;
  if(V.club==='soy'&&V.cvar)vv['C'+V.cvar]=1;
  lset('xyl_var',JSON.stringify(vv));
  if(vv.A1&&vv.A2&&vv.A3)unlock('varA');
  if(vv.B1&&vv.B2&&vv.B3)unlock('varB');
  if(vv.C1&&vv.C2)unlock('varC');
}
function varCount(){var vv=jget('xyl_var',{});return Object.keys(vv).length}
function affChart(){
  var h=(V&&V.ah||[]).slice();h.push(['终',V.aff||0]);if(h.length<2)return '';
  var W=640,H=150,P=26,mx=Math.max(20,Math.max.apply(null,h.map(function(p){return p[1]}))),pts=h.map(function(p,i){return [P+(W-2*P)*i/(h.length-1),H-P-(H-2*P)*p[1]/mx,p]});
  var d=pts.map(function(p,i){return (i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)}).join(' ');
  var g='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="好感度走势"><line x1="'+P+'" y1="'+(H-P)+'" x2="'+(W-P)+'" y2="'+(H-P)+'" stroke="rgba(185,169,255,.35)" stroke-width="1.5"/><path d="'+d+'" fill="none" stroke="#ffb7d1" stroke-width="3" stroke-linejoin="round"/>';
  pts.forEach(function(p,i){g+='<circle cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="'+(i===pts.length-1?6:3.5)+'" fill="#ffd88a"><title>'+p[2][0]+'　♥'+p[2][1]+'</title></circle>'});
  var lp=pts[pts.length-1];g+='<text x="'+Math.min(W-8,lp[0]).toFixed(1)+'" y="'+Math.max(16,lp[1]-12).toFixed(1)+'" text-anchor="end" font-size="18" fill="#ffd88a">♥'+lp[2][1]+'</text>';
  return '<small>好感度走势（最高 '+mx+'）</small>'+g+'</svg>';
}
function showEnd(id){
  var e=ENDINGS[id];
  if(replay){   // 回想：只演出，不记录结局/成就/回想，也不弹备份提醒
    $('box').classList.remove('on');$('menu').classList.remove('on');$('spr').classList.remove('on');npHide();$('hud').classList.remove('on');
    $('eT').textContent='ENDING · '+e.tag;$('eN').textContent=e.n;$('eG').textContent='回想';$('eC').textContent='回想不会改动存档、结局和成就';$('eChart').innerHTML='';$('eB').textContent='返回回想';
    $('endc').classList.add('on');sfx('end');if(END_BGM[id])playBgm(END_BGM[id]);
    stopSkip();auto=false;$('mAuto').classList.remove('act');waiting='end';return;
  }
  $('eB').textContent='回到标题';
  var got=endsGot();if(!got[id])bkAdd(2);got[id]=1;lset('xyl_end',JSON.stringify(got));rpSave(id);
  $('box').classList.remove('on');$('menu').classList.remove('on');$('spr').classList.remove('on');npHide();$('hud').classList.remove('on');
  var n=Object.keys(got).length,T=Object.keys(ENDINGS).length;
  $('eT').textContent='ENDING · '+e.tag;$('eN').textContent=e.n;
  $('eG').textContent='已达成 '+n+' / '+T+' 个结局　·　剧情版本 '+varCount()+' / 8';
  $('eC').textContent=n===T?'全部结局达成！感谢游玩。':'还有别的可能性等着你……';
  $('eChart').innerHTML=affChart();
  $('endc').classList.add('on');
  sfx(['e3','e6','e11','e13','e15','e18'].indexOf(id)>=0?'sad':'end');
  if(END_BGM[id])playBgm(END_BGM[id]);
  stopSkip();auto=false;$('mAuto').classList.remove('act');
  waiting='end';
  unlock('first');
  if(id==='e9')unlock('true');
  if(got.e1&&got.e2&&got.e3)unlock('routeA');
  if(['e4','e5','e6','e7','e8','e9','e16','e17','e20'].every(function(k){return got[k]}))unlock('routeB');
  if(got.e10&&got.e11&&got.e19)unlock('routeC');
  if(id==='e14')unlock('perfect');
  if(id==='e15')unlock('worst');
  if(V&&!(V.neg>0)&&id!=='e15')unlock('clean');
  recVar();
  if(n===T)unlock('all');
}

/* ---------- 面板 ---------- */
var PANELS=['log','sl','gal','set','setup','affp','achp','rw','mem'];
function anyOpen(){return PANELS.some(function(i){return $(i).classList.contains('on')})||$('qm').classList.contains('on')||$('cfm').classList.contains('on')}
var scrBack={};
function openScr(id){
  clearTimeout(autoT);$('qm').classList.remove('on');var was=$(id).classList.contains('on');$(id).classList.add('on');var p=$(id).querySelector('.panel');if(p&&id!=='log')p.scrollTop=0;
  if(!was){var ae=document.activeElement;scrBack[id]=ae&&ae!==document.body?ae:null;if(p&&id!=='setup'){p.setAttribute('tabindex','-1');try{p.focus({preventScroll:true})}catch(e){}}}
}
function backFocus(id){var b=scrBack[id];scrBack[id]=null;if(b&&document.body.contains(b)&&b.offsetParent!==null){try{b.focus({preventScroll:true})}catch(e){}}}
PANELS.forEach(function(id){var el=$(id);if(!el)return;el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');var h=el.querySelector('h2');if(h){if(!h.id)h.id='h_'+id;el.setAttribute('aria-labelledby',h.id)}});
function closeScr(id){var wasOn=$(id).classList.contains('on');$(id).classList.remove('on');if(wasOn)backFocus(id);if(id==='set')stopPreview();if(id==='mem'){stopPrev();$('cgv').classList.remove('on')}schedule()}
function hideScr(){if($('mem').classList.contains('on')){stopPrev();$('cgv').classList.remove('on')}PANELS.forEach(function(i){$(i).classList.remove('on')});$('qm').classList.remove('on');stopPreview()}

/* ---------- 存档 ---------- */
var hist=[],HIST_MAX=12;   // 回溯栈：每个选项出现前的状态（仅本次游玩有效，不写入存档）
function snapshot(ix){return JSON.stringify({ver:SAVE_VER,i:ix===undefined?cur.i:ix,V:V,bg:cur.bg,bgm:cur.bgm,cy:cur.cy,np:cur.np,fxs:(cur.fxbw?1:0)+(cur.fxbars?2:0),label:cur.lbl||'序章',logs:logs.slice(-50),time:Date.now()})}
function affRec(){
  if(!V||replay)return;var h=V.ah=V.ah||[],l=cur.lbl,a=V.aff||0;
  for(var k=0;k<h.length;k++)if(h[k][0]===l){h.length=k;break}   // 读档后重新经过同一章：从这里起重记
  h.push([l,a]);if(h.length>60)h.shift();
}
var AUTO_KEYS=['xyl_auto','xyl_auto2','xyl_auto3'],SLOT_N=12,QKEY='xyl_q';
/* 自动存档滚动 3 份：xyl_auto 始终是最新一份（继续游戏读它），旧的依次后移 */
function autoSave(){
  if(!inGame||replay)return;var sn=snapshot(),a=lget('xyl_auto'),ad=a?validSave(a):null;
  if(ad&&ad.i===cur.i){lset('xyl_auto',sn);return}
  var b=lget('xyl_auto2');if(b)lset('xyl_auto3',b);if(a)lset('xyl_auto2',a);lset('xyl_auto',sn);
}
/* 章节回顾：每次出现章节标题时记一份（每个章节只留最近一次，不带日志，体积很小） */
function cpSave(){
  if(!inGame||replay||!cur.lbl)return;
  try{var d=JSON.parse(snapshot());d.logs=[];var c=jget('xyl_cp',{});c[cur.lbl]=d;lset('xyl_cp',JSON.stringify(c))}catch(e){}
}
function smGet(){return jget('xyl_sm',{})}
function smSet(n,o){var m=smGet();if(!o.note&&!o.lock)delete m[n];else m[n]=o;lset('xyl_sm',JSON.stringify(m))}
function validSave(raw){try{var d=JSON.parse(raw);return d&&d.ver===SAVE_VER?d:null}catch(e){return null}}
function restore(raw,keep){
  var d=validSave(raw);if(!d)return;if(d.logs)logs=d.logs;
  if(!keep){hist=[];lineHist=[]}
  $('ph').classList.remove('on');$('mg').classList.remove('on');clearInterval(mgT);clearInterval(tmr);typing=false;stopSkip();
  V=d.V;cur.i=d.i;cur.cy=d.cy;cur.np=d.np||{on:false,id:'',e:'nrm',side:'l'};cur.bgm=d.bgm;cur.lbl=d.label;
  hideScr();$('title').classList.remove('on');$('endc').classList.remove('on');$('chs').classList.remove('on');$('cap').classList.remove('on');
  inGame=true;waiting=null;busy=false;logs=d.logs||[];hidden=false;$('box').style.visibility='';$('menu').style.visibility='';
  cur.fxbw=(d.fxs||0)&1;cur.fxbars=((d.fxs||0)&2)>>1;stage.classList.toggle('fxbw',!!cur.fxbw);stage.classList.toggle('fxbars',!!cur.fxbars);
  setBg(d.bg,true);showCy();showNp();if(d.bgm){audN='';playBgm(normTrk(d.bgm))}
  updHud();run();
}
var slPage=1,slMode='save',CLUB_ZH={drama:'戏剧社',occult:'研究会',soy:'豆浆铺'};
function slotCard(key,d,label){
  var b=document.createElement('button');b.className='slot'+(d?'':' empty');
  b.innerHTML='<div class="th"></div><div class="in"><b></b><span></span><span></span></div>';
  var t=b.querySelector('b'),sp=b.querySelectorAll('span');t.textContent=label;
  if(d){
    b.querySelector('.th').style.backgroundImage='url("'+(d.th||img(d.bg||'07_school_gate_sakura'))+'")';
    sp[0].textContent=d.label+'　'+(d.V.pn||'')+(d.V.club&&CLUB_ZH[d.V.club]?'　'+CLUB_ZH[d.V.club]:'');sp[1].textContent=new Date(d.time).toLocaleString();
    var em=document.createElement('em');em.textContent='♥ '+(d.V.aff||0);b.appendChild(em);
  }
  return b;
}
function slotEl(n,mode,ai){
  var auto=typeof n==='string',key=auto?n:'xyl_s'+n;
  var raw=lget(key),d=raw?validSave(raw):null,old=raw&&!d,meta=auto?{}:(smGet()[n]||{});
  var w=document.createElement('div');w.className='slw';
  var b=slotCard(key,d,(n===QKEY?'⚡ 快速存档（F5 存 / F9 读）':auto?'自动存档 '+(ai+1)+(ai===0?'（最新）':''):'存档 '+n)+(meta.note?' · '+meta.note:''));
  b.classList.toggle('empty',!d&&mode==='load');b.classList.toggle('locked',!!meta.lock);
  if(!d)b.querySelector('span').textContent=old?'旧版本存档（剧本已更新，无法读取）':'（空）';
  b.onclick=function(){
    if(mode==='save'){
      if(auto||!inGame)return;
      if(meta.lock){toast('这个存档位已锁定，先点“解锁”再覆盖',1);return}
      var go=function(){putSave(key,function(){toast('已存入存档 '+n);unlock('save');bkAdd(1);slots('save');if(bkDue(6))askBk()})};
      if(raw)confirmBox('覆盖存档 '+n+'？',go);else go();
    }else if(d){restore(raw)}
  };
  w.appendChild(b);
  if(!auto){
    var tl=document.createElement('div');tl.className='slt';
    var nb=document.createElement('button');nb.className='mb';nb.textContent=meta.note?'✎ 改备注':'✎ 备注';
    nb.onclick=function(e){e.stopPropagation();var v=window.prompt('给存档 '+n+' 加备注（最多16字，留空清除）',meta.note||'');if(v===null)return;smSet(n,{note:v.trim().slice(0,16),lock:meta.lock});slots(mode)};
    var lb=document.createElement('button');lb.className='mb';lb.textContent=meta.lock?'🔒 已锁定·点此解锁':'🔓 锁定';
    lb.onclick=function(e){e.stopPropagation();smSet(n,{note:meta.note,lock:!meta.lock});slots(mode)};
    tl.appendChild(nb);tl.appendChild(lb);w.appendChild(tl);
  }
  return w;
}
function cpList(g){
  var c=jget('xyl_cp',{});
  var arr=Object.keys(c).map(function(k){return c[k]}).filter(function(d){return d&&d.ver===SAVE_VER}).sort(function(a,b){return b.time-a.time});
  if(!arr.length){var p=document.createElement('div');p.className='hint';p.style.gridColumn='1/-1';p.textContent='还没有章节记录。以后每次出现章节标题，会自动记一份，可以从这里回到那一章的开头。';g.appendChild(p);return}
  arr.forEach(function(d){
    var w=document.createElement('div');w.className='slw';var b=slotCard('',d,'章节回顾');
    b.onclick=function(){restore(JSON.stringify(d))};w.appendChild(b);g.appendChild(w);
  });
}
function slots(mode,page){
  slMode=mode||slMode;if(page)slPage=page;var m=slMode;
  if(m==='save'&&replay){toast('回想中不能存档',1);return}
  if(m==='save'&&slPage>2)slPage=1;
  $('slh').textContent=m==='save'?'存档':'读档';
  var tb=$('slpg');tb.innerHTML='';
  var tabs=[[1,'存档 1–6'],[2,'存档 7–12']];
  if(m==='load'){tabs.push([3,'快速 / 自动']);if(Object.keys(endsGot()).length>0)tabs.push([4,'章节回顾'])}
  if(m==='load'&&slPage===4&&tabs.length<4)slPage=1;
  tabs.forEach(function(t){var b=document.createElement('button');b.className='mb'+(slPage===t[0]?' act':'');b.textContent=t[1];b.onclick=function(e){e.stopPropagation();slots(m,t[0])};tb.appendChild(b)});
  var g=$('slots');g.innerHTML='';
  if(slPage<=2){for(var n=(slPage-1)*6+1;n<=slPage*6;n++)g.appendChild(slotEl(n,m))}
  else if(slPage===3){g.appendChild(slotEl(QKEY,m,-1));AUTO_KEYS.forEach(function(k,i){g.appendChild(slotEl(k,m,i))})}
  else cpList(g);
  openScr('sl');
}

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
function refreshTitleSprite(){$('tsp').src=img(sprName('b','rst','hap'))}
(function(){
  setBg('07_school_gate_sakura',true);
  $('tbg').style.backgroundImage='url("'+img('07_school_gate_sakura')+'")';
  refreshTitleSprite();
  var t=$('title');
  for(var i=0;i<16;i++){var p=document.createElement('i');p.className='petal';p.style.left=(Math.random()*110)+'%';p.style.animationDuration=(7+Math.random()*7)+'s';p.style.animationDelay=(-Math.random()*12)+'s';t.insertBefore(p,t.querySelector('.ttl'))}
  playBgm('Healing2');   // 标题曲：首次加载会被浏览器拦截，点击后由 pointerdown 补播
})();
function refreshTitle(){
  var got=endsGot(),ag=achGot();
  $('tft').textContent='结局 '+Object.keys(got).length+' / '+Object.keys(ENDINGS).length+'　成就 '+Object.keys(ag).length+' / '+ACHS.length;
  if(window.XYL_AI&&window.XYL_AI.achCount)$('tft').textContent+='　AI 成就 '+window.XYL_AI.achCount()+' / '+(window.XYL_AI.achTotal||8);
  $('bCont').disabled=!validSave(lget('xyl_auto'));
}
function toTitle(){
  if(window.XYL_AI_MODE){window.XYL_AI_MODE=false;window.XYL_AI_START=false;['aiSetup','aiGal','aiFree','aiBadge'].forEach(function(i){var el=$(i);if(el)el.classList.remove('on')});var pb=$('potionBtn');if(pb)pb.style.display='none'}
  stage.classList.remove('fxbw','fxbars');hist=[];lineHist=[];replay=null;inGame=false;waiting=null;busy=false;stopSkip();auto=false;$('mAuto').classList.remove('act');clearTimeout(autoT);clearInterval(tmr);
  hidden=false;$('box').style.visibility='';$('menu').style.visibility='';
  clearInterval(mgT);$('mg').classList.remove('on');hideScr();$('ph').classList.remove('on');$('endc').classList.remove('on');$('box').classList.remove('on');$('menu').classList.remove('on');$('chs').classList.remove('on');$('cap').classList.remove('on');$('spr').classList.remove('on');npHide();$('hud').classList.remove('on');
  setBg('07_school_gate_sakura');$('title').classList.add('on');refreshTitle();
  if(aud){fadeOut(aud);aud=null;audN=''}
  playBgm('Healing2');
}
refreshTitle();
var pg='m';
function setHint(){
  $('cp').innerHTML=pg==='m'
   ?'你（男生）× 常一江（男生）<br>开局是【双男主】。至于以后会不会变……要看你选哪个社团。<br><small>男生、女生的剧情有不同的台词和专属小场景。</small>'
   :'你（女生）× 常一江（男生）<br>开局是【男女主】。至于以后会不会变……要看你选哪个社团。<br><small>男生、女生的剧情有不同的台词和专属小场景。</small>';
}
function toSetup(){openScr('setup');var lp=jget('xyl_last',null);if(lp&&!$('pn').value){$('pn').value=lp.pn||'';(lp.pg==='f'?$('gf'):$('gm')).onclick()}setHint();if(!IS_TOUCH)$('pn').focus();playBgm('Upbeat1')}
/* 内容提示：首次开始游戏前出现一次（设备本地记录 xyl_cn，不随存档导出） */
$('bNew').onclick=function(){
  if(lget('xyl_cn')){toSetup();return}
  confirmBox('开始前的小提示：本作包含性别转换、男扮女装等轻喜剧题材，也有少量让人难过的分支和结局。所有选项都可以回溯，不合口味随时可以退出。',function(){lset('xyl_cn','1');toSetup()},{y:'我知道了，开始',n:'返回'});
};
$('sBack').onclick=function(){closeScr('setup')};
$('gm').onclick=function(){pg='m';$('gm').classList.add('on');$('gf').classList.remove('on');setHint()};
$('gf').onclick=function(){pg='f';$('gf').classList.add('on');$('gm').classList.remove('on');setHint()};
$('pn').addEventListener('keydown',function(e){if(e.key==='Enter'){this.blur()}});
$('sGo').onclick=function(){
  var n=$('pn').value.trim();
  if(!n){toast('请先设置你的名字',1);$('pn').style.outline='2px solid #ff9fbd';$('pn').focus();return}
  $('pn').style.outline='';$('pn').blur();
  V={pn:n,pg:pg,sex:'b'};lset('xyl_last',JSON.stringify({pn:n,pg:pg}));
  hideScr();$('title').classList.remove('on');
  cur={i:L.start,bg:'',bgm:0,cy:{on:false,o:'sch',e:'nrm'},np:{on:false,id:'',e:'nrm',side:'l'},lbl:'序章'};stage.classList.remove('fxbw','fxbars');inGame=true;logs=[];hist=[];hidden=false;
  $('spr').classList.remove('on');npHide();$('chs').classList.remove('on');
  if(window.XYL_AI_START){window.XYL_AI_START=false;if(window.XYL_AI&&window.XYL_AI.begin){window.XYL_AI.begin();return}}   // AI 模式入口：不走剧本 run()
  run();
};
$('bCont').onclick=function(){var r=lget('xyl_auto');if(r)restore(r)};
$('bLoad').onclick=function(){slots('load')};
$('bSet').onclick=function(){openSet()};
$('bAch').onclick=openAch;
/* ---------- 回想 / 流程图 / 快速存档 / 存档缩略图 ---------- */
var CH_TOTAL=0;S.forEach(function(c){if(c.k==='choice')CH_TOTAL+=c.opts.length});
function recChoice(i,oi){if(oi<0)return;var o=jget('xyl_ch',{}),k=i+':'+oi;if(o[k])return;o[k]=1;lset('xyl_ch',JSON.stringify(o))}
function cpHas(){var c=jget('xyl_cp',{}),r={};Object.keys(c).forEach(function(k){if(c[k]&&c[k].ver===SAVE_VER)r[k]=1});return r}
/* 结局回想快照：只存结局时的状态（去掉好感走势），回想时从结局入口标签开始演 */
function rpSave(id){try{var o=jget('xyl_rp',{}),v=JSON.parse(JSON.stringify(V));delete v.ah;o[id]={V:v,bg:cur.bg,bgm:cur.bgm||0,time:Date.now()};lset('xyl_rp',JSON.stringify(o))}catch(e){}}
function exitReplay(){replay=null;toTitle();openMem(3)}
function startReplayCh(lbl){
  var d=jget('xyl_cp',{})[lbl];if(!d||d.ver!==SAVE_VER){toast('这一章还没有收录',1);return}
  stopPrev();replay={kind:'ch',lbl:lbl};restore(JSON.stringify(d));
}
function startReplayEnd(id){
  var r=jget('xyl_rp',{})[id];if(!r){toast('这个结局还没有收录回想',1);return}
  var lb=END_ENTRY[id]||id+'_start';if(L[lb]===undefined){toast('找不到这个结局的入口',1);return}
  stopPrev();replay={kind:'end',id:id};
  restore(JSON.stringify({ver:SAVE_VER,i:L[lb],V:r.V,bg:r.bg||'07_school_gate_sakura',bgm:r.bgm||0,cy:{on:false,o:'sch',e:'nrm'},np:{on:false,id:'',e:'nrm',side:'l'},label:'回想',logs:[],time:Date.now()}));
}
/* 日志点击跳回：回到那一句出现之前的状态，之后的回溯记录一并作废 */
function jumpTo(k){
  var e=null;lineHist.forEach(function(h){if(h.id===k)e=h});if(!e)return;
  lineHist=lineHist.filter(function(h){return h.id<k});hist=hist.filter(function(h){return h.i<e.i});
  auto=false;$('mAuto').classList.remove('act');clearTimeout(autoT);
  restore(e.s,true);toast('↶ 已回到这一句');
}
/* 存档缩略图：用当前背景 + 立绘在小画布上合成。file:// 下画布会被浏览器判为“污染”无法导出，此时自动退回成只用背景图 */
var THC={};
function thImg(n){return new Promise(function(res){var i=THC[n];if(i&&i.complete&&i.naturalWidth){res(i);return}i=new Image();THC[n]=i;i.onload=function(){res(i)};i.onerror=function(){res(null)};i.src=img(n)})}
function thumbOf(){
  return new Promise(function(res){
    try{
      var W=256,H=144,cv=document.createElement('canvas');cv.width=W;cv.height=H;var x=cv.getContext('2d');
      thImg(cur.bg||'07_school_gate_sakura').then(function(bg){
        if(!bg){res('');return}
        x.drawImage(bg,0,0,W,H);
        if(!ROT){
          var sr=stage.getBoundingClientRect(),k=sr.width/1280,f=W/1280;
          var drawSpr=function(im,flip){
            if(!im||!im.complete||!im.naturalWidth)return;
            var r=im.getBoundingClientRect(),bx=(r.left-sr.left)/k,by=(r.top-sr.top)/k,bw=r.width/k,bh=r.height/k;
            var iw=im.naturalWidth,ih=im.naturalHeight,sc=Math.min(bw/iw,bh/ih),dw=iw*sc,dh=ih*sc,dx=bx+(bw-dw)/2,dy=by+bh-dh;
            x.save();
            if(flip){x.translate((dx+dw/2)*f,0);x.scale(-1,1);x.drawImage(im,-dw*f/2,dy*f,dw*f,dh*f)}
            else x.drawImage(im,dx*f,dy*f,dw*f,dh*f);
            x.restore();
          };
          if($('npc').classList.contains('on'))drawSpr($('npi'),$('npc').classList.contains('r'));
          if($('spr').classList.contains('on')&&!$('spr').classList.contains('full'))drawSpr(document.querySelector('#spr img.cur'),false);
        }
        try{res(cv.toDataURL('image/jpeg',.6))}catch(e){res('')}
      });
    }catch(e){res('')}
  });
}
function putSave(key,cb,ix){
  var sn=snapshot(ix);
  thumbOf().then(function(th){
    if(th){try{var d=JSON.parse(sn);d.th=th;sn=JSON.stringify(d)}catch(e){}}
    lset(key,sn);cb&&cb();
  });
}
function quickSave(){
  if(replay){toast('回想中不能存档',1);return}
  if(!inGame||busy||$('title').classList.contains('on')||waiting==='end'||$('mg').classList.contains('on')||$('ph').classList.contains('on')){toast('现在不能快速存档',1);return}
  putSave(QKEY,function(){toast('⚡ 快速存档完成')},waiting==='choice'?cur.i-1:undefined);   // 正显示选项时，存到“选项出现之前”
}
function quickLoad(){
  var raw=lget(QKEY),d=raw?validSave(raw):null;if(!d){toast('还没有快速存档',1);return}
  var go=function(){replay=null;auto=false;$('mAuto').classList.remove('act');restore(raw)};
  if(inGame&&!$('title').classList.contains('on'))confirmBox('读取快速存档？当前没存的进度会丢失。',go,{y:'读取',n:'取消'});else go();
}
var CGS=[['cg_gate','樱花校门'],['cg_umbrella','一把伞'],['cg_storm','风雨夜'],['cg_sunrise','日出前']],MEM_TAB=1,prevT='';
function memSeen(){
  var cg=jget('xyl_cg',{}),bg=jget('xyl_bgm',{}),got=endsGot();
  Object.keys(got).forEach(function(id){if(END_BGM[id])bg[normTrk(END_BGM[id])]=1});   // 老存档：已达成结局的结局曲视为听过
  return {cg:cg,bgm:bg};
}
function stopPrev(){if(prevT){prevT='';if(aud){fadeOut(aud);aud=null}audN=''}}
function openMem(tab){
  var pn=$('mem').querySelector('.panel'),keep=$('mem').classList.contains('on')&&!tab?pn.scrollTop:0;
  MEM_TAB=tab||MEM_TAB;var sn=memSeen(),g=$('memg');g.innerHTML='';
  document.querySelectorAll('#memTabs button').forEach(function(b){b.classList.toggle('act',+b.dataset.t===MEM_TAB)});
  if(MEM_TAB===1){
    var n=0;g.className='cgg';
    CGS.forEach(function(x){
      var ok=sn.cg[x[0]];if(ok)n++;
      var b=document.createElement('button');b.className='cgc'+(ok?'':' lock');
      b.innerHTML='<div class="cgi"></div><b></b>';
      b.lastChild.textContent=ok?x[1]:'？？？？';
      if(ok){b.firstChild.style.backgroundImage='url("'+img(x[0])+'")';b.onclick=function(){$('cgv').style.backgroundImage='url("'+img(x[0])+'")';$('cgv').classList.add('on')}}
      else b.disabled=true;
      g.appendChild(b);
    });
    $('memc').textContent='CG '+n+' / '+CGS.length+'　·　在剧情里看到过的才会收录，点开可看大图';
  }else if(MEM_TAB===2){
    var m=0;g.className='bgl';
    TRK.forEach(function(k){
      var ok=sn.bgm[k];if(ok)m++;
      var r=document.createElement('div');r.className='bgr'+(ok?'':' lock');
      var pb=document.createElement('button');pb.className='mb';pb.textContent=prevT===k?'■ 停止':'▶ 试听';pb.disabled=!ok;
      var nm=document.createElement('span');nm.textContent=ok?(TRK_ZH[k]||k):'？？？？？';
      var en=document.createElement('small');en.textContent=ok?k:'';
      pb.onclick=function(e){e.stopPropagation();if(prevT===k){stopPrev()}else{stopPrev();prevT=k;playBgm(k)}openMem()};
      r.appendChild(pb);r.appendChild(nm);r.appendChild(en);g.appendChild(r);
    });
    $('memc').textContent='音乐 '+m+' / '+TRK.length+'　·　在剧情里听到过的才会收录（已达成结局的结局曲自动收录）';
  }else if(MEM_TAB===3){
    g.className='rpg';var cpm=cpHas(),rpm=jget('xyl_rp',{}),gt=endsGot(),nc=0,nt=0,ne=0;
    var h3=document.createElement('h3');h3.textContent='章节回想';g.appendChild(h3);
    LANES.forEach(function(ln){
      var row=document.createElement('div');row.className='rpl';var t=document.createElement('b');t.textContent=ln.g+' · '+ln.n;row.appendChild(t);
      ln.chs.forEach(function(c){nt++;var ok=!!cpm[c];if(ok)nc++;var b=document.createElement('button');b.className='mb rpb'+(ok?'':' lock');b.textContent=ok?c:'？？？？';b.disabled=!ok;if(ok)b.onclick=function(e){e.stopPropagation();startReplayCh(c)};row.appendChild(b)});
      g.appendChild(row);
    });
    var h4=document.createElement('h3');h4.textContent='结局回想';g.appendChild(h4);
    var eg=document.createElement('div');eg.className='rpe';
    Object.keys(ENDINGS).forEach(function(k){
      var ok=!!rpm[k];if(ok)ne++;var b=document.createElement('button');b.className='mb rpb'+(ok?'':' lock');
      b.textContent=ok?ENDINGS[k].n:(gt[k]?ENDINGS[k].n+'（再通关一次收录）':'？？？？');b.disabled=!ok;if(ok)b.onclick=function(e){e.stopPropagation();startReplayEnd(k)};eg.appendChild(b);
    });
    g.appendChild(eg);
    $('memc').textContent='章节 '+nc+' / '+nt+'　·　结局 '+ne+' / '+Object.keys(ENDINGS).length+'　·　回想不会改动存档、结局和成就；章节在经过时收录，结局在达成时收录';
  }else{
    g.className='fmap';var cpv=cpHas(),vv=jget('xyl_var',{}),gt2=endsGot(),anyE=Object.keys(gt2).length>0,nch=Object.keys(jget('xyl_ch',{})).length;
    LANES.forEach(function(ln){
      var row=document.createElement('div');row.className='fml';
      var hd=document.createElement('b');hd.textContent=ln.g+' · '+ln.n+(ln.var&&vv[ln.var]?'　✓':'');row.appendChild(hd);
      var cs=document.createElement('div');cs.className='fmc';
      ln.chs.forEach(function(c){var lit=!!cpv[c]||!!(ln.var&&vv[ln.var])||(ln.id==='main'&&anyE);var n=document.createElement('span');n.className='fmn'+(lit?' on':'');n.textContent=lit?c.replace(/^第[^章]*章·/,''):'？';n.title=lit?c:'还没到达';cs.appendChild(n)});
      row.appendChild(cs);
      if(ln.ends&&ln.ends.length){var es=document.createElement('div');es.className='fme';ln.ends.forEach(function(id){var e=ENDINGS[id],ok=gt2[id];var n=document.createElement('span');n.className='fmn end'+(ok?' on':'');n.textContent=ok?e.n:'？？？';n.title=ok?e.tag:(e.soft||e.tag);es.appendChild(n)});row.appendChild(es)}
      g.appendChild(row);
    });
    $('memc').textContent='选项覆盖 '+nch+' / '+CH_TOTAL+'（只统计这次更新之后做过的选择）　·　亮起的是走过的章节和达成的结局，鼠标停在“？”上能看到提示';
  }
  openScr('mem');pn.scrollTop=keep;
}
document.querySelectorAll('#memTabs button').forEach(function(b){b.onclick=function(e){e.stopPropagation();openMem(+b.dataset.t)}});
$('bMem').onclick=function(){openMem()};
$('cgv').onclick=function(e){e.stopPropagation();this.classList.remove('on')};
var VARS=[['A1','戏剧社 ①'],['A2','戏剧社 ②'],['A3','戏剧社 ③'],['B1','研究会 ①'],['B2','研究会 ②'],['B3','研究会 ③'],['C1','豆浆铺 ①'],['C2','豆浆铺 ②']];
function hintTxt(e,ok){
  var t=e.hint.replace(/\{他\}|\{她\}/g,'常一江');if(ok||settings.tip>=2)return t;
  if(settings.tip<=0)return '（提示已隐藏，可在上方切换）';
  return e.soft?e.soft.replace(/\{他\}|\{她\}/g,'常一江'):t.split(/[，：]/)[0]+'……';
}
function openGal(){
  var got=endsGot(),g=$('galg');g.innerHTML='';var n=0;
  Object.keys(ENDINGS).forEach(function(k){
    var e=ENDINGS[k],ok=got[k];if(ok)n++;
    var d=document.createElement('div');d.className='gc'+(ok?' ok':'');
    d.innerHTML='<small></small><h3></h3><p></p>';d.children[0].textContent=e.tag;d.children[1].textContent=ok?e.n:'？？？？';d.children[2].textContent=hintTxt(e,ok);
    g.appendChild(d);
  });
  var vv=jget('xyl_var',{}),vb=$('galv');vb.innerHTML='';
  VARS.forEach(function(x){var c=document.createElement('span');c.className='vchip'+(vv[x[0]]?' on':'');c.textContent=vv[x[0]]?x[1]+' ✓':x[1]+' ？';vb.appendChild(c)});
  document.querySelectorAll('#galTip button').forEach(function(b){b.classList.toggle('on',String(settings.tip)===b.dataset.v)});
  $('galc').textContent='已达成 '+n+' / '+Object.keys(ENDINGS).length+'　·　已走过的剧情版本 '+varCount()+' / 8';
  openScr('gal');
}
document.querySelectorAll('#galTip button').forEach(function(b){b.onclick=function(e){e.stopPropagation();settings.tip=+b.dataset.v;saveSet();openGal()}});
$('bEnd').onclick=openGal;
document.addEventListener('click',function(e){var t=e.target;if(t&&t.closest&&t.closest('button')&&!t.closest('#chs'))sfx('click')},true);
document.querySelectorAll('[data-close]').forEach(function(b){b.onclick=function(e){e.stopPropagation();closeScr(b.dataset.close);if(b.dataset.close==='achp'||b.dataset.close==='gal'||b.dataset.close==='set')refreshTitle()}});
$('eB').onclick=function(){if(replay){exitReplay();return}var due=bkDue(3,true);toTitle();if(due)setTimeout(askBk,400)};

/* ---------- 游戏内菜单 ---------- */
function stop(f){return function(e){e.stopPropagation();f.call(this,e)}}
function setHidden(h){hidden=h;$('box').style.visibility=h?'hidden':'';$('menu').style.visibility=h?'hidden':'';updHud()}
$('mTitle').onclick=stop(function(){confirmBox('回到标题画面？（章节开头会自动存档）',toTitle)});
$('mLog').onclick=stop(function(){
  var l=$('logl');l.innerHTML='';
  logs.forEach(function(x){var p=document.createElement('p');if(x.c)p.className='cho';p.innerHTML=(x.n?'<b></b>':'')+'<span></span>';if(x.n)p.firstChild.textContent=x.n;p.lastChild.textContent=x.t;
    if(x.k&&lineHist.some(function(h){return h.id===x.k})){p.classList.add('jmp');p.title='点击回到这一句';p.onclick=function(e){e.stopPropagation();confirmBox('回到这一句？之后的剧情进度会被撤回。',function(){jumpTo(x.k)},{y:'回到这里',n:'取消'})}}
    l.appendChild(p)});
  openScr('log');var pn=$('log').firstChild;pn.scrollTop=pn.scrollHeight;
});
$('mRw').onclick=stop(function(){if(inGame&&!busy)openRw()});
$('mSave').onclick=stop(function(){slots('save')});
$('mLoad').onclick=stop(function(){slots('load')});
$('mSet').onclick=stop(function(){openSet()});
$('mAch').onclick=stop(openAch);
$('mAff').onclick=stop(openAff);
$('hud').onclick=stop(openAff);
$('hud').onkeydown=function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();openAff()}};
$('mAuto').onclick=stop(function(){auto=!auto;stopSkip();this.classList.toggle('act',auto);if(auto&&waiting==='say'&&!typing)adv()});
$('mSkip').onclick=stop(function(){skip=!skip;auto=false;$('mAuto').classList.remove('act');this.classList.toggle('act',skip);if(skip&&(waiting==='say'||typing))adv()});
$('mHide').onclick=stop(function(){setHidden(true)});
$('mMore').onclick=stop(function(){$('qm').classList.add('on');clearTimeout(autoT)});
document.querySelectorAll('#qm [data-q],#qm [data-f]').forEach(function(b){b.onclick=function(e){e.stopPropagation();$('qm').classList.remove('on');if(b.dataset.f==='qs')quickSave();else if(b.dataset.f==='ql')quickLoad();else if(b.dataset.q)$(b.dataset.q).click();else schedule()}});
$('qm').onclick=function(e){if(e.target===this){e.stopPropagation();this.classList.remove('on');schedule()}};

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
  var cl=Object.keys(endsGot()).length>0;$('hintBox').style.display=cl?'':'none';
  var bk=bkGet();$('bkLast').textContent=bk.exp?new Date(bk.exp).toLocaleString():'从未备份';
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
var pvT=null,PV='九月的风里，还夹着一点没来得及收走的夏天。靠窗的位置上，常一江又睡着了。';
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
  var p=PRESETS[b.dataset.p];settings=Object.assign({},DEF,p||{},{hint:settings.hint,bk:settings.bk,tip:settings.tip});
  saveSet();applyAll();syncSet();toast('已应用“'+b.textContent+'”')})});
$('rsSet').onclick=stop(function(){confirmBox('把所有设置恢复为默认值？',function(){settings=Object.assign({},DEF);applyAll();toast('设置已恢复默认')})});
$('rsRead').onclick=stop(function(){confirmBox('清除已读记录？之后“仅已读”快进会从头计算。',function(){RD=new Uint8Array(S.length);ldel('xyl_read');toast('已读记录已清除')})});
$('rsAll').onclick=stop(function(){confirmBox('清除全部存档、结局和成就？此操作无法撤销。',function(){
  SAVE_KEYS.concat(META_KEYS,['xyl_bak','xyl_bk','xyl_cp','xyl_last']).forEach(ldel);
  RD=new Uint8Array(S.length);refreshTitle();toast('数据已清除');
})});

/* ---------- 伤人选项提示（通关任意结局后才出现在设置里） ---------- */
function hintLv(){return Object.keys(endsGot()).length>0&&settings.hint>0?settings.hint:0}
/* 在 V 的副本上试跑一次选项效果：不碰真实数据，也不用手工标记；剧本里只要用 HURT() 就会自动被识别 */
function hurtOf(o){
  if(!o.f)return null;
  try{var t=JSON.parse(JSON.stringify(V));o.f(t);var n=(t.neg||0)-(V.neg||0);
    return n>0?{n:n,aff:Math.max(0,(V.aff||0)-(t.aff||0))}:null}catch(e){return null}
}

/* ---------- 回溯 ---------- */
function openRw(){
  var l=$('rwl');l.innerHTML='';
  var n=hist.length-(waiting==='choice'?1:0);   // 正显示的选项本身不列出
  $('rwh').textContent=n>0?'回到某个选项出现之前，重新选择。已解锁的结局和成就不受影响。回溯记录只在本次游玩中保留（读档或回到标题后清空），最多保留最近 '+HIST_MAX+' 个。':'还没有可以回溯的选项。遇到选项并做出选择后，这里才会有记录。';
  for(var k=n-1;k>=0;k--)(function(k,h){
    var b=document.createElement('button');b.className='rwi';
    var a=document.createElement('b'),s=document.createElement('span'),m=document.createElement('em');
    a.textContent=h.l||'序章';s.textContent=h.q?(h.q.length>46?h.q.slice(0,46)+'…':h.q):'（选项）';
    m.textContent=h.p?'当时选了：'+(h.p.length>40?h.p.slice(0,40)+'…':h.p):'尚未选择';
    b.appendChild(a);b.appendChild(s);b.appendChild(m);
    b.onclick=function(e){e.stopPropagation();confirmBox('回到这个选项出现之前？之后的剧情进度会被撤回。',function(){rewindTo(k)},{y:'回溯',n:'取消'})};
    l.appendChild(b);
  })(k,hist[k]);
  openScr('rw');
}
function rewindTo(k){
  var h=hist[k];if(!h)return;
  hist.length=k;auto=false;$('mAuto').classList.remove('act');clearTimeout(autoT);
  restore(h.s,true);toast('↶ 已回到选项之前');
}

/* ---------- 备份提醒 ---------- */
/* 积分：新结局 +2，手动存档 +1，导出备份清零。到点只在“回到标题”或“存档之后”这类不打断剧情的时刻问一次 */
function bkGet(){return jget('xyl_bk',{pts:0,exp:0})}
function bkSet(o){lset('xyl_bk',JSON.stringify(o))}
function bkAdd(n){var b=bkGet();b.pts=(b.pts||0)+n;bkSet(b)}
function bkMark(){var b=bkGet();b.pts=0;b.exp=Date.now();bkSet(b);if($('set').classList.contains('on'))syncSet()}
function bkDue(th,first){if(settings.bk!=1)return false;var b=bkGet();return (b.pts||0)>=th||(!!first&&!b.exp&&!b.ask&&(b.pts||0)>=2)}   // first：通关后的第一次提醒（从没备份过、也没点过“以后再说”）
function askBk(){
  if(!bkDue(1,true)||$('cfm').classList.contains('on'))return;
  confirmBox('存档只保存在这台设备的浏览器里，清理浏览器数据或换设备就会丢失。要现在导出一份备份吗？（可在 设置 › 数据 里关闭此提醒）',exportFile,
    {y:'下载存档文件',z:'复制存档文本',zcb:exportText,n:'以后再说',ncb:function(){var b=bkGet();b.pts=0;b.ask=1;bkSet(b)}});
}

/* ---------- 导出 / 导入存档 ---------- */
var SAVE_KEYS=(function(){var a=[];for(var i=1;i<=SLOT_N;i++)a.push('xyl_s'+i);return a.concat(AUTO_KEYS,[QKEY])})(),META_KEYS=['xyl_end','xyl_ach','xyl_var','xyl_read','xyl_sm','xyl_cg','xyl_bgm','xyl_ch','xyl_rp','xyl_cp'];
function fnv(s){var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0}return h.toString(16)}
function buildExport(){
  var data={},cnt=0;
  SAVE_KEYS.concat(META_KEYS).forEach(function(k){var v=lget(k);if(v){data[k]=v;if(SAVE_KEYS.indexOf(k)>=0&&validSave(v))cnt++}});
  var body=JSON.stringify(data);
  return {obj:{game:'xueyuanlu',fmt:1,ver:SAVE_VER,time:Date.now(),sum:fnv(body),data:data},count:cnt};
}
function b64enc(s){return btoa(unescape(encodeURIComponent(s)))}
function b64dec(s){return decodeURIComponent(escape(atob(s)))}
function stamp(){var d=new Date(),p=function(n){return (n<10?'0':'')+n};return d.getFullYear()+p(d.getMonth()+1)+p(d.getDate())+'-'+p(d.getHours())+p(d.getMinutes())}
function exportFile(){
  var b=buildExport();
  if(!b.count&&!Object.keys(b.obj.data).length){toast('还没有可导出的数据');return}
  try{
    var blob=new Blob([JSON.stringify(b.obj,null,1)],{type:'application/json'}),a=document.createElement('a');
    a.href=URL.createObjectURL(blob);a.download='xueyuanlu-save-'+stamp()+'.json';
    document.body.appendChild(a);a.click();document.body.removeChild(a);
    setTimeout(function(){URL.revokeObjectURL(a.href)},4000);
    bkMark();toast('已导出存档文件（存档 '+b.count+' 个）。若没有开始下载，请改用「复制存档文本」');
  }catch(e){toast('当前浏览器不支持下载，请改用「复制存档文本」')}
}
function exportText(){
  var b=buildExport(),t='XYL1:'+b64enc(JSON.stringify(b.obj));
  var done=function(){bkMark();toast('已复制存档文本（存档 '+b.count+' 个）。请保存到备忘录或发给自己')};
  var fb=function(){
    var ta=$('imTa');$('imBox').classList.add('show');ta.value=t;ta.focus();ta.select();
    try{if(document.execCommand('copy')){done();return}}catch(e){}
    toast('请手动复制文本框里的内容');
  };
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(done,fb)}else fb();
}
function parseImport(raw){
  raw=(raw||'').trim();if(!raw)throw '内容是空的';
  var o;
  try{o=JSON.parse(raw.indexOf('XYL1:')===0?b64dec(raw.slice(5).replace(/\s+/g,'')):raw)}catch(e){throw '无法识别：不是有效的存档文件或文本'}
  if(!o||o.game!=='xueyuanlu'||!o.data)throw '这不是《学院路物语》的存档';
  if(o.sum!==fnv(JSON.stringify(o.data)))throw '存档内容已损坏或被改动，无法导入';
  return o;
}
function mergeObj(a,b){var r={};for(var k in a)r[k]=a[k];for(var k2 in b)if(!(k2 in r)||(typeof b[k2]==='number'&&b[k2]<r[k2]))r[k2]=b[k2];return r}
function applyImport(o){
  var bak=buildExport();lset('xyl_bak',JSON.stringify(bak.obj));
  var d=o.data,slotN=0,skip=0,lk=0,sm0=smGet(),imp={};
  SAVE_KEYS.forEach(function(k){
    if(!d[k])return;var nd=validSave(d[k]);if(!nd){skip++;return}
    var mt=k.match(/^xyl_s(\d+)$/);if(mt&&sm0[mt[1]]&&sm0[mt[1]].lock){lk++;return}   // 锁定的存档位不被导入覆盖
    if(AUTO_KEYS.indexOf(k)>=0||k===QKEY){var cd=lget(k),cv=cd?validSave(cd):null;if(cv&&cv.time>=nd.time)return}
    lset(k,d[k]);slotN++;if(mt)imp[mt[1]]=1;
  });
  if(d.xyl_sm){try{var im=JSON.parse(d.xyl_sm),cm=smGet();for(var sk in imp)if(im[sk])cm[sk]=im[sk];lset('xyl_sm',JSON.stringify(cm))}catch(e){}}
  ['xyl_end','xyl_ach','xyl_var','xyl_cg','xyl_bgm','xyl_ch','xyl_rp','xyl_cp'].forEach(function(k){
    if(!d[k])return;var a,b;try{a=JSON.parse(d[k])}catch(e){return}
    lset(k,JSON.stringify(mergeObj(jget(k,{}),a)));
  });
  if(d.xyl_read){try{var r=JSON.parse(d.xyl_read);if(r&&r.n===S.length&&r.d){for(var i=0;i<r.d.length&&i<S.length;i++)if(r.d.charCodeAt(i)===49)RD[i]=1;saveRead()}}catch(e){}}
  refreshTitle();
  toast('导入完成：存档 '+slotN+' 个'+(skip?'，'+skip+' 个因版本不符已跳过':'')+(lk?'，'+lk+' 个因已锁定跳过':''));
  if($('sl').classList.contains('on'))slots($('slh').textContent==='存档'?'save':'load');
}
function importRaw(raw){
  var o;try{o=parseImport(raw)}catch(e){toast(String(e));return}
  var n=0,old=0,k;
  SAVE_KEYS.forEach(function(k){if(o.data[k]){if(validSave(o.data[k]))n++;else old++}});
  var ends=0,achs=0;try{ends=Object.keys(JSON.parse(o.data.xyl_end||'{}')).length;achs=Object.keys(JSON.parse(o.data.xyl_ach||'{}')).length}catch(e){}
  var msg='导入：存档 '+n+' 个'+(old?'（另有 '+old+' 个版本不符，会跳过）':'')+'，结局 '+ends+' 个，成就 '+achs+' 个。同编号的存档位会被覆盖，结局与成就会合并。继续？';
  if(!n&&!ends&&!achs){toast('文件里没有可以导入的内容（存档版本可能太旧）');return}
  confirmBox(msg,function(){applyImport(o)});
}
function importFile(f){
  if(!f)return;var fr=new FileReader();
  fr.onload=function(){importRaw(String(fr.result))};fr.onerror=function(){toast('读取文件失败')};fr.readAsText(f);
}
function undoImport(){
  var raw=lget('xyl_bak');if(!raw){toast('没有可撤销的导入');return}
  confirmBox('撤销上一次导入，恢复到导入之前的数据？',function(){
    var o;try{o=JSON.parse(raw)}catch(e){toast('备份已损坏');return}
    SAVE_KEYS.concat(META_KEYS).forEach(function(k){ldel(k)});
    for(var k in o.data)lset(k,o.data[k]);
    ldel('xyl_bak');
    var r=jget('xyl_read',null);RD=new Uint8Array(S.length);if(r&&r.n===S.length&&r.d)for(var i=0;i<r.d.length&&i<S.length;i++)RD[i]=r.d.charCodeAt(i)===49?1:0;
    refreshTitle();toast('已恢复到导入前');
    if($('sl').classList.contains('on'))slots($('slh').textContent==='存档'?'save':'load');
  });
}
$('exFile').onclick=stop(exportFile);$('slEx').onclick=stop(exportFile);
$('exText').onclick=stop(exportText);
$('imFile').onclick=stop(function(){$('imInp').click()});$('slIm').onclick=stop(function(){$('imInp').click()});
$('imInp').onchange=function(){importFile(this.files&&this.files[0]);this.value=''};
$('imText').onclick=stop(function(){$('imBox').classList.toggle('show')});
$('imGo').onclick=stop(function(){importRaw($('imTa').value)});
$('imUndo').onclick=stop(undoImport);

/* ---------- 输入 ---------- */
stage.addEventListener('click',function(){
  if(window.XYL_AI_MODE)return;   // AI 模式下点舞台由 ai-ui.js 处理（推进打字机）
  if(anyOpen())return;
  if(hidden){setHidden(false);return}
  if(!inGame||$('title').classList.contains('on'))return;
  if(waiting==='say'||typing||waiting==='cap')adv();
});
stage.addEventListener('wheel',function(e){
  if(!inGame||anyOpen()||$('title').classList.contains('on'))return;
  if(e.deltaY<-20&&logs.length)$('mLog').click();
  else if(e.deltaY>20&&(waiting==='say'||typing))adv();
},{passive:true});
document.addEventListener('keydown',function(e){
  if(e.key==='F5'&&inGame&&!window.XYL_AI_MODE&&!$('title').classList.contains('on')){e.preventDefault();if(!anyOpen())quickSave();return}
  if(e.key==='F9'&&!window.XYL_AI_MODE&&!anyOpen()&&(inGame||$('title').classList.contains('on'))){e.preventDefault();quickLoad();return}
  if(e.key.length===1||e.key.indexOf('Arrow')===0||e.key==='Enter'||e.key==='Tab')document.body.classList.add('kbd');
  if(e.target&&e.target.tagName==='INPUT'&&e.target.type!=='range')return;
  if(e.key==='Escape'){
    if($('cfm').classList.contains('on')){$('cfmN').click();return}
    if($('qm').classList.contains('on')){$('qm').classList.remove('on');schedule();return}
    for(var i=PANELS.length-1;i>=0;i--)if($(PANELS[i]).classList.contains('on')&&PANELS[i]!=='setup'){closeScr(PANELS[i]);refreshTitle();return}
    if(inGame&&!$('title').classList.contains('on'))openSet();
    return;
  }
  if(anyOpen())return;
  if($('chs').classList.contains('on')){
    var cs=[].slice.call($('chs').querySelectorAll('.ch')),m=/^[1-9]$/.test(e.key)?+e.key-1:-1;
    if(m>=0&&cs[m]&&!cs[m].classList.contains('rw')){e.preventDefault();cs[m].click();return}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();var ci2=cs.indexOf(document.activeElement);ci2=e.key==='ArrowDown'?(ci2+1)%cs.length:(ci2<=0?cs.length-1:ci2-1);cs[ci2].focus();return}
  }
  if(e.key===' '||e.key==='Enter'||e.key==='ArrowRight'){
    if(document.activeElement&&(document.activeElement.classList.contains('ch')||document.activeElement.tagName==='BUTTON'))return;
    e.preventDefault();if(hidden){setHidden(false);return}if(inGame)adv()}
  if(e.key==='Control'&&inGame&&waiting==='say'){skip=true;adv()}
  if((e.key==='h'||e.key==='H')&&inGame)setHidden(!hidden);
  if((e.key==='a'||e.key==='A')&&inGame)$('mAuto').click();
  if((e.key==='l'||e.key==='L')&&inGame)$('mLog').click();
  if((e.key==='r'||e.key==='R')&&inGame&&!window.XYL_AI_MODE&&!busy)openRw();
});
document.addEventListener('pointerdown',function(){document.body.classList.remove('kbd')},true);
document.addEventListener('keyup',function(e){if(e.key==='Control'&&!$('mSkip').classList.contains('act'))skip=false});

applyLook();fit();
/* ---------- 离线游玩（PWA）---------- */
var OFFC='xyl-assets-v1',offList=null,offBusy=false;
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol))window.addEventListener('load',function(){navigator.serviceWorker.register('sw.js').catch(function(){})});
function offInfo(){
  if(offList)return Promise.resolve(offList);
  return fetch('precache.json').then(function(r){return r.json()}).then(function(j){offList=j;return j});
}
function offRefresh(){
  var st=$('offSt'),bt=$('offBtn');
  if(!window.caches||!/^https?:$/.test(location.protocol)){st.textContent='当前环境不支持';bt.disabled=true;return}
  Promise.all([offInfo(),caches.open(OFFC).then(function(c){return c.keys()})]).then(function(r){
    var have={};r[1].forEach(function(q){have[new URL(q.url).pathname.replace(/^\//,'')]=1});
    var n=0;r[0].assets.forEach(function(a){if(have[a.u])n++});
    var T=r[0].assets.length;st.textContent=n>=T?'已全部可离线（'+T+' 个）':'已缓存 '+n+' / '+T;bt.textContent=n>=T?'已完成':'下载全部资源（约 '+(r[0].bytes/1048576).toFixed(0)+'MB）';bt.disabled=n>=T||offBusy;
  }).catch(function(){st.textContent='无法读取资源清单';bt.disabled=true});
}
$('offBtn').onclick=stop(function(){
  if(offBusy)return;
  confirmBox('下载全部素材以便断网游玩？约 '+((offList&&offList.bytes||21e6)/1048576).toFixed(0)+'MB，建议在 Wi-Fi 下进行。',function(){
    offBusy=true;$('offBtn').disabled=true;var fails=0,done=0;
    Promise.all([offInfo(),caches.open(OFFC)]).then(function(r){
      var q=r[0].assets.slice(),c=r[1],T=q.length;
      function one(){
        var a=q.shift();if(!a)return Promise.resolve();
        return c.match(a.u).then(function(h){if(h)return;return fetch(a.u).then(function(res){if(!res.ok)throw 0;return c.put(a.u,res)})}).catch(function(){fails++}).then(function(){done++;$('offSt').textContent='下载中 '+done+' / '+T;return one()});
      }
      return Promise.all([one(),one(),one(),one()]).then(function(){offBusy=false;offRefresh();toast(fails?'有 '+fails+' 个文件没下载成功，可再点一次重试':'离线资源已准备好',fails?1:0)});
    }).catch(function(){offBusy=false;offRefresh();toast('下载失败，请检查网络',1)});
  });
});
/* ---------- v26：滑动手势 / 手柄 ---------- */
(function(){
  var tx=0,ty=0,tt=0,on=false;
  stage.addEventListener('touchstart',function(e){if(e.touches.length!==1){on=false;return}tx=e.touches[0].clientX;ty=e.touches[0].clientY;tt=Date.now();on=true},{passive:true});
  stage.addEventListener('touchend',function(e){
    if(!on)return;on=false;var t=e.changedTouches[0],dx=t.clientX-tx,dy=t.clientY-ty;
    if(Date.now()-tt>600||Math.abs(dx)<90||Math.abs(dx)<Math.abs(dy)*2)return;      // 只认明显的横向快速滑动
    if(!inGame||busy||replay||$('title').classList.contains('on'))return;
    if(document.querySelector('.scr.on:not(#title)')||$('mg').classList.contains('on')||$('ph').classList.contains('on'))return;
    if(dx>0)openRw();                                                                  // 向右滑：回溯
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
      if(edge('y')&&inGame&&!busy)openRw();
      prev=now;
    }
    requestAnimationFrame(tick);
  }
  window.addEventListener('gamepadconnected',function(){if(!poll){poll=true;requestAnimationFrame(tick);toast('🎮 已连接手柄')}});
})();
window.__dbg={end:showEnd,bkAdd:bkAdd,bkDue:bkDue,hist:function(){return hist},V:function(){return V},cur:function(){return cur},S:S,L:L,settings:function(){return settings}};
})();

