// 用法：node tools/e2e-ai.js（需 playwright；先在项目根起静态服务：python3 -m http.server 8130）
// 用假的 chat/completions + 图片接口跑多回合，核对：系统提示词与上下文、历史消息格式、memo、
// 换装/性转立绘、存档续玩、标题按钮、真回溯（回合/好感/场景还原、作废回合不进上下文、道具随回溯消失）、
// 道具 giveItem + 配图、CG 生成失败不卡回合只记剧情记录、打结局后「继续这个故事」（上下文含“已打过结局”）、
// 全部 AI 工具在浏览器里可用。自己写开局：切换/空写拦截/草稿不丢/按玩家开场开局/读档不丢、开局事件进剧情记录。
const {chromium}=require('playwright');
const BASE=process.env.BASE||'http://localhost:8130/index.html';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
const turns=[
 {lines:[{kind:'narrate',speaker:'',text:'午后的教室很安静。',done:true},{kind:'speak',speaker:'C',text:'……别看我，我没睡。',done:true}],
  actions:[{name:'switchScene',args:{background:'02_classroom_sunset'}},{name:'switchSprite',args:{id:'cyj',expression:'irr',outfit:'rst'}},{name:'switchSprite',args:{id:'ljy',expression:'hap',position:'right'}},{name:'addAffection',args:{id:'cyj',delta:2}},{name:'addAffection',args:{id:'ljy',delta:2}}],
  options:['「你明明睡了。」','递给他一杯豆浆'],scene:'黄昏教室',memo:'常一江嘴硬不承认睡觉；李佳瑜来催作业',endingPlan:'ai_good'},
 {lines:[{kind:'speak',speaker:'ljy',text:'周六记得来排练！',done:true}],
  actions:[{name:'switchSprite',args:{id:'cyj',expression:'shy',outfit:'jul'}},{name:'switchSprite',args:{id:'ljy',expression:'nrm',swapped:true}}],
  options:['「好。」','「我不去。」'],scene:'黄昏教室',memo:'玩家答应周六去戏剧社排练'},
 {lines:[{kind:'speak',speaker:'C',text:'……周六见。',done:true},
   {kind:'speak',speaker:'ljy',text:'排练见，别迟到。',done:true,actions:[{name:'switchSprite',args:{id:'ljy',expression:'hap'}}]},
   {kind:'narrate',speaker:'',text:'放学路上，夕阳把影子拉得很长。',done:true,actions:[{name:'switchScene',args:{background:'04_school_rooftop'}}]}],
  actions:[{name:'switchMusic',args:{bgm:'Healing1'}},{name:'addAffection',args:{id:'cyj',delta:3}}],
  options:['挥手','沉默'],scene:'放学路上',memo:'常一江约好周六见',endingPlan:'ai_friend'},
 {lines:[{kind:'speak',speaker:'C',text:'喏，豆浆，刚磨好的。',done:true,actions:[{name:'giveItem',args:{name:'一颗水果糖',desc:'常一江顺手递过来的水果糖',to:'player'}}]}],
  actions:[{name:'giveItem',args:{name:'一杯热豆浆',desc:'常一江请的豆浆，还冒着热气',to:'player',imagePrompt:'一杯冒着热气的豆浆，卡通贴纸风格'}},{name:'giveUsableItem',args:{name:'一颗定心丸',desc:'吃下去会冷静下来',to:'player',use:{type:'affection',id:'ljy',delta:2}}},{name:'giveUsableItem',args:{name:'一张小纸条',desc:'上面写着一句悄悄话',to:'player',use:{type:'text',text:'加油，今天也很棒。'}}},{name:'addAffection',args:{id:'cyj',delta:1}},{name:'switchSprite',args:{id:'cyj',expression:'hap',outfit:'cas'}}],
  options:['「谢了。」','慢慢喝'],scene:'放学路上',memo:'常一江请玩家喝了一杯热豆浆'},
 {lines:[{kind:'narrate',speaker:'',text:'雨突然下大了。',done:true},{kind:'speak',speaker:'C',text:'伞给你，我淋雨没事。',done:true}],
  actions:[{name:'setWeather',args:{weather:'rain',time:'sunset'}},{name:'generateCG',args:{prompt:'雨天共伞',moment:'雨天共伞',kind:'cg'}}],
  options:['一起撑伞','把伞推回去'],scene:'雨天校门',memo:'雨天共伞的 CG 生成失败了',endingPlan:'ai_good'},
 {lines:[{kind:'speak',speaker:'C',text:'樱花落下来的时候，我想把这句话说出口。',done:true}],
  actions:[],options:[],scene:'樱花校门',memo:'结局时刻',
  ending:{endingId:'ai_good',epilogue:'樱花落下来的时候，他终于把那句话说出口了。'}}
];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
/* AI 现编开局用的假开局（和 12 个固定开局的桥段都不一样）；开局请求靠 user 消息里的【开局生成】标记区分 */
const openings=[
 {place:'04_school_rooftop',event:'天台上，常一江在修一把旧吉他，琴弦断了一根。',hook:'他手里拿着一把断了弦的旧吉他。',chars:['cyj','ljy']},
 {place:'06_school_library',event:'图书馆闭馆前，刘馨桐发现一本会自己翻页的旧书。',hook:'书页无风自动，停在写着你名字那页。',chars:['lxt','yxk']}
];
let opN=0;
const isOpening=b=>{const ms=b.messages||[];const last=ms[ms.length-1];return last&&typeof last.content==='string'&&last.content.indexOf('【开局生成】')>=0};
/* 点舞台空白处推进台词：打字时跳过打字，等点时播下一句。(640,360) 在对话框/输入行/菜单之外，只会点到舞台本身 */
const stageClick=async p=>{await p.mouse.click(640,360)};
/* 底栏状态快照：菜单栏/输入行/选项层是否亮着、位置几何、当前台词、▼ 指示 */
const barState=async p=>await p.evaluate(()=>{const q=s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();const cs=getComputedStyle(e);return {on:e.classList.contains('on'),disp:cs.display,top:r.top,bottom:r.bottom,left:r.left,right:r.right}};
 return {menu:q('#menu'),free:q('#aiFree'),chs:q('#chs'),tx:document.getElementById('tx').textContent,nx:document.getElementById('nx').style.visibility}});
/* 一句一句点过去，直到出选项（'chs'）或结局卡片（'end'） */
const advanceTurn=async p=>{for(let i=0;i<40;i++){const s=await barState(p);if(s.chs&&s.chs.on)return 'chs';if(await p.evaluate(()=>document.getElementById('endc').classList.contains('on')))return 'end';await stageClick(p);await p.waitForTimeout(180)}return 'timeout'};
(async()=>{
 const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1280,height:720}});
 await ctx.addInitScript(()=>{localStorage.setItem('xyl_cn','1');localStorage.setItem('xyl_ai_models',JSON.stringify({v:1,models:[{id:'m1',name:'T',type:'both',base:'https://mock.test/v1',apiKey:'sk-test',model:'agnes-3.0-flash',imageModel:'agnes-image-2.5-flash',temperature:0.9,maxTokens:1200,size:'1024x1024',createdAt:1}],activeTextId:'m1',activeImageId:'m1'}))});
 const p=await ctx.newPage();p.on('pageerror',e=>{console.log('PAGEERR',e.message);fails++});
 const bodies=[];let n=0,imgCalls=0;
 const turnBodies=()=>bodies.filter(b=>!isOpening(b)); /* 只算回合请求：开局生成请求不占回合序号 */
 await p.route('https://mock.test/v1/chat/completions',async r=>{const body=JSON.parse(r.request().postData()||'{}');bodies.push(body);
  if(isOpening(body)){const o=openings[opN++%openings.length];
   await r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({choices:[{message:{content:JSON.stringify(o)}}]})});return}
  const idx=n++;if(idx===2)await sleep(1200); /* 第 3 回合故意慢回 1.2 秒：测生成中底栏常驻 */
  const t=turns[Math.min(idx,turns.length-1)];
  await r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({choices:[{message:{content:JSON.stringify(t)}}]})})});
 await p.route('https://mock.test/v1/images/generations',async r=>{imgCalls++;
  if(imgCalls===2)await sleep(900); /* CG 那次故意慢 900ms：测“正在生成 CG…”状态能不能被看到 */
  if(imgCalls===1)await r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({data:[{url:'https://mock.test/img-soy.png'}]})});
  else await r.fulfill({status:500,contentType:'application/json',body:JSON.stringify({error:{message:'mock image fail'}})})});
 await p.goto(BASE);await p.waitForTimeout(500);
 // ---- 标题按钮点一遍 ----
 ok(await p.evaluate(()=>document.getElementById('bCont').disabled),'没有存档时「继续游戏」是灰的');
 await p.click('#bPlotLog');await p.waitForTimeout(300);
 ok(await p.evaluate(()=>document.getElementById('aiPlotLog').classList.contains('on')),'标题「剧情记录」能打开');
 await p.click('#aiPlotLog [data-close]');await p.waitForTimeout(200);
 await p.click('#bAiGal');await p.waitForTimeout(300);
 ok(await p.evaluate(()=>document.getElementById('aiGal').classList.contains('on')),'标题「AI CG 鉴赏」能打开');
 await p.click('#aiGal [data-close]');await p.waitForTimeout(200);
 // ---- 立绘鉴赏：标题入口、分组张数、大图切表情、缺表情灰掉 ----
 await p.click('#bSprGal');await p.waitForTimeout(300);
 ok(await p.evaluate(()=>document.getElementById('aiSprGal').classList.contains('on')),'标题「立绘鉴赏」能打开');
 ok(await p.evaluate(()=>{const g=window.aiSprGroups();const tabs=document.querySelectorAll('#aiSprTabs button');return tabs.length===g.length&&g.length===23&&[...tabs].every((t,i)=>t.textContent.indexOf(String(g[i].files.length))>=0)}),'鉴赏阁 23 个分组，每组张数与 AI_SPRITES 一致');
 ok(await p.evaluate(()=>{const g=window.aiSprGroups();const total=g.reduce((a,x)=>a+x.files.length,0);const thumbs=document.querySelectorAll('#aiSprList .spr-thumb').length;return total===243&&thumbs===43}),'鉴赏阁总数 243 张，默认第一组（常一江男版）只渲染 43 张缩略图');
 await p.click('#aiSprList .spr-thumb[data-f="spr_cyjb_sch_nrm"]');await p.waitForTimeout(300);
 ok(await p.evaluate(()=>document.getElementById('aiSprView').style.display!=='none'&&document.getElementById('aiSprImg').src.indexOf('spr_cyjb_sch_nrm')>=0),'点缩略图打开大图（常一江男·校服·平常）');
 ok(await p.evaluate(()=>document.querySelectorAll('#aiSprExprs button').length===8),'大图有 8 个表情按钮');
 await p.click('#aiSprExprs button[data-e="cry"]');await p.waitForTimeout(200);
 ok(await p.evaluate(()=>document.getElementById('aiSprImg').src.indexOf('spr_cyjb_sch_cry')>=0),'点表情按钮切到哭的大图');
 await p.click('#aiSprBack');await p.waitForTimeout(200);
 ok(await p.evaluate(()=>document.getElementById('aiSprView').style.display==='none'&&document.getElementById('aiSprList').style.display!=='none'),'返回列表后大图收起');
 await p.click('#aiSprList .spr-thumb[data-f="spr_cyjb_jul_nrm"]');await p.waitForTimeout(200);
 ok(await p.evaluate(()=>[...document.querySelectorAll('#aiSprExprs button:disabled')].map(b=>b.dataset.e).join(',')==='ann,irr,dis'),'朱丽叶缺的 ann/irr/dis 三个表情按钮是灰的');
 await p.click('#aiSprGal [data-close]');await p.waitForTimeout(200);
 await p.click('#bAch');await p.waitForTimeout(300);
 ok(await p.evaluate(()=>document.getElementById('achp').classList.contains('on')),'标题「成就」能打开');
 await p.click('#achp [data-close]');await p.waitForTimeout(200);
 await p.click('#bSet');await p.waitForTimeout(300);
 ok(await p.evaluate(()=>document.getElementById('set').classList.contains('on')),'标题「设置」能打开');
 await p.click('#set [data-close]');await p.waitForTimeout(200);
 // ---- 开局 + 前 3 回合 ----
 await p.click('#bNew');await p.waitForTimeout(300);
 await p.fill('#pn','小明').catch(()=>{});
 const vis=await p.evaluate(()=>[...document.querySelectorAll('.scr.on')].map(e=>e.id));console.log('   当前面板',vis);
 if(vis.indexOf('setup')>=0){await p.click('#sGo');await p.waitForTimeout(300)}
 // ---- AI 现编开局：进设置面板就发开局生成请求，等编完再开始 ----
 await p.waitForFunction(()=>{const t=document.getElementById('aiOpenTxt');return t&&t.textContent.indexOf('断了弦的旧吉他')>=0},null,{timeout:15000});
 ok(bodies.length>=1&&isOpening(bodies[0]),'进设置面板时发了一次开局生成请求（不是回合请求）');
 const fixedHooks=await p.evaluate(()=>RANDOM_OPENINGS.map(o=>o.hook));
 let openTxt=await p.evaluate(()=>document.getElementById('aiOpenTxt').textContent);
 ok(fixedHooks.every(h=>openTxt.indexOf(h)<0),'新开局是 AI 现编的，不是 12 个固定开局之一');
 await p.click('#aiReRoll'); /* 🎲 重抽：再编一个开局 */
 await p.waitForFunction(()=>{const t=document.getElementById('aiOpenTxt');return t&&t.textContent.indexOf('无风自动')>=0},null,{timeout:15000});
 openTxt=await p.evaluate(()=>document.getElementById('aiOpenTxt').textContent);
 ok(fixedHooks.every(h=>openTxt.indexOf(h)<0),'重抽后还是 AI 现编的开局（换了一个）');
 ok(bodies.filter(isOpening).length===2,'重抽又发了一次开局生成请求');
 await p.click('#aiStart');
 await p.waitForFunction(()=>window.__dbg&&document.getElementById('tx').textContent.length>0,null,{timeout:15000}).catch(()=>{});
 ok(bodies.filter(b=>!isOpening(b)).length===1,'开局发出 1 次回合请求（开局生成请求不算）');
 // ---- (a) 台词不等点不往下播：2.5 秒不点，还停在第 1 句 ----
 await p.waitForTimeout(2500);
 let s0=await barState(p);
 ok(s0.tx==='午后的教室很安静。'&&!(s0.chs&&s0.chs.on)&&s0.nx==='visible','不点就不往下播：2.5 秒后还停在第 1 句，▼ 亮着，没出选项');
 // ---- 药水门禁：还没出选项时药水按钮是灰的，调 aiPotion 也没反应 ----
 ok(await p.evaluate(()=>document.getElementById('potionBtn').disabled===true),'打字中/等点时药水按钮是灰的（还没出选项）');
 ok(await p.evaluate(()=>{const before=window.AIS.genderLog.length;aiPotion();return window.AIS.genderLog.length===before}),'打字中调 aiPotion 没反应（genderLog 不多）');
 await stageClick(p);await p.waitForTimeout(1200); /* 点一下：播第 2 句 */
 s0=await barState(p);
 ok(s0.tx==='……别看我，我没睡。','点一下播第 2 句');
 // ---- 等点时菜单按钮照常用：点「好感」能打开好感页，关掉后还在等点 ----
 await p.click('#mAff');await p.waitForTimeout(300);
 ok(await p.evaluate(()=>document.getElementById('affp').classList.contains('on')),'等点时点「好感」能打开好感页');
 await p.click('#affp [data-close]');await p.waitForTimeout(200);
 s0=await barState(p);
 ok(s0.tx==='……别看我，我没睡。'&&!(s0.chs&&s0.chs.on),'关掉好感页后还停在第 2 句等点，没自己往下播');
 await stageClick(p);await p.waitForTimeout(300); /* 再点一下：第 2 句播完，出选项 */
 ok(await p.evaluate(()=>document.getElementById('chs').classList.contains('on')),'点完最后一句才出选项');
 // ---- (c) 出选项时底栏常驻：菜单栏 + 输入行都在，选项层不盖住它们 ----
 // v28 新布局：菜单栏 display:grid（不是 flex）；#chs 是铺满全屏的遮罩（pointer-events:none），
 // 底栏 z-index 37 在选项层 36 之上——“不盖住底栏”靠层级+不吃点击保证，不再靠几何位置。
 s0=await barState(p);
 ok(s0.menu&&s0.menu.on&&(s0.menu.disp==='flex'||s0.menu.disp==='grid'),'出选项时菜单栏还在');
 ok(s0.free&&s0.free.on&&s0.free.disp==='flex','出选项时自由输入行还在');
 const zs=await p.evaluate(()=>{const q=s=>{const e=document.querySelector(s);if(!e)return null;const cs=getComputedStyle(e);return {pe:cs.pointerEvents,z:parseInt(cs.zIndex||'0',10)}};return {chs:q('#chs'),menu:q('#menu'),free:q('#aiFree')}});
 ok(zs.chs&&zs.chs.pe==='none'&&zs.menu&&zs.menu.z>zs.chs.z&&zs.free&&zs.free.z>zs.chs.z,'选项层不吃点击、底栏层级在选项层之上');
 await p.click('#mAff');await p.waitForTimeout(300);
 ok(await p.evaluate(()=>document.getElementById('affp').classList.contains('on')),'出选项时点菜单「好感」能打开好感页');
 await p.click('#affp [data-close]');await p.waitForTimeout(200);
 ok(await p.evaluate(()=>document.getElementById('chs').classList.contains('on')),'关掉好感页后选项还在');
 const m0=bodies.find(b=>!isOpening(b)).messages,sys=m0[0].content,usr=m0[m0.length-1].content;
 ok(sys.indexOf('switchSprite')>=0&&sys.indexOf('spr_cyjb_jul_shy')<0&&sys.indexOf('Healing1')>=0&&sys.indexOf('09_club_room')>=0,'请求的系统提示词含硬规则、音乐/背景目录（立绘不再列文件名）');
 ok(/【玩家】名字“小明”/.test(usr)&&/【开局】/.test(usr)&&/第 1 回合/.test(usr),'上下文含玩家名字、开局、回合');
 ok(await p.evaluate(()=>document.getElementById('chs').classList.contains('on')),'第 1 回合出了选项');
 ok(await p.evaluate(()=>document.getElementById('potionBtn').disabled===false),'出选项时药水按钮是亮的');
 // ---- 游戏内入口：点 ☰ 菜单 → 快捷菜单「立绘」能打开鉴赏阁，关掉后选项还在 ----
 await p.click('#mMore');await p.waitForTimeout(300);
 await p.click('#qm [data-q="mSpr"]');await p.waitForTimeout(300);
 ok(await p.evaluate(()=>document.getElementById('aiSprGal').classList.contains('on')),'游戏内菜单「立绘」能打开鉴赏阁');
 ok(await p.evaluate(()=>document.querySelectorAll('#aiSprTabs button').length===23),'游戏内打开的鉴赏阁分组也在');
 await p.click('#aiSprGal [data-close]');await p.waitForTimeout(200);
 ok(await p.evaluate(()=>document.getElementById('chs').classList.contains('on')),'关掉鉴赏阁后选项还在');
 // ---- 剧情记录记了工具调用：场景/立绘/好感都有名字和参数 ----
 const pl1=await p.evaluate(()=>JSON.parse(localStorage.getItem('xyl_ai_plot_log')||'null'));
 const t1=pl1&&pl1.turns.find(t=>t.turn===1&&(t.lines||[]).length);
 ok(t1&&t1.tools&&t1.tools.join(' ').indexOf('切换场景：02_classroom_sunset')>=0&&t1.tools.join(' ').indexOf('立绘：李佳瑜（hap）')>=0&&t1.tools.join(' ').indexOf('好感：常一江 +2')>=0,'剧情记录第 1 回合记了工具调用（切换场景/立绘/好感）');
 // ---- 谁说话谁亮：slotDim 按代号归一化，旁白/玩家说话时两边都亮 ----
 // （第 1 回合播完时左槽常一江、右槽李佳瑜；直接调桥接 dimSpeaker 逐项验）
 const dimRes=await p.evaluate(()=>{
  const out={};
  const B=window.XYL_AI;
  const dim=()=>({spr:document.getElementById('spr').classList.contains('dim'),npc:document.getElementById('npc').classList.contains('dim')});
  B.dimSpeaker('ljy');let d=dim();
  out.ljySpeaks=d.spr===true&&d.npc===false;
  B.dimSpeaker('李佳瑜');d=dim();
  out.ljyName=d.spr===true&&d.npc===false;
  B.dimSpeaker('C');d=dim();
  out.cyjSpeaks=d.spr===false&&d.npc===true;
  B.dimSpeaker('');d=dim();
  out.narration=d.spr===false&&d.npc===false;
  B.dimSpeaker('P');d=dim();
  out.playerSpeaks=d.spr===false&&d.npc===false;
  /* 性转版：槽位 id 是 zmyx 时，说话人传 zmy 也要认出是同一个人 */
  const cur=window.__dbg.cur();const savedR=cur.slots.r;
  cur.slots.r={id:'zmyx',e:'nrm'};
  B.dimSpeaker('zmy');d=dim();
  out.swappedSpeaks=d.spr===true&&d.npc===false;
  cur.slots.r=savedR;
  B.dimSpeaker('C'); /* 恢复成第 1 回合播完时的状态：常一江亮、李佳瑜暗 */
  return out;
 });
 Object.keys(dimRes).forEach(k=>ok(dimRes[k],'谁说话谁亮：'+k));
 // ---- 手机面板 + 章节卡：菜单入口与面板函数（游戏进行中测，结局后菜单会还给剧本模式） ----
 const panelRes=await p.evaluate(()=>{
  const out={};
  if(!window.AIS)return {noAIS:true};
  AIS.phoneMsgs=AIS.phoneMsgs||[];
  AIS.phoneMsgs.push({from:'ljy',text:'面板测试短信',turn:AIS.turn});
  document.getElementById('mPhone').click();
  out.phoneOpen=document.getElementById('aiPhone').classList.contains('on');
  out.phoneText=document.getElementById('aiPhoneList').textContent.indexOf('面板测试短信')>=0&&document.getElementById('aiPhoneList').textContent.indexOf('李佳瑜')>=0;
  document.querySelector('#aiPhone [data-close]').click();
  out.phoneClosed=!document.getElementById('aiPhone').classList.contains('on');
  aiChapterShow('测试章节',3);
  out.chapterOpen=document.getElementById('aiChapter').classList.contains('on');
  out.chapterText=document.getElementById('aiChapterTitle').textContent==='测试章节'&&document.getElementById('aiChapterNo').textContent==='第 3 章';
  document.getElementById('aiChapter').click();
  out.chapterClosed=!document.getElementById('aiChapter').classList.contains('on');
  return out;
 });
 Object.keys(panelRes).forEach(k=>ok(panelRes[k],'手机/章节面板：'+k));
 // ---- 立绘底部对齐：文件本身底边贴齐 + 舞台上立绘底边贴着对话框顶边（藏 4px 在框后） ----
 const align=await p.evaluate(async ()=>{
  const names=['spr_cyjb_sch_nrm','spr_cyjg_sch_nrm','spr_ljy_sch_nrm','spr_ljyx_sch_nrm','spr_zny_sch_nrm','spr_ctr_sch_nrm','spr_cyjb_cas_nrm'];
  const pads={};
  for(const n of names){
   const im=new Image();
   await new Promise((res2,rej)=>{im.onload=res2;im.onerror=rej;im.src='assets/sprites/'+n+'.webp'});
   const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;
   const g=c.getContext('2d');g.drawImage(im,0,0);
   const d=g.getImageData(0,0,c.width,c.height).data;
   let last=-1;
   for(let y=c.height-1;y>=0;y--){let any=false;for(let x=0;x<c.width;x++){if(d[(y*c.width+x)*4+3]>10){any=true;break}}if(any){last=y;break}}
   pads[n]=c.height-1-last;
  }
  const spr=document.getElementById('spr').getBoundingClientRect(),npc=document.getElementById('npc').getBoundingClientRect(),box=document.getElementById('box').getBoundingClientRect();
  return {pads,sprOverlap:spr.bottom-box.top,npcOverlap:npc.bottom-box.top};
 });
 ok(Object.values(align.pads).every(v=>v<=2),'立绘文件底边贴齐画布底（留白 ≤2px）：'+JSON.stringify(align.pads));
 ok(Math.abs(align.sprOverlap-4)<=2&&Math.abs(align.npcOverlap-4)<=2,'舞台上常一江/同学立绘底边贴着对话框顶边（藏进框后约 4px：spr '+Math.round(align.sprOverlap)+' npc '+Math.round(align.npcOverlap)+')');
 // ---- 药水面板：每个角色独立变性 ----
 await p.click('#potionBtn');await p.waitForTimeout(300);
 ok(await p.evaluate(()=>document.getElementById('aiPotion').classList.contains('on')),'点药水按钮打开药水面板');
 ok(await p.evaluate(()=>document.querySelectorAll('#aiPotionList .rwi').length===10),'药水面板列出 10 个角色（主角 + 常一江 + 8 位同学）');
 const potionRow=async nm=>{await p.evaluate(n=>{const rows=[...document.querySelectorAll('#aiPotionList .rwi')];const r=rows.find(x=>x.textContent.indexOf(n)===0);if(!r)throw new Error('no row '+n);r.click()},nm);await p.waitForTimeout(1700)}; /* 1500ms 冷却 */
 const potionState=async ()=>await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('xyl_ai_save')).state;const V=window.__dbg.V();return {swp:s.swp,sex:s.sex,vswp:V.swp,vsex:V.sex,events:s.events||[],genderLog:s.genderLog||[]}});
 await potionRow('李佳瑜');
 let ps=await potionState();
 ok(ps.swp.ljy===true&&ps.vswp.ljy===true,'点李佳瑜行：她变成男生（存档 + 引擎都记了）');
 await p.waitForFunction(()=>{const e=document.querySelector('#npc img.cur');return e&&/spr_ljyx_sch_hap/.test(e.getAttribute('src')||'')},null,{timeout:5000}).catch(()=>{});
 ok(await p.evaluate(()=>{const e=document.querySelector('#npc img.cur');return !e||/spr_ljyx_sch_hap/.test(e.getAttribute('src')||'')}),'李佳瑜变性后舞台上立刻换成性转版立绘');
 ok(await p.evaluate(()=>{const rows=[...document.querySelectorAll('#aiPotionList .rwi')];const r=rows.find(x=>x.textContent.indexOf('李佳瑜')===0);return r&&r.textContent.indexOf('现在：男')>=0}),'李佳瑜行显示现在是男生');
 await potionRow('李佳瑜');
 ps=await potionState();
 ok(ps.swp.ljy===false&&ps.vswp.ljy===false,'再点李佳瑜行：变回女生');
 await potionRow('张宁远');
 ps=await potionState();
 ok(ps.swp.zny===true&&ps.swp.ljy===false,'点张宁远行：他变成女生，李佳瑜不受影响（独立变性）');
 await potionRow('常一江');
 ps=await potionState();
 ok(ps.sex==='g'&&ps.vsex==='g','点常一江行：常一江变成女生');
 await potionRow('常一江');
 ps=await potionState();
 ok(ps.sex==='b'&&ps.vsex==='b','再点常一江行：常一江变回男生');
 ok(ps.events.some(e=>/张宁远喝下药水/.test(e.text||''))&&ps.events.some(e=>/常一江喝下药水/.test(e.text||'')),'药水变性记进了近期事件');
 ok(ps.genderLog.length===5&&ps.genderLog.filter(g=>g.id==='ljy').length===2&&ps.genderLog.filter(g=>g.id==='zny').length===1,'变性记进 genderLog（李佳瑜 2 次、张宁远 1 次、常一江 2 次）');
 /* 主角也能喝药水：先把主角请上右槽位，再点主角行变性 */
 await p.evaluate(()=>{const ctx={bridge:window.XYL_AI,state:window.AIS,turnNo:window.AIS.turn};callTool('switchSprite',{id:'player',expression:'hap',position:'right'},ctx)});
 await p.waitForTimeout(300);
 await potionRow('主角');
 ps=await potionState();
 ok(ps.swp.player===true&&ps.vswp.player===true,'点主角行：主角变成女生（存档 + 引擎都记了）');
 await p.waitForFunction(()=>{return [...document.querySelectorAll('img.cur')].some(e=>/spr_playerx_cas_hap/.test(e.getAttribute('src')||''))},null,{timeout:5000});
 ok(true,'主角喝药水后立绘解析到女版 spr_playerx_cas_hap');
 await potionRow('主角');
 ps=await potionState();
 ok(ps.swp.player===false&&ps.vswp.player===false,'再点主角行：主角变回男生');
 ok(ps.genderLog.length===7&&ps.genderLog.filter(g=>g.id==='player').length===2,'主角变性记进 genderLog（2 次），总数 7 次');
 /* 把舞台恢复原样：主角测试占了右槽位、顶掉了李佳瑜，后面回合（第 2/3 回合）还指望台上是常一江左、李佳瑜右 */
 await p.evaluate(()=>{const ctx={bridge:window.XYL_AI,state:window.AIS,turnNo:window.AIS.turn};callTool('switchSprite',{id:'ljy',expression:'hap',position:'right'},ctx)});
 ok(await p.evaluate(()=>{const s=window.AIS.slots||[];return s.some(x=>x.id==='cyj'&&x.side==='l')&&s.some(x=>x.id==='ljy'&&x.side==='r')&&!s.some(x=>x.id==='player')}),'舞台恢复：常一江左、李佳瑜右，主角已下台');
 await p.click('#aiPotion [data-close]');await p.waitForTimeout(300);
 const plP=await p.evaluate(()=>JSON.parse(localStorage.getItem('xyl_ai_plot_log')||'null'));
 ok(plP&&plP.turns.some(t=>t.event&&/李佳瑜喝下药水，变成了男（第 1 次）/.test(t.event))&&plP.turns.some(t=>t.event&&/李佳瑜喝下药水，变成了女（第 2 次）/.test(t.event)),'药水点击记进剧情记录（点了谁、变成什么性别、第几次变）');
 ok(await p.evaluate(()=>!document.getElementById('aiPotion').classList.contains('on')),'关掉药水面板后面板收起');
 ok(await p.evaluate(()=>{const b=document.getElementById('potionBtn');return b&&getComputedStyle(b).display!=='none'}),'关掉药水面板后药水按钮又出来了');
 // ---- 好感页八页签：常一江 + 七位同学；钉人：点钉钉到左上角，再点取消 ----
 await p.evaluate(()=>window.__dbg.openAff());await p.waitForTimeout(300);
 ok(await p.evaluate(()=>document.getElementById('affp').classList.contains('on')),'好感页能打开');
 ok(await p.evaluate(()=>[...document.querySelectorAll('#affTabs button[data-aff]')].map(b=>b.getAttribute('data-aff')).join(',')==='cyj,ljy,yxk,lxt,ctr,zny,zmy,zzy'),'好感页有八个页签（常一江+七位同学）');
 ok(await p.evaluate(()=>document.getElementById('affn').textContent==='2'&&document.getElementById('affSub').textContent.indexOf('常一江')>=0),'常一江页签显示好感 2');
 await p.evaluate(()=>document.querySelector('#affTabs button[data-aff="zny"]').click());await p.waitForTimeout(200);
 ok(await p.evaluate(()=>document.getElementById('affn').textContent==='0'&&document.getElementById('affSub').textContent.indexOf('张宁远')>=0&&document.getElementById('affl').textContent==='刚认识'),'张宁远页签显示好感 0、档位「刚认识」');
 await p.evaluate(()=>document.querySelector('#affTabs button[data-aff="ljy"]').click());await p.waitForTimeout(200);
 ok(await p.evaluate(()=>document.getElementById('affn').textContent==='2'&&document.getElementById('affSub').textContent.indexOf('李佳瑜')>=0),'李佳瑜页签显示好感 2（第 1 回合 +2 已同步）');
 ok(await p.evaluate(()=>/spr_ljy_sch_nrm/.test(document.getElementById('affi').getAttribute('src')||'')),'李佳瑜页签头像是新版李佳瑜立绘');
 ok(await p.evaluate(()=>document.getElementById('hudName').textContent==='常一江'),'没钉人时左上角默认显示常一江');
 await p.evaluate(()=>{const tab=[...document.querySelectorAll('#affTabs .aff-tab')].find(x=>x.querySelector('button[data-aff="ljy"]'));tab.querySelector('button.pin').click()});await p.waitForTimeout(200);
 ok(await p.evaluate(()=>document.getElementById('hudName').textContent==='李佳瑜'),'好感页点钉：左上角只显示被钉的李佳瑜');
 ok(await p.evaluate(()=>{const tab=[...document.querySelectorAll('#affTabs .aff-tab')].find(x=>x.querySelector('button[data-aff="ljy"]'));return tab.querySelector('button.pin').textContent==='📌'}),'被钉的人在好感页里标 📌');
 await p.click('#affp [data-close]');await p.waitForTimeout(200);
 const bg1=await p.evaluate(()=>window.XYL_DBG&&window.XYL_DBG.cur().bg);
 console.log('   背景',bg1);
 // ---- (b) 自动播放开着时，台词自己往下播，不用点 ----
 await p.evaluate(()=>window.XYL_AI.toggleAuto(true));
 await p.click('#chs button >> nth=0');
 await p.waitForFunction(()=>document.querySelector('#chs.on'),null,{timeout:15000});
 await p.waitForTimeout(300);
 ok(await p.evaluate(()=>document.getElementById('chs').classList.contains('on')),'自动播放开着：第 2 回合没点也自己播完出了选项');
 await p.evaluate(()=>window.XYL_AI.toggleAuto(false)); /* 关掉自动，后面回合恢复手动点 */
 const m1=turnBodies()[1].messages;
 ok(m1.length===4,'第 2 回合请求带 1 轮历史（system/user/assistant/user）：'+m1.length);
 const ha=JSON.parse(m1[2].content);
 ok(ha.actions&&ha.actions.length===5&&ha.memo==='常一江嘴硬不承认睡觉；李佳瑜来催作业'&&ha.scene==='黄昏教室','历史 assistant 消息含 actions/scene/memo');
 const u2=m1[3].content;
 ok(/【故事至今】[\s\S]*第1回合.*常一江嘴硬不承认睡觉/.test(u2),'【故事至今】含第 1 回合 memo');
 ok(/常一江 2 \/ 72/.test(u2)&&/李佳瑜/.test(u2),'好感与出场角色已更新');
 ok(/左常一江 irr（运动服）/.test(u2)&&/右李佳瑜 hap/.test(u2),'第 2 回合上下文按左右槽位列出在场立绘（左常一江/右李佳瑜）');
 ok(/【目标结局】[\s\S]*樱花再会/.test(u2),'第 2 回合上下文提醒当前目标结局：樱花再会（第 1 回合定的 ai_good）');
 ok(/张宁远：本来男，现在女，第1回合用药水变性（共变性1次）/.test(u2),'第 2 回合上下文的【性别状态】含张宁远的本来/现在性别与变性回合');
 ok(/李佳瑜：本来女，现在女/.test(u2),'第 2 回合上下文里李佳瑜变回女生（本来女，现在女）');
 ok(/近期事件[\s\S]*张宁远喝下药水/.test(u2),'第 2 回合上下文的【近期事件】含药水变性事件');
 ok(/近期事件[\s\S]*常一江喝下药水/.test(u2),'第 2 回合上下文的【近期事件】含常一江的药水变性事件（选选项时点的药水进了下一回合请求）');
 ok(/常一江：本来男，现在男，第1回合用药水变性（共变性2次）/.test(u2),'第 2 回合上下文的【性别状态】含常一江的药水变性次数（面板点了 2 次）');
 ok(/【上回合操作】[\s\S]*切换场景：02_classroom_sunset/.test(u2),'第 2 回合上下文的【上回合操作】含第 1 回合的工具调用');
 ok(/【药水点击】[\s\S]*一共被用了 7 次/.test(u2),'第 2 回合上下文的【药水点击】含药水点击次数（7 次）');
 // ---- AI 变性立刻反映在药水面板上（剧情里变性 → 面板同步；三条路同一套状态） ----
 await p.click('#potionBtn');await p.waitForTimeout(300);
 ok(await p.evaluate(()=>{const rows=[...document.querySelectorAll('#aiPotionList .rwi')];const r=rows.find(x=>x.textContent.indexOf('李佳瑜')===0);return r&&r.textContent.indexOf('现在：男')>=0&&r.textContent.indexOf('已变性 3 次')>=0}),'AI 在剧情里让李佳瑜变性后，药水面板立刻同步（现在：男，已变性 3 次）');
 ok(await p.evaluate(()=>{const rows=[...document.querySelectorAll('#aiPotionList .rwi')];const r=rows.find(x=>x.textContent.indexOf('张宁远')===0);return r&&r.textContent.indexOf('现在：女')>=0&&r.textContent.indexOf('已变性 1 次')>=0}),'张宁远的面板行仍是面板点出来的状态（现在：女，已变性 1 次）');
 ok(await p.evaluate(()=>{const rows=[...document.querySelectorAll('#aiPotionList .rwi')];const r=rows.find(x=>x.textContent.indexOf('常一江')===0);return r&&r.textContent.indexOf('现在：男')>=0&&r.textContent.indexOf('已变性 2 次')>=0}),'常一江的面板行仍是面板点出来的状态（现在：男，已变性 2 次）');
 await p.click('#aiPotion [data-close]');await p.waitForTimeout(200);
 await p.click('#chs button >> nth=0');
 await p.waitForTimeout(400); /* 第 3 回合接口故意慢 1.2 秒：这会儿正在生成剧情 */
 let sg=await barState(p);
 ok(sg.tx==='AI 正在写剧情…'&&sg.menu&&sg.menu.on&&sg.free&&sg.free.on,'生成剧情时底栏常驻：菜单栏 + 输入行都在');
 // ---- 药水门禁：生成剧情时药水按钮是灰的，调 aiPotion / 点药水面板都没反应 ----
 ok(await p.evaluate(()=>document.getElementById('potionBtn').disabled===true),'生成剧情时药水按钮是灰的');
 ok(await p.evaluate(()=>{const before=window.AIS.genderLog.length;aiPotion();aiPotionOpen();return window.AIS.genderLog.length===before&&!document.getElementById('aiPotion').classList.contains('on')}),'生成中调 aiPotion / 点药水面板都没反应（genderLog 不多、面板打不开）');
 // ---- 台词级 actions + 快进：第 2 条先换李佳瑜表情再说话，第 3 条先换场景再说旁白 ----
 await p.waitForFunction(()=>document.getElementById('tx').textContent==='……周六见。',null,{timeout:15000});
 // 快进是真加速不是跳过：点快进后台词逐句加速出现，不用再点；再点一次取消，停在原地等点
 await p.click('#mSkip');
 await p.waitForTimeout(250);
 ok(!await p.evaluate(()=>document.getElementById('chs').classList.contains('on')),'快进不是瞬间跳过：250ms 后还没出选项，台词还在逐句播');
 await p.click('#mSkip'); /* 再点一次取消快进 */
 await p.waitForTimeout(1500);
 let ffTx=await p.evaluate(()=>document.getElementById('tx').textContent);
 ok(!await p.evaluate(()=>document.getElementById('chs').classList.contains('on'))&&(ffTx==='排练见，别迟到。'||ffTx.indexOf('夕阳把影子拉得很长')>=0),'取消快进后停在原地等点，不会自己往下播到选项');
 await p.click('#mSkip'); /* 再开快进：剩下的台词自己播完出选项 */
 await p.waitForFunction(()=>document.getElementById('chs').classList.contains('on'),null,{timeout:15000});
 ok(await p.evaluate(()=>document.getElementById('tx').textContent.indexOf('夕阳把影子拉得很长')>=0),'快进时台词逐句播完才出选项（最后一句是天台旁白）');
 ok(await p.evaluate(()=>{const c=window.__dbg&&window.__dbg.cur();return c&&c.slots&&c.slots.r&&c.slots.r.id==='ljy'&&c.slots.r.e==='hap'}),'第 2 条台词播出时，右槽位李佳瑜的立绘换成 hap（台词级 switchSprite 已执行）');
 await p.waitForFunction(()=>{const e=document.querySelector('#npc img.cur');return e&&/spr_ljyx_sch_hap/.test(e.getAttribute('src')||'')},null,{timeout:5000}).catch(()=>{});
 ok(await p.evaluate(()=>{const e=document.querySelector('#npc img.cur');return !e||/spr_ljyx_sch_hap/.test(e.getAttribute('src')||'')}),'画面上显示的是性转版李佳瑜 hap');
 ok(await p.evaluate(()=>window.__dbg&&window.__dbg.cur().bg)==='04_school_rooftop','第 3 条台词播出时，背景换成天台（台词级 switchScene 已执行）');
 await p.waitForTimeout(300);
 const st2=await p.evaluate(()=>JSON.parse(localStorage.getItem('xyl_ai_save')).state);
 const cyjSlot2=(st2.slots||[]).find(s=>s.id==='cyj');
 ok(cyjSlot2&&cyjSlot2.o==='jul'&&cyjSlot2.e==='shy','常一江换成朱丽叶戏服 shy（左槽位）');
 ok(st2.swp&&st2.swp.ljy===true,'李佳瑜性转状态已记录');
 ok(st2.aff&&st2.aff.cyj===5,'第 3 回合后常一江好感 5（2+3）');
 ok(st2.endingPlan==='ai_friend','第 3 回合把目标结局改成 ai_friend（并肩同行）');
 const pl2=await p.evaluate(()=>JSON.parse(localStorage.getItem('xyl_ai_plot_log')||'null'));
 const t3=pl2&&pl2.turns.find(t=>t.turn===3&&(t.lines||[]).length);
 ok(t3&&t3.changes.join(' ').indexOf('目标结局：樱花再会 → 并肩同行')>=0,'剧情记录第 3 回合记了目标结局改动（樱花再会 → 并肩同行）');
 ok(st2.memos.length===10&&st2.memos.some(function(m){return m.m==='玩家答应周六去戏剧社排练'&&/你明明睡了/.test(m.a||'')}),'memos 已累积 10 条（3 回合 + 7 条药水变性），且记着玩家当时的选择');
 const cyImg=await p.evaluate(()=>{const e=document.querySelector('#spr img.cur');return e?e.getAttribute('src'):null});
 console.log('   常一江当前图',cyImg);
 ok(!cyImg||/spr_cyjb_jul_shy/.test(cyImg),'画面上显示的是 jul_shy');
 const npImg=await p.evaluate(()=>{const e=document.querySelector('#npc img.cur');return e?e.getAttribute('src'):null});
 console.log('   同学当前图',npImg);
 ok(!npImg||/spr_ljyx_sch_hap/.test(npImg),'画面上显示的是性转版李佳瑜 hap（第 2 条台词的 switchSprite）');
 // ---- 续档：刷新后继续，立绘/性转应恢复，请求应带 memo ----
 await p.reload();await p.waitForTimeout(500);await p.click('#bNew');await p.waitForTimeout(200);
 const v2=await p.evaluate(()=>[...document.querySelectorAll('.scr.on')].map(e=>e.id));if(v2.indexOf('setup')>=0){await p.click('#sGo');await p.waitForTimeout(200)}
 await p.click('#aiContinue');await p.waitForTimeout(800);
 const V=await p.evaluate(()=>window.__dbg.V());
 ok(V.cd==='jul'&&V.swp&&V.swp.ljy===true,'续档恢复 V.cd 与 V.swp：'+JSON.stringify({cd:V.cd,swp:V.swp}));
 // ---- 续档走 #bCont 直达：标题要拿掉，药水按钮要亮着，面板读到的状态要对（标题盖住舞台的 bug 回归） ----
 await p.reload();await p.waitForTimeout(500);
 await p.click('#bCont');await p.waitForTimeout(1500);
 ok(await p.evaluate(()=>!document.getElementById('title').classList.contains('on')),'#bCont 续档后标题拿掉了（不盖舞台）');
 ok(await p.evaluate(()=>{const b=document.getElementById('potionBtn');return b&&getComputedStyle(b).display!=='none'}),'#bCont 续档后药水按钮可见');
 ok((await advanceTurn(p))==='chs','#bCont 续档后重播的台词点得动，点完出了选项');
 ok(await p.evaluate(()=>document.getElementById('potionBtn').disabled===false),'#bCont 续档后出选项时药水按钮是亮的');
 await p.click('#potionBtn');await p.waitForTimeout(300);
 ok(await p.evaluate(()=>{const rows=[...document.querySelectorAll('#aiPotionList .rwi')];const r=rows.find(x=>x.textContent.indexOf('李佳瑜')===0);return r&&r.textContent.indexOf('现在：男')>=0&&r.textContent.indexOf('已变性 3 次')>=0}),'#bCont 续档后药水面板读到的李佳瑜状态仍对（现在：男，已变性 3 次）');
 await p.click('#aiPotion [data-close]');await p.waitForTimeout(200);
 // ---- 回溯 1 回合：回合/好感/场景还原，作废回合标 undone ----
 ok(await p.evaluate(()=>!!document.getElementById('mRw').onclick),'菜单「回溯」按钮已接线');
 await p.keyboard.press('r');await p.waitForTimeout(300);
 ok(await p.evaluate(()=>document.getElementById('rw').classList.contains('on')),'按 R 能打开回溯面板');
 await p.click('#aiBackOne');
 await p.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('xyl_ai_save')||'null');return s&&s.state.turn===2},{timeout:5000}).catch(()=>{});
 const stB=await p.evaluate(()=>JSON.parse(localStorage.getItem('xyl_ai_save')).state);
 ok(stB.turn===2&&stB.aff.cyj===2&&stB.scene==='黄昏教室','回溯 1 回合：回合=2、好感=2、场景=黄昏教室');
 ok(stB.endingPlan==='ai_good','回溯后目标结局跟着快照回到 ai_good（第 3 回合改成的 ai_friend 已作废）');
 const plB=await p.evaluate(()=>JSON.parse(localStorage.getItem('xyl_ai_plot_log')||'null'));
 ok(plB&&plB.turns.some(t=>t.turn===3&&t.undone===true),'剧情记录里第 3 回合标了 undone');
 // ---- 回溯后继续：下一回合上下文不含作废回合，含回溯提示 ----
 // 快进只管一回合：回溯后重播的回合要恢复等点击，不能接着快进
 await p.waitForFunction(()=>document.getElementById('tx').textContent==='周六记得来排练！',null,{timeout:15000});
 await p.waitForTimeout(1500);
 ok(await p.evaluate(()=>document.getElementById('tx').textContent==='周六记得来排练！')&&!await p.evaluate(()=>document.getElementById('chs').classList.contains('on')),'快进结束后下一回合恢复等点击：1.5 秒不点还停在第 1 句');
 ok((await advanceTurn(p))==='chs','回溯后第 2 回合的台词点完出了选项');
 await p.click('#chs button >> nth=0');
 ok((await advanceTurn(p))==='chs','回溯后新回合点完台词出了选项');
 await p.waitForTimeout(300);
 ok(turnBodies().length===4,'回溯后又发出 1 次请求');
 ok(JSON.stringify(turnBodies()[3]).indexOf('约好周六见')<0,'回溯后新请求的上下文里没有作废的第 3 回合 memo');
 ok(/回溯/.test(turnBodies()[3].messages[turnBodies()[3].messages.length-1].content),'回溯后新请求的上下文含回溯提示');
 // ---- 道具：giveItem 进背包 + 配图，道具面板能看到；台词级 giveItem 也进背包 ----
 const stI=await p.evaluate(()=>JSON.parse(localStorage.getItem('xyl_ai_save')).state);
 ok(stI.items&&stI.items.length===4&&stI.items[0].name==='一杯热豆浆'&&stI.items[1].name==='一颗定心丸'&&stI.items[2].name==='一张小纸条'&&stI.items[3].name==='一颗水果糖','开局背包是空的（药水不在背包里），回合级给的豆浆/定心丸/小纸条 + 台词级给的水果糖都进了背包（共 4 件）');
 ok(stI.items[0].imageUrl==='https://mock.test/img-soy.png','道具图用图片 API 生成并记在道具上');
 ok(stI.items[3].givenAt===3,'台词级给的水果糖记在正在打的回合（第 3 回合，不是第 4 回合）');
 const plI=await p.evaluate(()=>JSON.parse(localStorage.getItem('xyl_ai_plot_log')||'null'));
 const lastPl=plI.turns[plI.turns.length-1];
 ok(lastPl.changes.join(' ').indexOf('获得道具：一杯热豆浆')>=0&&lastPl.changes.join(' ').indexOf('获得道具：一颗水果糖')>=0,'剧情记录里回合级和台词级的给道具都有');
 ok(lastPl.changes.join(' ').indexOf('立绘：常一江（hap）')>=0,'剧情记录里立绘变化有名字和表情（不是 undefined）');
 await p.evaluate(()=>document.getElementById('aiItemsBtn').click());await p.waitForTimeout(300);
 ok(await p.evaluate(()=>document.getElementById('aiItems').classList.contains('on')&&document.getElementById('aiItemsList').textContent.indexOf('一杯热豆浆')>=0&&document.getElementById('aiItemsList').textContent.indexOf('神秘小药水')<0),'道具面板打开并显示豆浆，背包里没有神秘小药水');
 await p.click('#aiItems [data-close]');await p.waitForTimeout(200);
 // 药水面板：出选项时点药水按钮打开面板，点常一江那行就变性，再点变回来（背包里不再有药水）
 await p.evaluate(()=>document.getElementById('potionBtn').click());await p.waitForTimeout(300);
 ok(await p.evaluate(()=>document.getElementById('aiPotion').classList.contains('on')),'药水面板能打开');
 const potionDrink=async ()=>{await p.evaluate(()=>{const rows=[...document.querySelectorAll('#aiPotionList .rwi')];const r=rows.find(x=>x.textContent.indexOf('常一江')===0);if(!r)throw new Error('no cyj row');r.click()});await p.waitForTimeout(1700)}; /* 1500ms 冷却 */
 await potionDrink();
 let pb=await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('xyl_ai_save')).state;return {sex:s.sex,log:s.genderLog||[]}});
 ok(pb.sex==='g'&&pb.log.some(g=>g.id==='cyj'&&g.via==='药水'&&g.to==='女'),'药水面板点常一江：常一江变成女生，记进 genderLog（via 药水）');
 await p.waitForFunction(()=>{const e=document.querySelector('#spr img.cur')||document.querySelector('#npc img.cur');return e&&/spr_cyjg_cas/.test(e.getAttribute('src')||'')},null,{timeout:5000});
 ok(true,'常一江喝药水后立绘解析到旧女版 spr_cyjg_cas_*');
 await potionDrink();
 pb=await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('xyl_ai_save')).state;return {sex:s.sex,log:s.genderLog||[]}});
 ok(pb.sex==='b','药水面板再喝一次变回男生');
 await p.waitForFunction(()=>{const e=document.querySelector('#spr img.cur')||document.querySelector('#npc img.cur');return e&&/spr_cyjb_cas/.test(e.getAttribute('src')||'')},null,{timeout:5000});
 ok(true,'常一江变回男生后立绘解析回男版 spr_cyjb_cas_*');
 await p.click('#aiPotion [data-close]');await p.waitForTimeout(200);
 // ---- 下一回合上下文列出已有道具；CG 生成失败不卡回合 ----
 await p.click('#chs button >> nth=0');
 ok((await advanceTurn(p))==='chs','第 5 回合点完台词出了选项');
 await p.waitForTimeout(300);
 ok(/一杯热豆浆/.test(turnBodies()[4].messages[turnBodies()[4].messages.length-1].content)&&/一颗定心丸/.test(turnBodies()[4].messages[turnBodies()[4].messages.length-1].content)&&/一张小纸条/.test(turnBodies()[4].messages[turnBodies()[4].messages.length-1].content)&&/一颗水果糖/.test(turnBodies()[4].messages[turnBodies()[4].messages.length-1].content),'下一回合上下文列出背包里的四件道具（豆浆 + 定心丸 + 小纸条 + 水果糖）');
 ok(imgCalls===2,'图片接口被调了 2 次（道具图成功 + CG 失败）');
 const plC=await p.evaluate(()=>JSON.parse(localStorage.getItem('xyl_ai_plot_log')||'null'));
 const lastTurn=plC.turns[plC.turns.length-1];
 ok(lastTurn.cgFail===true,'CG 生成失败记在剧情记录里（cgFail）');
 ok(await p.evaluate(()=>document.getElementById('chs').classList.contains('on')),'CG 失败后回合照常出了选项（没卡住）');
 ok(await p.evaluate(()=>document.getElementById('toast').textContent.indexOf('生成失败')<0),'CG 失败没有弹窗');
 // ---- 天气时间：雨天回合调了 setWeather，画面有雨丝 + 黄昏滤镜，存档/上下文/剧情记录都记了 ----
 ok(await p.evaluate(()=>{const w=document.getElementById('wx');if(!w)return false;const n=w.querySelectorAll('i.wxr').length;return n>=30&&n<=60}),'下雨时画面上有雨丝粒子（30~60 条，低端机减半）');
 ok(await p.evaluate(()=>{const t=document.getElementById('wt');return t&&getComputedStyle(t).backgroundColor.indexOf('255, 140, 60')>=0}),'黄昏滤镜盖在画面上（暖色）');
 ok(await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('xyl_ai_save')).state;return s.weather==='rain'&&s.time==='sunset'}),'天气时间存进存档（rain/sunset）');
 ok(await p.evaluate(()=>{const c=AI_ENGINE.buildAiContext(AIS,'x');return c.indexOf('【天气时间】')>=0&&c.indexOf('下雨')>=0&&c.indexOf('黄昏')>=0}),'上下文含【天气时间】下雨·黄昏');
 const plW=await p.evaluate(()=>JSON.parse(localStorage.getItem('xyl_ai_plot_log')||'null'));
 const lastW=plW.turns[plW.turns.length-1];
 ok(lastW.changes.join(' ').indexOf('天气：晴朗 → 下雨')>=0&&lastW.changes.join(' ').indexOf('时间：正午 → 黄昏')>=0,'剧情记录第 5 回合记了天气时间变化（晴朗→下雨、正午→黄昏）');
 ok(lastW.tools.join(' ').indexOf('天气：下雨 · 黄昏')>=0,'剧情记录第 5 回合的工具调用里有天气（下雨·黄昏）');
 // ---- 便服 cas：常一江换上米色卫衣旧画，画面与存档一致 ----
 const stC=await p.evaluate(()=>JSON.parse(localStorage.getItem('xyl_ai_save')).state);
 const _cySlotC=(stC.slots||[]).find(s=>s.id==='cyj');
 ok(_cySlotC&&_cySlotC.o==='cas','常一江换上便服 cas（slots 里的 outfit 是 cas）');
 const cyImgC=await p.evaluate(()=>{const e=document.querySelector('#spr img.cur');return e?e.getAttribute('src'):null});
 ok(!cyImgC||/spr_cyjb_cas_hap/.test(cyImgC),'画面上显示的是便服 cas_hap');
 // ---- 从剧情记录跳回第 2 回合：道具消失，上下文里也没有豆浆了 ----
 await p.keyboard.press('l');await p.waitForTimeout(300);
 ok(await p.evaluate(()=>document.getElementById('aiPlotLog').classList.contains('on')),'按 L 能打开剧情记录');
 const jumpBtns=await p.evaluate(()=>[...document.querySelectorAll('#aiPlotList .ai-plot-turn .dbtn')].length);
 ok(jumpBtns>=2,'剧情记录里每回合都有「回到这一回合」按钮（'+jumpBtns+' 个）');
 await p.evaluate(()=>{const divs=[...document.querySelectorAll('#aiPlotList .ai-plot-turn')];const d=divs.find(x=>{const h=x.querySelector('.ph');return h&&h.textContent.indexOf('第 2 回合')===0&&x.textContent.indexOf('你选了')>=0});if(!d)throw new Error('no turn-2 row');d.querySelector('.dbtn').click()});
 await p.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('xyl_ai_save')||'null');return s&&s.state.turn===2},{timeout:5000}).catch(()=>{});
 const stB2=await p.evaluate(()=>JSON.parse(localStorage.getItem('xyl_ai_save')).state);
 ok(stB2.turn===2&&stB2.items&&stB2.items.length===0,'回溯到道具出现之前，背包是空的（开局不再有药水）');
 ok(stB2.weather==='clear'&&stB2.time==='noon','回溯到第 2 回合：天气时间跟着快照回到晴朗·正午');
 ok(await p.evaluate(()=>document.getElementById('wx').children.length===0&&document.getElementById('wt').className==='wt-noon'),'回溯后雨丝粒子层清掉、时间滤镜回到正午');
 ok((await advanceTurn(p))==='chs','跳回第 2 回合的台词点完出了选项');
 await p.click('#chs button >> nth=0');
 const advEnd=await advanceTurn(p);
 ok(advEnd==='chs'||advEnd==='end','回溯后新回合播完（出了选项或结局卡片）');
 await p.waitForTimeout(300);
 ok(turnBodies().length===6,'回溯后又发出 1 次请求');
 ok(turnBodies()[5].messages[turnBodies()[5].messages.length-1].content.indexOf('【天气时间】天气晴朗，时间正午')>=0,'回溯后新请求的上下文里天气时间是晴朗·正午（雨天那回合已作废）');
 ok(turnBodies()[5].messages[turnBodies()[5].messages.length-1].content.indexOf('一杯热豆浆')<0&&turnBodies()[5].messages[turnBodies()[5].messages.length-1].content.indexOf('一颗水果糖')<0,'回溯后新请求的上下文里没有已作废的豆浆和水果糖');
 // ---- 结局 + 继续这个故事 ----
 ok(await p.evaluate(()=>document.getElementById('endc').classList.contains('on')),'打出 AI 结局，结局卡片出现');
 await p.click('#eCont');await sleep(1500);
 ok(turnBodies().length===7,'点「继续这个故事」后又发出 1 次请求');
 ok(/已打过结局/.test(turnBodies()[6].messages[turnBodies()[6].messages.length-1].content),'后日谈请求的上下文含“已打过结局”');
 // ---- 16 句上限与提示词内容（浏览器里直接调 AI_ENGINE） ----
 const parseRes=await p.evaluate(()=>{
  const mk=n=>{const a=[];for(let i=1;i<=n;i++)a.push({kind:'speak',speaker:'C',text:'第'+i+'句。',done:true});return a};
  const p7=AI_ENGINE.parseTurn(JSON.stringify({lines:mk(7),actions:[],options:[],scene:'x',memo:'m'}));
  const p17=AI_ENGINE.parseTurn(JSON.stringify({lines:mk(17),actions:[],options:[],scene:'x',memo:'m'}));
  const sys=AI_ENGINE.buildSystemPrompt();
  return {n7:p7.turn.lines.length,n17:p17.turn.lines.length,last17:p17.turn.lines[15].text,warns:(p17.warns||[]).join('|'),
   sysHas16:/一回合最多 16 句台词/.test(sys),sysHasLineAct:/台词里也可以插 actions/.test(sys),
   sysHasGender:/变性不是换皮/.test(sys)&&/变性次数越多越习惯/.test(sys),sysHasGiveItem:/giveItem 随时能用/.test(sys),
   sysHasWeather:/- setWeather\(/.test(sys)&&/天气时间要跟着剧情和场景走/.test(sys)&&/同一回合最多调一次/.test(sys)&&/室内别突然下雨/.test(sys)};
 });
 ok(parseRes.n7===7,'浏览器里 7 句不截断');
 ok(parseRes.n17===16&&parseRes.last17==='第17句。'&&/超过 16 句/.test(parseRes.warns),'浏览器里 17 句截断到 16 句且保留最后一句');
 ok(parseRes.sysHas16&&parseRes.sysHasLineAct&&parseRes.sysHasGender&&parseRes.sysHasGiveItem&&parseRes.sysHasWeather,'系统提示词含 16 句上限、台词级 actions、性别差异/次数、giveItem 随时用、setWeather 天气时间规则');
 // ---- 全部 AI 工具在浏览器里可用 ----
 const toolRes=await p.evaluate(()=>{
  const calls=[];const achStore={};
  const ctx={bridge:{getV:()=>({sex:'b',cd:'',swp:{}}),setBg:(x)=>calls.push(['bg',x]),playBgm:(x)=>calls.push(['bgm',x]),setWeather:(w,t)=>calls.push(['wx',w,t]),setSprite:(id,e,s,o)=>calls.push(['setSprite',id,e,s,o]),hideSprite:(side)=>calls.push(['hideSprite',side]),setCloseUp:(on)=>calls.push(['closeUp',on]),sfx:(n)=>calls.push(['sfx',n]),fx:(n)=>calls.push(['fx',n]),setAff:()=>{}},state:{sex:'b',cy:{on:false,o:'sch',e:'nrm'},np:{on:false},aff:{},swp:{},items:[],turn:1,met:{ljy:1}},turnNo:10,onAffection:()=>{},onItem:()=>{},onItemShow:()=>{},showCG:()=>{},endGame:()=>{},onPhoneMessage:(m)=>calls.push(['phone',m.from,m.text]),onChapter:(t,n)=>calls.push(['chapter',t,n]),unlockAchievement:(id)=>{if(achStore[id])return {ok:true,already:true};achStore[id]=1;return {ok:true,already:false}}};
  const out={};
  out.speak=callTool('speak',{speaker:'C',dialogue:'hi'},ctx).ok;
  out.narrate=callTool('narrate',{text:'风。'},ctx).ok;
  out.switchScene=callTool('switchScene',{background:'04_school_rooftop'},ctx).ok;
  out.switchMusic=callTool('switchMusic',{bgm:'Healing1'},ctx).ok;
  out.switchSprite=callTool('switchSprite',{id:'cyj',expression:'hap'},ctx).ok;
  out.switchSpriteCas=callTool('switchSprite',{id:'cyj',expression:'hap',outfit:'cas'},ctx).ok&&calls.some(c=>c[0]==='setSprite'&&c[1]==='cyj'&&c[4]==='cas');
  out.switchSpriteCas2=callTool('switchSprite',{id:'cyj',expression:'sur',outfit:'cas2'},ctx).ok&&calls.some(c=>c[0]==='setSprite'&&c[1]==='cyj'&&c[4]==='cas2');
  out.switchSpriteLjySwap=callTool('switchSprite',{id:'ljy',expression:'cry',swapped:true},ctx).ok&&ctx.state.swp.ljy===true;
  out.addAffectionLjy=callTool('addAffection',{id:'ljy',delta:3},ctx).ok&&ctx.state.aff.ljy===3;
  out.addAffectionZny=callTool('addAffection',{id:'zny',delta:-2},ctx).ok&&ctx.state.aff.zny===-2;
  out.hideSprite=callTool('hideSprite',{id:'cyj'},ctx).ok;
  out.addAffection=callTool('addAffection',{id:'cyj',delta:1},ctx).ok;
  out.giveOptions=callTool('giveOptions',{options:['a','b']},ctx).ok;
  out.giveItem=callTool('giveItem',{name:'豆浆',desc:'热的'},ctx).ok&&ctx.state.items.length===1;
  out.showItem=callTool('showItem',{name:'豆浆'},ctx).ok;
  out.generateCG=callTool('generateCG',{prompt:'画',moment:'m'},ctx).ok;
  out.showCG=callTool('showCG',{nameOrUrl:'cg_umbrella'},ctx).ok;
  out.endGame=callTool('endGame',{endingId:'ai_good',epilogue:'好'},ctx).ok;
  out.setWeather=callTool('setWeather',{weather:'rain',time:'sunset'},ctx).ok&&ctx.state.weather==='rain'&&ctx.state.time==='sunset'&&calls.some(c=>c[0]==='wx'&&c[1]==='rain'&&c[2]==='sunset');
  out.setWeatherKeep=callTool('setWeather',{weather:'snow'},ctx).ok&&ctx.state.weather==='snow'&&ctx.state.time==='sunset';
  out.setWeatherSame=(()=>{const n=calls.length;const r=callTool('setWeather',{weather:'snow',time:'sunset'},ctx);return r.ok&&r.unchanged===true&&calls.length===n})();
  out.setWeatherBad=(()=>{const r=callTool('setWeather',{weather:'storm',time:'noon'},ctx);return r.ok&&!!r.warn&&ctx.state.weather==='snow'&&ctx.state.time==='noon'})();
  out.setWeatherNone=callTool('setWeather',{weather:'none'},ctx).ok&&ctx.state.weather==='none'&&calls.some(c=>c[0]==='wx'&&c[1]==='none');
  /* 六个新工具（浏览器里直接调 callTool） */
  out.sendPhoneMessage=callTool('sendPhoneMessage',{from:'ljy',text:'周六排练别迟到。'},ctx).ok&&ctx.state.phoneMsgs.length===1&&calls.some(c=>c[0]==='phone'&&c[1]==='ljy'&&c[2]==='周六排练别迟到。');
  out.sendPhoneMessageAgain=!callTool('sendPhoneMessage',{from:'ljy',text:'第二条'},ctx).ok;
  out.setRelationship=callTool('setRelationship',{id:'ljy',stage:'朋友'},ctx).ok&&ctx.state.rel.ljy==='朋友';
  out.setRelationshipSkip=!callTool('setRelationship',{id:'ljy',stage:'恋人'},ctx).ok;
  out.setAffectionCap=callTool('setAffectionCap',{id:'ljy',cap:60},ctx).ok&&ctx.state.affCap.ljy===60;
  out.closeUp=callTool('closeUp',{on:true},ctx).ok&&ctx.state.closeUp===true&&calls.some(c=>c[0]==='closeUp'&&c[1]===true);
  out.closeUpOff=callTool('closeUp',{on:false},ctx).ok&&ctx.state.closeUp===false;
  var _chR=callTool('showChapter',{title:'樱花与旧吉他'},ctx);
  out.showChapter=_chR.ok&&_chR.chapter===1&&ctx.state.chapters.length===1&&ctx.state.chapters[0].title==='樱花与旧吉他'&&calls.some(c=>c[0]==='chapter'&&c[1]==='樱花与旧吉他'&&c[2]===1);
  out.unlockAchievement=callTool('unlockAchievement',{id:'ai_first'},ctx).ok&&ctx.state.aiAchLastTurn===10;
  out.unlockAchievementAgain=!callTool('unlockAchievement',{id:'ai_10'},ctx).ok;
  /* playSound / playEffect / setPromise / cancelPromise（浏览器里直接调 callTool） */
  out.playSound=callTool('playSound',{name:'bell'},ctx).ok&&calls.some(c=>c[0]==='sfx'&&c[1]==='bell');
  out.playSoundAgain=callTool('playSound',{name:'rain'},ctx).ok;
  out.playSoundThird=!callTool('playSound',{name:'heart'},ctx).ok;
  out.playSoundBad=!callTool('playSound',{name:'boom'},ctx).ok;
  out.playEffect=callTool('playEffect',{name:'shake'},ctx).ok&&calls.some(c=>c[0]==='fx'&&c[1]==='shake');
  out.playEffectBw=callTool('playEffect',{name:'bw'},ctx).ok&&calls.some(c=>c[0]==='fx'&&c[1]==='bw');
  out.playEffectThird=!callTool('playEffect',{name:'pulse'},ctx).ok;
  const ctx2={bridge:ctx.bridge,state:{sex:'b',slots:[],aff:{},swp:{},promises:[]},turnNo:10};
  out.playEffectBwoff=callTool('playEffect',{name:'bwoff'},ctx2).ok&&calls.some(c=>c[0]==='fx'&&c[1]==='bwoff');
  out.playEffectBad=!callTool('playEffect',{name:'sparkle'},ctx2).ok;
  const _prR=callTool('setPromise',{who:'ljy',what:'周六排练',when:'周六下午'},ctx);
  out.setPromise=_prR.ok&&!!_prR.id&&ctx.state.promises.length===1&&ctx.state.promises[0].done===false;
  out.setPromiseDup=!callTool('setPromise',{who:'ljy',what:'周六排练',when:'周六下午'},ctx).ok;
  out.setPromiseBad=!callTool('setPromise',{who:'zzy',what:'睡觉',when:'明天'},ctx).ok;
  out.cancelPromiseNope=!callTool('cancelPromise',{id:'pr_nope'},ctx).ok;
  out.cancelPromise=(()=>{const r=callTool('cancelPromise',{id:_prR.id,done:true},ctx);return r.ok&&r.done===true&&ctx.state.promises[0].done===true})();
  return out;
 });
 Object.keys(toolRes).forEach(k=>ok(toolRes[k],'工具可用：'+k));
 // ---- 约定系统：真游戏里立约/取消/存档/上下文/面板 ----
 const prRes=await p.evaluate(()=>{
  const out={};
  const ctx={bridge:{},state:window.AIS,turnNo:(window.AIS.turn||0)+1};
  const r1=callTool('setPromise',{who:'ljy',what:'周六下午一起去小礼堂排练',when:'周六下午'},ctx);
  out.setPromise=r1.ok&&!!r1.id;
  out.dup=!callTool('setPromise',{who:'ljy',what:'周六下午一起去小礼堂排练',when:'周六下午'},ctx).ok;
  let okFill=true;
  ['约2','约3','约4','约5'].forEach(function(w){const rr=callTool('setPromise',{who:'ljy',what:w,when:'下周'},ctx);if(!rr.ok)okFill=false});
  out.fill5=okFill&&window.AIS.promises.filter(function(pp){return pp.done===false}).length===5;
  out.over5=!callTool('setPromise',{who:'ljy',what:'约6',when:'下周'},ctx).ok;
  out.cancel=(()=>{const r=callTool('cancelPromise',{id:r1.id,done:true},ctx);return r.ok&&r.done===true})();
  aiSave();
  const saved=JSON.parse(localStorage.getItem('xyl_ai_save')||'{}');
  out.saved=!!(saved.state&&saved.state.promises&&saved.state.promises.some(function(pp){return pp.id===r1.id&&pp.done===true}));
  const c=AI_ENGINE.buildAiContext(window.AIS,'x');
  out.ctxHas=c.indexOf('【约定】')>=0&&c.indexOf('约2')>=0&&c.indexOf('周六下午一起去小礼堂排练')<0;
  aiPromiseOpen();
  out.panel=document.getElementById('aiPromise').classList.contains('on')&&document.querySelectorAll('#aiPromiseList .ph-msg').length===4;
  document.getElementById('aiPromise').classList.remove('on');
  return out;
 });
 Object.keys(prRes).forEach(k=>ok(prRes[k],'约定系统：'+k));
 // ---- CG 去重 + 常一江剧情喝药水（浏览器里直接调 AI_ENGINE / callTool / aiAddCG） ----
 const cgRes=await p.evaluate(async ()=>{
  let fetchN=0,seen=[];
  const fakeFetch=async()=>{fetchN++;return {ok:true,json:async()=>({data:[{url:'https://mock.test/cg-dup.png'}]})}};
  const cgCtx={bridge:{},state:{sex:'b',cy:{on:false,o:'sch',e:'nrm'},np:{on:false},aff:{},swp:{},items:[],turn:1},fetchFn:fakeFetch,onImage:function(u){seen.push(u)}};
  const res=await AI_ENGINE.runActions({actions:[{name:'generateCG',args:{prompt:'雨天共伞',moment:'雨天共伞',kind:'cg'}},{name:'generateCG',args:{prompt:'雨天共伞',moment:'雨天共伞',kind:'cg'}}]},cgCtx);
  const galBefore=document.querySelectorAll('#aiGalGrid .ai-cgc').length;
  aiAddCG('https://mock.test/cg-dup.png','雨天共伞','雨天共伞');
  aiAddCG('https://mock.test/cg-dup.png','雨天共伞','雨天共伞');
  const galAfter=document.querySelectorAll('#aiGalGrid .ai-cgc').length;
  let sex='b';const calls=[];
  const pctx={bridge:{getV:()=>({sex:sex,cd:'',swp:{}}),swapGender:()=>{sex=sex==='g'?'b':'g';return sex},fx:()=>calls.push('fx'),sfx:()=>calls.push('sfx'),setProtagonist:(e,o)=>calls.push(['cy',e,o])},state:{sex:'b',cy:{on:true,o:'sch',e:'nrm'},np:{on:false},aff:{},swp:{},items:[],turn:3,genderLog:[]},turnNo:4};
  const r1=callTool('switchSprite',{id:'cyj',expression:'hap',swapped:true},pctx);
  const r2=callTool('switchSprite',{id:'cyj',expression:'hap',swapped:true},pctx);
  const r3=callTool('switchSprite',{id:'cyj',expression:'nrm',swapped:false},pctx);
  return {fetchN,reused:res[1]&&res[1].reused,seen:seen.length,galBefore,galAfter,r1,sex,log:pctx.state.genderLog};
 });
 ok(cgRes.fetchN===1&&cgRes.reused===true&&cgRes.seen===1,'同一回合重复 generateCG 只调一次图片接口，第二次复用，只入库/展示一次');
 ok(cgRes.galAfter===cgRes.galBefore+1,'同一张 CG 调两次 aiAddCG，画廊只多一张');
 ok(cgRes.r1.ok&&cgRes.r1.genderChanged===true&&cgRes.log.length===2&&cgRes.log[0].via==='剧情药水'&&cgRes.log[0].from==='男'&&cgRes.log[0].to==='女'&&cgRes.sex==='b','剧情里常一江喝药水变女生再变回男生（switchSprite swapped），genderLog 记两条 via 剧情药水，不重复记');
 // ---- 开局生成失败回退：开局请求 500 → 用固定开局开局，游戏照常能开始 ----
 const ctx2=await b.newContext({viewport:{width:1280,height:720}});
 await ctx2.addInitScript(()=>{localStorage.setItem('xyl_cn','1');localStorage.setItem('xyl_ai_models',JSON.stringify({v:1,models:[{id:'m1',name:'T',type:'both',base:'https://mock.test/v1',apiKey:'sk-test',model:'agnes-3.0-flash',imageModel:'agnes-image-2.5-flash',temperature:0.9,maxTokens:1200,size:'1024x1024',createdAt:1}],activeTextId:'m1',activeImageId:'m1'}))});
 const p2=await ctx2.newPage();p2.on('pageerror',e=>{console.log('PAGEERR',e.message);fails++});
 const fbBodies=[];let fbTurns=0;
 await p2.route('https://mock.test/v1/chat/completions',async r=>{const body=JSON.parse(r.request().postData()||'{}');fbBodies.push(body);
  if(isOpening(body)){await r.fulfill({status:500,contentType:'application/json',body:JSON.stringify({error:{message:'mock opening fail'}})});return}
  const t=turns[fbTurns++%turns.length];
  await r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({choices:[{message:{content:JSON.stringify(t)}}]})})});
 await p2.goto(BASE);await p2.waitForTimeout(500);
 await p2.click('#bNew');await p2.waitForTimeout(300);
 await p2.fill('#pn','小明').catch(()=>{});
 const vis2=await p2.evaluate(()=>[...document.querySelectorAll('.scr.on')].map(e=>e.id));
 if(vis2.indexOf('setup')>=0){await p2.click('#sGo');await p2.waitForTimeout(300)}
 await p2.waitForFunction(()=>{const t=document.getElementById('aiOpenTxt');if(!t||!t.textContent||t.textContent.indexOf('正在编')>=0)return false;return RANDOM_OPENINGS.some(o=>t.textContent.indexOf(o.hook)>=0)},null,{timeout:15000});
 const fbNote=await p2.evaluate(()=>document.getElementById('aiOpenNote').textContent);
 ok(fbNote.indexOf('固定开局')>=0,'开局生成失败时提示用了固定开局');
 ok(fbBodies.length>=1&&isOpening(fbBodies[0]),'回退局也先发了一次开局生成请求');
 await p2.click('#aiStart');
 await p2.waitForFunction(()=>document.getElementById('tx').textContent.length>0,null,{timeout:15000}).catch(()=>{});
 ok(fbBodies.some(x=>!isOpening(x)),'回退到固定开局后，游戏照常开始并发出回合请求');
 await ctx2.close();
 // ---- 自己写开局：三种方式切换、空写拦截、按玩家写的开场开局、读档不丢 ----
 const ctx3=await b.newContext({viewport:{width:1280,height:720}});
 await ctx3.addInitScript(()=>{localStorage.setItem('xyl_cn','1');localStorage.setItem('xyl_ai_models',JSON.stringify({v:1,models:[{id:'m1',name:'T',type:'both',base:'https://mock.test/v1',apiKey:'sk-test',model:'agnes-3.0-flash',imageModel:'agnes-image-2.5-flash',temperature:0.9,maxTokens:1200,size:'1024x1024',createdAt:1}],activeTextId:'m1',activeImageId:'m1'}))});
 const p3=await ctx3.newPage();p3.on('pageerror',e=>{console.log('PAGEERR',e.message);fails++});
 const cuBodies=[];let cuTurns=0;
 await p3.route('https://mock.test/v1/chat/completions',async r=>{const body=JSON.parse(r.request().postData()||'{}');cuBodies.push(body);
  if(isOpening(body)){const o=openings[opN++%openings.length];
   await r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({choices:[{message:{content:JSON.stringify(o)}}]})});return}
  const t=turns[cuTurns++%turns.length];
  await r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({choices:[{message:{content:JSON.stringify(t)}}]})})});
 await p3.goto(BASE);await p3.waitForTimeout(500);
 await p3.click('#bNew');await p3.waitForTimeout(300);
 await p3.fill('#pn','小明').catch(()=>{});
 const vis3=await p3.evaluate(()=>[...document.querySelectorAll('.scr.on')].map(e=>e.id));
 if(vis3.indexOf('setup')>=0){await p3.click('#sGo');await p3.waitForTimeout(300)}
 await p3.waitForFunction(()=>{const t=document.getElementById('aiOpenTxt');return t&&t.textContent&&t.textContent.indexOf('正在编')<0},null,{timeout:15000});
 /* 切换到「自己写开局」：表单出现，AI 开局文本隐藏 */
 await p3.click('#aiModeCustom');await p3.waitForTimeout(300);
 ok(await p3.evaluate(()=>{const b=document.getElementById('aiCustomBox');return b&&getComputedStyle(b).display!=='none'&&document.getElementById('aiModeCustom').classList.contains('on')}),'点「自己写开局」切换到自定义表单');
 /* 空着不写点开始：不开始（设置面板还开着，没发回合请求） */
 await p3.click('#aiStart');await p3.waitForTimeout(300);
 ok(await p3.evaluate(()=>document.getElementById('aiSetup').classList.contains('on'))&&cuBodies.filter(x=>!isOpening(x)).length===0,'自己写开局空着不写点开始：不开始，不发回合请求');
 /* 写一半切去固定模式再回来：草稿还在 */
 await p3.fill('#aiCustomText','放学后，常一江在天台上发现了一只走失的小猫。');
 await p3.click('#aiModeFixed');await p3.waitForTimeout(200);
 await p3.click('#aiModeCustom');await p3.waitForTimeout(200);
 ok(await p3.evaluate(()=>document.getElementById('aiCustomText').value.indexOf('走失的小猫')>=0),'写一半切去别的模式再回来，草稿没丢');
 /* 勾上李佳瑜，点开始：按玩家写的开场开局 */
 await p3.evaluate(()=>{document.querySelectorAll('#aiCustomChars input').forEach(c=>{c.checked=(c.value==='cyj'||c.value==='ljy')})});
 await p3.click('#aiStart');
 await p3.waitForFunction(()=>document.getElementById('tx').textContent.length>0,null,{timeout:15000}).catch(()=>{});
 ok(cuBodies.some(x=>!isOpening(x)),'自己写的开局点开始后发出回合请求，游戏开始');
 const cuTurn=cuBodies.find(x=>!isOpening(x));
 ok(cuTurn&&JSON.stringify(cuTurn).indexOf('走失的小猫')>=0&&JSON.stringify(cuTurn).indexOf('开场事件')>=0,'AI 从玩家写的开场继续：回合请求的上下文里有玩家写的开场事件');
 ok(cuTurn&&JSON.stringify(cuTurn).indexOf('断了弦的旧吉他')<0&&JSON.stringify(cuTurn).indexOf('无风自动')<0,'AI 没有另起一个开场：上下文里没有 AI 现编的开局');
 /* 剧情记录第 0 条记了开局 */
 const cuPlot=await p3.evaluate(()=>{try{return JSON.parse(localStorage.getItem('xyl_ai_plot_log')||'null')}catch(e){return null}});
 ok(cuPlot&&cuPlot.turns&&cuPlot.turns.length>=1&&cuPlot.turns[0].turn===0&&String(cuPlot.turns[0].opening||'').indexOf('走失的小猫')>=0,'剧情记录第 0 条记了玩家写的开局事件');
 /* 打完第 1 回合再读档：开局文本还在 */
 await advanceTurn(p3);
 await p3.reload();await p3.waitForTimeout(500);
 ok(await p3.evaluate(()=>!document.getElementById('bCont').disabled),'自己写开局的存档已保存，「继续游戏」可用');
 await p3.click('#bCont');await p3.waitForTimeout(500);
 ok(await p3.evaluate(()=>window.AIS&&AIS.openingText&&AIS.openingText.indexOf('走失的小猫')>=0),'读档后开局文本还在（玩家写的开场不丢）');
 await ctx3.close();
 // ---- 选选项时点药水变性（常一江）→ 下一回合请求带新性别；同一人不能同时占两边（真引擎槽位） ----
 const ctx4=await b.newContext({viewport:{width:1280,height:720}});
 await ctx4.addInitScript(()=>{localStorage.setItem('xyl_cn','1');localStorage.setItem('xyl_ai_models',JSON.stringify({v:1,models:[{id:'m1',name:'T',type:'both',base:'https://mock.test/v1',apiKey:'sk-test',model:'agnes-3.0-flash',imageModel:'agnes-image-2.5-flash',temperature:0.9,maxTokens:1200,size:'1024x1024',createdAt:1}],activeTextId:'m1',activeImageId:'m1'}))});
 const p4=await ctx4.newPage();p4.on('pageerror',e=>{console.log('PAGEERR',e.message);fails++});
 const p4Bodies=[];let p4Turns=0;
 await p4.route('https://mock.test/v1/chat/completions',async r=>{const body=JSON.parse(r.request().postData()||'{}');p4Bodies.push(body);
  if(isOpening(body)){const o=openings[opN++%openings.length];
   await r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({choices:[{message:{content:JSON.stringify(o)}}]})});return}
  const t=turns[p4Turns++%turns.length];
  await r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({choices:[{message:{content:JSON.stringify(t)}}]})})});
 await p4.goto(BASE);await p4.waitForTimeout(500);
 await p4.click('#bNew');await p4.waitForTimeout(300);
 await p4.fill('#pn','小明').catch(()=>{});
 const vis4=await p4.evaluate(()=>[...document.querySelectorAll('.scr.on')].map(e=>e.id));
 if(vis4.indexOf('setup')>=0){await p4.click('#sGo');await p4.waitForTimeout(300)}
 await p4.waitForFunction(()=>{const t=document.getElementById('aiOpenTxt');return t&&t.textContent&&t.textContent.indexOf('正在编')<0},null,{timeout:15000});
 await p4.click('#aiStart');
 await p4.waitForFunction(()=>document.getElementById('tx').textContent.length>0,null,{timeout:15000}).catch(()=>{});
 ok((await advanceTurn(p4))==='chs','p4：第 1 回合播完出了选项');
 /* 出选项时点药水让常一江变成女生，再选选项 */
 await p4.click('#potionBtn');await p4.waitForTimeout(300);
 await p4.evaluate(()=>{const rows=[...document.querySelectorAll('#aiPotionList .rwi')];const r=rows.find(x=>x.textContent.indexOf('常一江')===0);if(!r)throw new Error('no cyj row');r.click()});await p4.waitForTimeout(1700);
 ok(await p4.evaluate(()=>window.AIS.sex==='g'),'p4：出选项时点药水，常一江变成女生');
 await p4.click('#aiPotion [data-close]');await p4.waitForTimeout(200);
 await p4.click('#chs button >> nth=0');
 await p4.waitForFunction(()=>document.getElementById('tx').textContent==='周六记得来排练！',null,{timeout:15000});
 const p4Req=p4Bodies.filter(x=>!isOpening(x))[1];
 const p4Usr=p4Req?p4Req.messages[p4Req.messages.length-1].content:'';
 ok(/常一江：本来男，现在女，第1回合用药水变性（共变性1次）/.test(p4Usr),'p4：下一回合请求【性别状态】里常一江是新性别（现在女，共变性 1 次）');
 ok(/近期事件[\s\S]*常一江喝下药水/.test(p4Usr),'p4：下一回合请求【近期事件】里有常一江的药水变性记录');
 /* 同一个人不能同时占两边（真引擎槽位）：李佳瑜右→左、性转代号、两人各一边 */
 const dupRes=await p4.evaluate(()=>{
  const out={};
  const ctx={bridge:window.XYL_AI,state:window.AIS,turnNo:window.AIS.turn};
  callTool('switchSprite',{id:'ljy',expression:'nrm',position:'left'},ctx);
  const c1=window.__dbg.cur();
  out.moveLeft=c1.slots.l&&c1.slots.l.id==='ljy'&&!c1.slots.r&&window.AIS.slots.length===1&&window.AIS.slots[0].id==='ljy'&&window.AIS.slots[0].side==='l';
  callTool('switchSprite',{id:'zmy',expression:'nrm',position:'right'},ctx);
  const rX=callTool('switchSprite',{id:'zmyx',expression:'hap'},ctx);
  const c2=window.__dbg.cur();
  out.swappedId=rX.ok&&rX.id==='zmy'&&!!rX.warn&&c2.slots.l&&c2.slots.l.id==='ljy'&&c2.slots.r&&c2.slots.r.id==='zmy'&&window.AIS.slots.length===2;
  callTool('hideSprite',{id:'ljy'},ctx);callTool('hideSprite',{id:'zmy'},ctx);
  callTool('switchSprite',{id:'ljy',expression:'nrm',position:'left'},ctx);
  callTool('switchSprite',{id:'zmy',expression:'nrm',position:'right'},ctx);
  const c3=window.__dbg.cur();
  out.twoPeople=c3.slots.l&&c3.slots.l.id==='ljy'&&c3.slots.r&&c3.slots.r.id==='zmy'&&window.AIS.slots.length===2;
  return out;
 });
 Object.keys(dupRes).forEach(k=>ok(dupRes[k],'槽位不重复（真引擎）：'+k));
 /* 剧情里 AI 让常一江喝药水：真引擎解析到旧女版图 */
 const aiSwapRes=await p4.evaluate(()=>{
  const ctx={bridge:window.XYL_AI,state:window.AIS,turnNo:window.AIS.turn};
  const r=callTool('switchSprite',{id:'cyj',expression:'hap',outfit:'cas',swapped:true},ctx);
  return {ok:r.ok,sex:window.AIS.sex};
 });
 ok(aiSwapRes.ok&&aiSwapRes.sex==='g','p4：剧情里 AI 让常一江喝药水变女生（switchSprite swapped:true，走真引擎）');
 await p4.waitForFunction(()=>{const e=document.querySelector('#spr img.cur')||document.querySelector('#npc img.cur');return e&&/spr_cyjg_cas_hap/.test(e.getAttribute('src')||'')},null,{timeout:5000});
 ok(true,'p4：剧情里常一江喝药水后立绘解析到旧女版 spr_cyjg_cas_hap');
 /* 剧情里 AI 让主角喝药水：真引擎解析到女版水手服图 */
 const aiSwapPlayer=await p4.evaluate(()=>{
  const ctx={bridge:window.XYL_AI,state:window.AIS,turnNo:window.AIS.turn};
  const r=callTool('switchSprite',{id:'player',expression:'hap',swapped:true},ctx);
  return {ok:r.ok,swp:window.AIS.swp.player};
 });
 ok(aiSwapPlayer.ok&&aiSwapPlayer.swp===true,'p4：剧情里 AI 让主角喝药水变女生（switchSprite swapped:true，走真引擎）');
 await p4.waitForFunction(()=>{return [...document.querySelectorAll('img.cur')].some(e=>/spr_playerx_cas_hap/.test(e.getAttribute('src')||''))},null,{timeout:5000});
 ok(true,'p4：剧情里主角喝药水后立绘解析到女版 spr_playerx_cas_hap');
 await ctx4.close();
 // ---- 说话人上台兜底：一回合 lines 里 ljy 说话但 actions 为空，跑完后 ljy 在台上，且不重复补调 ----
 const ctx5=await b.newContext({viewport:{width:1280,height:720}});
 await ctx5.addInitScript(()=>{localStorage.setItem('xyl_cn','1');localStorage.setItem('xyl_ai_models',JSON.stringify({v:1,models:[{id:'m1',name:'T',type:'both',base:'https://mock.test/v1',apiKey:'sk-test',model:'agnes-3.0-flash',imageModel:'agnes-image-2.5-flash',temperature:0.9,maxTokens:1200,size:'1024x1024',createdAt:1}],activeTextId:'m1',activeImageId:'m1'}))});
 const p5=await ctx5.newPage();p5.on('pageerror',e=>{console.log('PAGEERR',e.message);fails++});
 const fbTurns5=[
  {lines:[{kind:'speak',speaker:'ljy',text:'喂，后排的，你又在睡觉？',done:true}],actions:[],options:['「谢了。」','「嗯。」'],scene:'白天教室',memo:'李佳瑜来说话，但 AI 没调立绘'},
  {lines:[{kind:'speak',speaker:'ljy',text:'明天记得交作业。',done:true}],actions:[{name:'switchSprite',args:{id:'ljy',expression:'hap'}}],options:['「知道了。」','「好。」'],scene:'白天教室',memo:'李佳瑜再说话，AI 这次调了立绘'}
 ];
 let t5=0;
 await p5.route('https://mock.test/v1/chat/completions',async r=>{const body=JSON.parse(r.request().postData()||'{}');
  if(isOpening(body)){const o=openings[0];await r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({choices:[{message:{content:JSON.stringify(o)}}]})});return}
  const t=fbTurns5[t5++%fbTurns5.length];
  await r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({choices:[{message:{content:JSON.stringify(t)}}]})})});
 await p5.goto(BASE);await p5.waitForTimeout(500);
 await p5.click('#bNew');await p5.waitForTimeout(300);
 await p5.fill('#pn','小明').catch(()=>{});
 const vis5=await p5.evaluate(()=>[...document.querySelectorAll('.scr.on')].map(e=>e.id));
 if(vis5.indexOf('setup')>=0){await p5.click('#sGo');await p5.waitForTimeout(300)}
 await p5.waitForFunction(()=>{const t=document.getElementById('aiOpenTxt');return t&&t.textContent&&t.textContent.indexOf('正在编')<0},null,{timeout:15000});
 await p5.click('#aiStart');
 ok((await advanceTurn(p5))==='chs','p5：第 1 回合（ljy 说话、actions 为空）播完出了选项');
 const fb5=await p5.evaluate(()=>{const h=window.AIS.history[window.AIS.history.length-1];const slots=window.AIS.slots||[];const acts=(h.turnObj&&h.turnObj.actions||[]).filter(a=>a.name==='switchSprite'&&a.args&&a.args.id==='ljy');return {slots:slots.map(s=>s.id+':'+s.e+':'+s.side),n:acts.length,expr:acts[0]&&acts[0].args.expression}});
 ok(fb5.slots.some(s=>s.indexOf('ljy:')===0),'兜底：ljy 说话但 actions 为空，跑完后 ljy 在台上（'+fb5.slots.join(',')+'）');
 ok(fb5.n===1&&fb5.expr==='nrm','兜底只补调一次 switchSprite（表情 nrm），不重复');
 await p5.click('#chs button >> nth=0');
 ok((await advanceTurn(p5))==='chs','p5：第 2 回合播完出了选项');
 const fb5b=await p5.evaluate(()=>{const h=window.AIS.history[window.AIS.history.length-1];const acts=(h.turnObj&&h.turnObj.actions||[]).filter(a=>a.name==='switchSprite'&&a.args&&a.args.id==='ljy');return {n:acts.length,expr:acts[0]&&acts[0].args.expression}});
 ok(fb5b.n===1&&fb5b.expr==='hap','AI 自己调了 switchSprite 就不重复补（第 2 回合 ljy 的 switchSprite 只有 AI 那一个 hap）');
 await ctx5.close();
 console.log(fails?'FAILED '+fails:'ALL PASS');await b.close();process.exit(fails?1:0);
})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
