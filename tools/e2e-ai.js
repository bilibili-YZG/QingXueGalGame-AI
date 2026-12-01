// 用法：node tools/e2e-ai.js（需 playwright；先在项目根起静态服务：python3 -m http.server 8130）
// 用假的 chat/completions + 图片接口跑多回合，核对：系统提示词与上下文、历史消息格式、memo、
// 换装/性转立绘、存档续玩、标题按钮、真回溯（回合/好感/场景还原、作废回合不进上下文、道具随回溯消失）、
// 道具 giveItem + 配图、CG 生成失败不卡回合只记剧情记录、打结局后「继续这个故事」（上下文含“已打过结局”）、
// 全部 AI 工具在浏览器里可用。
const {chromium}=require('playwright');
const BASE=process.env.BASE||'http://localhost:8130/index.html';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
const turns=[
 {lines:[{kind:'narrate',speaker:'',text:'午后的教室很安静。',done:true},{kind:'speak',speaker:'C',text:'……别看我，我没睡。',done:true}],
  actions:[{name:'switchScene',args:{background:'02_classroom_sunset'}},{name:'switchSprite',args:{id:'cyj',expression:'irr',outfit:'rst'}},{name:'switchSprite',args:{id:'ljy',expression:'hap',position:'left'}},{name:'addAffection',args:{id:'cyj',delta:2}},{name:'addAffection',args:{id:'ljy',delta:2}}],
  options:['「你明明睡了。」','递给他一杯豆浆'],scene:'黄昏教室',memo:'常一江嘴硬不承认睡觉；李佳瑜来催作业'},
 {lines:[{kind:'speak',speaker:'ljy',text:'周六记得来排练！',done:true}],
  actions:[{name:'switchSprite',args:{id:'cyj',expression:'shy',outfit:'jul'}},{name:'switchSprite',args:{id:'ljy',expression:'nrm',swapped:true}}],
  options:['「好。」','「我不去。」'],scene:'黄昏教室',memo:'玩家答应周六去戏剧社排练'},
 {lines:[{kind:'speak',speaker:'C',text:'……周六见。',done:true}],
  actions:[{name:'switchMusic',args:{bgm:'Healing1'}},{name:'addAffection',args:{id:'cyj',delta:3}}],
  options:['挥手','沉默'],scene:'放学路上',memo:'常一江约好周六见'},
 {lines:[{kind:'speak',speaker:'C',text:'喏，豆浆，刚磨好的。',done:true}],
  actions:[{name:'giveItem',args:{name:'一杯热豆浆',desc:'常一江请的豆浆，还冒着热气',to:'player',imagePrompt:'一杯冒着热气的豆浆，卡通贴纸风格'}},{name:'addAffection',args:{id:'cyj',delta:1}},{name:'switchSprite',args:{id:'cyj',expression:'hap',outfit:'cas'}}],
  options:['「谢了。」','慢慢喝'],scene:'放学路上',memo:'常一江请玩家喝了一杯热豆浆'},
 {lines:[{kind:'narrate',speaker:'',text:'雨突然下大了。',done:true},{kind:'speak',speaker:'C',text:'伞给你，我淋雨没事。',done:true}],
  actions:[{name:'generateCG',args:{prompt:'雨天共伞',moment:'雨天共伞',kind:'cg'}}],
  options:['一起撑伞','把伞推回去'],scene:'雨天校门',memo:'雨天共伞的 CG 生成失败了'},
 {lines:[{kind:'speak',speaker:'C',text:'樱花落下来的时候，我想把这句话说出口。',done:true}],
  actions:[],options:[],scene:'樱花校门',memo:'结局时刻',
  ending:{endingId:'ai_good',epilogue:'樱花落下来的时候，他终于把那句话说出口了。'}}
];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1280,height:720}});
 await ctx.addInitScript(()=>{localStorage.setItem('xyl_cn','1');localStorage.setItem('xyl_ai_models',JSON.stringify({v:1,models:[{id:'m1',name:'T',type:'both',base:'https://mock.test/v1',apiKey:'sk-test',model:'agnes-3.0-flash',imageModel:'agnes-image-2.5-flash',temperature:0.9,maxTokens:1200,size:'1024x1024',createdAt:1}],activeTextId:'m1',activeImageId:'m1'}))});
 const p=await ctx.newPage();p.on('pageerror',e=>{console.log('PAGEERR',e.message);fails++});
 const bodies=[];let n=0,imgCalls=0;
 await p.route('https://mock.test/v1/chat/completions',async r=>{const body=JSON.parse(r.request().postData()||'{}');bodies.push(body);const t=turns[Math.min(n++,turns.length-1)];
  await r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({choices:[{message:{content:JSON.stringify(t)}}]})})});
 await p.route('https://mock.test/v1/images/generations',async r=>{imgCalls++;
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
 await p.click('#aiStart');
 await p.waitForFunction(()=>window.__dbg&&document.querySelector('#chs.on'),null,{timeout:15000}).catch(()=>{});
 ok(bodies.length===1,'开局发出 1 次请求');
 const m0=bodies[0].messages,sys=m0[0].content,usr=m0[m0.length-1].content;
 ok(sys.indexOf('spr_cyjb_jul_shy')>=0&&sys.indexOf('Healing1')>=0&&sys.indexOf('09_club_room')>=0,'请求的系统提示词含立绘/音乐/背景目录');
 ok(/【玩家】名字“小明”/.test(usr)&&/【开局】/.test(usr)&&/第 1 回合/.test(usr),'上下文含玩家名字、开局、回合');
 ok(await p.evaluate(()=>document.getElementById('chs').classList.contains('on')),'第 1 回合出了选项');
 // ---- 好感页三页签：常一江 / 张宁远 / 李佳瑜 ----
 await p.evaluate(()=>window.__dbg.openAff());await p.waitForTimeout(300);
 ok(await p.evaluate(()=>document.getElementById('affp').classList.contains('on')),'好感页能打开');
 ok(await p.evaluate(()=>[...document.querySelectorAll('#affTabs button')].map(b=>b.getAttribute('data-aff')).join(',')==='cyj,zny,ljy'),'好感页有常一江/张宁远/李佳瑜三个页签');
 ok(await p.evaluate(()=>document.getElementById('affn').textContent==='2'&&document.getElementById('affSub').textContent.indexOf('常一江')>=0),'常一江页签显示好感 2');
 await p.evaluate(()=>document.querySelector('#affTabs button[data-aff="zny"]').click());await p.waitForTimeout(200);
 ok(await p.evaluate(()=>document.getElementById('affn').textContent==='0'&&document.getElementById('affSub').textContent.indexOf('张宁远')>=0&&document.getElementById('affl').textContent==='刚认识'),'张宁远页签显示好感 0、档位「刚认识」');
 await p.evaluate(()=>document.querySelector('#affTabs button[data-aff="ljy"]').click());await p.waitForTimeout(200);
 ok(await p.evaluate(()=>document.getElementById('affn').textContent==='2'&&document.getElementById('affSub').textContent.indexOf('李佳瑜')>=0),'李佳瑜页签显示好感 2（第 1 回合 +2 已同步）');
 ok(await p.evaluate(()=>/spr_ljy_sch_nrm/.test(document.getElementById('affi').getAttribute('src')||'')),'李佳瑜页签头像是新版李佳瑜立绘');
 await p.click('#affp [data-close]');await p.waitForTimeout(200);
 const bg1=await p.evaluate(()=>window.XYL_DBG&&window.XYL_DBG.cur().bg);
 console.log('   背景',bg1);
 await p.click('#chs button >> nth=0');await p.waitForFunction(()=>document.querySelector('#chs.on'),null,{timeout:15000});
 await p.waitForTimeout(300);
 const m1=bodies[1].messages;
 ok(m1.length===4,'第 2 回合请求带 1 轮历史（system/user/assistant/user）：'+m1.length);
 const ha=JSON.parse(m1[2].content);
 ok(ha.actions&&ha.actions.length===5&&ha.memo==='常一江嘴硬不承认睡觉；李佳瑜来催作业'&&ha.scene==='黄昏教室','历史 assistant 消息含 actions/scene/memo');
 const u2=m1[3].content;
 ok(/【故事至今】[\s\S]*第1回合.*常一江嘴硬不承认睡觉/.test(u2),'【故事至今】含第 1 回合 memo');
 ok(/常一江 2 \/ 72/.test(u2)&&/李佳瑜/.test(u2),'好感与出场角色已更新');
 ok(/irr（运动服）/.test(u2),'第 2 回合上下文里主角是 irr（运动服）');
 await p.click('#chs button >> nth=0');await p.waitForFunction(()=>document.querySelector('#chs.on'),null,{timeout:15000});await p.waitForTimeout(300);
 const st2=await p.evaluate(()=>JSON.parse(localStorage.getItem('xyl_ai_save')).state);
 ok(st2.cy.o==='jul'&&st2.cy.e==='shy','主角换成朱丽叶戏服 shy');
 ok(st2.swp&&st2.swp.ljy===true,'李佳瑜性转状态已记录');
 ok(st2.aff&&st2.aff.cyj===5,'第 3 回合后常一江好感 5（2+3）');
 ok(st2.memos.length===3&&st2.memos[1].m==='玩家答应周六去戏剧社排练'&&/你明明睡了/.test(st2.memos[1].a||''),'memos 已累积 3 条，且记着玩家当时的选择');
 const cyImg=await p.evaluate(()=>{const e=document.querySelector('#spr img.cur');return e?e.getAttribute('src'):null});
 console.log('   主角当前图',cyImg);
 ok(!cyImg||/spr_cyjb_jul_shy/.test(cyImg),'画面上显示的是 jul_shy');
 const npImg=await p.evaluate(()=>{const e=document.getElementById('npi');return e?e.getAttribute('src'):null});
 console.log('   同学当前图',npImg);
 ok(!npImg||/spr_ljyx_sch_nrm/.test(npImg),'画面上显示的是性转版李佳瑜');
 // ---- 续档：刷新后继续，立绘/性转应恢复，请求应带 memo ----
 await p.reload();await p.waitForTimeout(500);await p.click('#bNew');await p.waitForTimeout(200);
 const v2=await p.evaluate(()=>[...document.querySelectorAll('.scr.on')].map(e=>e.id));if(v2.indexOf('setup')>=0){await p.click('#sGo');await p.waitForTimeout(200)}
 await p.click('#aiContinue');await p.waitForTimeout(800);
 const V=await p.evaluate(()=>window.__dbg.V());
 ok(V.cd==='jul'&&V.swp&&V.swp.ljy===true,'续档恢复 V.cd 与 V.swp：'+JSON.stringify({cd:V.cd,swp:V.swp}));
 // ---- 回溯 1 回合：回合/好感/场景还原，作废回合标 undone ----
 ok(await p.evaluate(()=>!!document.getElementById('mRw').onclick),'菜单「回溯」按钮已接线');
 await p.keyboard.press('r');await p.waitForTimeout(300);
 ok(await p.evaluate(()=>document.getElementById('rw').classList.contains('on')),'按 R 能打开回溯面板');
 await p.click('#aiBackOne');
 await p.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('xyl_ai_save')||'null');return s&&s.state.turn===2},{timeout:5000}).catch(()=>{});
 const stB=await p.evaluate(()=>JSON.parse(localStorage.getItem('xyl_ai_save')).state);
 ok(stB.turn===2&&stB.aff.cyj===2&&stB.scene==='黄昏教室','回溯 1 回合：回合=2、好感=2、场景=黄昏教室');
 const plB=await p.evaluate(()=>JSON.parse(localStorage.getItem('xyl_ai_plot_log')||'null'));
 ok(plB&&plB.turns.some(t=>t.turn===3&&t.undone===true),'剧情记录里第 3 回合标了 undone');
 // ---- 回溯后继续：下一回合上下文不含作废回合，含回溯提示 ----
 await p.click('#chs button >> nth=0');await p.waitForFunction(()=>document.querySelector('#chs.on'),null,{timeout:15000});await p.waitForTimeout(300);
 ok(bodies.length===4,'回溯后又发出 1 次请求');
 ok(JSON.stringify(bodies[3]).indexOf('约好周六见')<0,'回溯后新请求的上下文里没有作废的第 3 回合 memo');
 ok(/回溯/.test(bodies[3].messages[bodies[3].messages.length-1].content),'回溯后新请求的上下文含回溯提示');
 // ---- 道具：giveItem 进背包 + 配图，道具面板能看到 ----
 const stI=await p.evaluate(()=>JSON.parse(localStorage.getItem('xyl_ai_save')).state);
 ok(stI.items&&stI.items.length===1&&stI.items[0].name==='一杯热豆浆','giveItem 的豆浆进了背包');
 ok(stI.items[0].imageUrl==='https://mock.test/img-soy.png','道具图用图片 API 生成并记在道具上');
 await p.evaluate(()=>document.getElementById('aiItemsBtn').click());await p.waitForTimeout(300);
 ok(await p.evaluate(()=>document.getElementById('aiItems').classList.contains('on')&&document.getElementById('aiItemsList').textContent.indexOf('一杯热豆浆')>=0),'道具面板打开并显示豆浆');
 await p.click('#aiItems [data-close]');await p.waitForTimeout(200);
 // ---- 下一回合上下文列出已有道具；CG 生成失败不卡回合 ----
 await p.click('#chs button >> nth=0');await p.waitForFunction(()=>document.querySelector('#chs.on'),null,{timeout:15000});await p.waitForTimeout(300);
 ok(/一杯热豆浆/.test(bodies[4].messages[bodies[4].messages.length-1].content),'下一回合上下文列出背包里的豆浆');
 ok(imgCalls===2,'图片接口被调了 2 次（道具图成功 + CG 失败）');
 const plC=await p.evaluate(()=>JSON.parse(localStorage.getItem('xyl_ai_plot_log')||'null'));
 const lastTurn=plC.turns[plC.turns.length-1];
 ok(lastTurn.cgFail===true,'CG 生成失败记在剧情记录里（cgFail）');
 ok(await p.evaluate(()=>document.getElementById('chs').classList.contains('on')),'CG 失败后回合照常出了选项（没卡住）');
 ok(await p.evaluate(()=>document.getElementById('toast').textContent.indexOf('生成失败')<0),'CG 失败没有弹窗');
 // ---- 便服 cas：主角换上米色卫衣，画面与存档一致 ----
 const stC=await p.evaluate(()=>JSON.parse(localStorage.getItem('xyl_ai_save')).state);
 ok(stC.cy&&stC.cy.o==='cas','第 4 回合主角换上便服 cas');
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
 ok(stB2.turn===2&&(!stB2.items||stB2.items.length===0),'回溯到道具出现之前，背包空了');
 await p.click('#chs button >> nth=0');await p.waitForFunction(()=>document.querySelector('#chs.on')||document.querySelector('#endc.on'),null,{timeout:15000});await p.waitForTimeout(300);
 ok(bodies.length===6,'回溯后又发出 1 次请求');
 ok(bodies[5].messages[bodies[5].messages.length-1].content.indexOf('一杯热豆浆')<0,'回溯后新请求的上下文里没有已作废的豆浆');
 // ---- 结局 + 继续这个故事 ----
 ok(await p.evaluate(()=>document.getElementById('endc').classList.contains('on')),'打出 AI 结局，结局卡片出现');
 await p.click('#eCont');await sleep(1500);
 ok(bodies.length===7,'点「继续这个故事」后又发出 1 次请求');
 ok(/已打过结局/.test(bodies[6].messages[bodies[6].messages.length-1].content),'后日谈请求的上下文含“已打过结局”');
 // ---- 全部 AI 工具在浏览器里可用 ----
 const toolRes=await p.evaluate(()=>{
  const calls=[];
  const ctx={bridge:{getV:()=>({sex:'b',cd:'',swp:{}}),setBg:(x)=>calls.push(['bg',x]),playBgm:(x)=>calls.push(['bgm',x]),setProtagonist:(e,o)=>calls.push(['cy',e,o]),setNPC:(i,e,s)=>calls.push(['np',i,e,s]),hideNPC:()=>calls.push(['hideNp']),hideProtagonist:()=>calls.push(['hideCy']),setAff:()=>{}},state:{sex:'b',cy:{on:false,o:'sch',e:'nrm'},np:{on:false},aff:{},swp:{},items:[],turn:1},onAffection:()=>{},onItem:()=>{},onItemShow:()=>{},showCG:()=>{},endGame:()=>{}};
  const out={};
  out.speak=callTool('speak',{speaker:'C',dialogue:'hi'},ctx).ok;
  out.narrate=callTool('narrate',{text:'风。'},ctx).ok;
  out.switchScene=callTool('switchScene',{background:'04_school_rooftop'},ctx).ok;
  out.switchMusic=callTool('switchMusic',{bgm:'Healing1'},ctx).ok;
  out.switchSprite=callTool('switchSprite',{id:'cyj',expression:'hap'},ctx).ok;
  out.switchSpriteCas=callTool('switchSprite',{id:'cyj',expression:'hap',outfit:'cas'},ctx).ok&&calls.some(c=>c[0]==='cy'&&c[2]==='cas');
  out.switchSpriteCas2=callTool('switchSprite',{id:'cyj',expression:'sur',outfit:'cas2'},ctx).ok&&calls.some(c=>c[0]==='cy'&&c[2]==='cas2');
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
  return out;
 });
 Object.keys(toolRes).forEach(k=>ok(toolRes[k],'工具可用：'+k));
 console.log(fails?'FAILED '+fails:'ALL PASS');await b.close();process.exit(fails?1:0);
})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
