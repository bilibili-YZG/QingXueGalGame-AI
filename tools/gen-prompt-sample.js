// 用法：node tools/gen-prompt-sample.js
// 现场生成 AI-PROMPT-SAMPLE.md：完整系统提示词、一份每回合的上下文样例、一条历史消息样例、随机开局列表。
// 全部直接调用 AI_ENGINE（buildSystemPrompt / buildAiContext / historyAssistant），不再手写一份副本，
// 所以文档不会和实际发给 AI 的内容对不上。改了人设、工具、素材或提示词后重跑一次。
const fs=require('fs'),vm=require('vm'),path=require('path');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const files=[...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m=>m[1]).filter(f=>f!=='js/engine.js');
const ctx={console};vm.createContext(ctx);
vm.runInContext(files.map(f=>fs.readFileSync(path.join(root,f),'utf8')).join('\n')+'\nthis.__x={AI_ENGINE,RANDOM_OPENINGS,CHARACTERS};',ctx);
const {AI_ENGINE:E,RANDOM_OPENINGS:OPEN,CHARACTERS:C}=ctx.__x;
const sys=E.buildSystemPrompt();
const turn1={lines:[{kind:'speak',speaker:'ljy',text:'喂，后排的，你又在睡觉？',done:true},{kind:'speak',speaker:'cyj',text:'……没有，我在思考人生。',done:true}],speaker:'ljy',dialogue:'',narration:'',scene:'天台',
 turnObj:{actions:[{name:'switchScene',args:{background:'04_school_rooftop'}},{name:'switchSprite',args:{id:'ljy',expression:'hap',position:'left'}},{name:'addAffection',args:{id:'ljy',delta:2}}],options:['「谢了，班长。」','「我没睡，我在充电。」'],memo:'李佳瑜在天台找到睡觉的常一江，要他回去补作业'}};
const state={pn:'小明',pg:'m',turn:3,seed:'ro2-1700000000000',openingObj:{chars:['cyj','ljy']},
 openingText:'\n开场事件：李佳瑜在天台找到睡觉的常一江，要他回去补作业。\n在场：常一江、李佳瑜\n李佳瑜手里拿着一张“天台禁止睡觉”的告示。',
 aff:{cyj:12,ljy:8,yxk:0,lxt:0,ctr:0,zny:0,zmy:0,zzy:0},scene:'天台上被抓包',bg:'04_school_rooftop',bgm:'Upbeat1',weather:'clear',time:'sunset',slots:[{id:'cyj',e:'irr',side:'l',o:'sch'},{id:'ljy',e:'hap',side:'r'}],sex:'b',cgCount:0,swp:{},met:{ljy:1},endingPlan:'ai_good',epiFrom:null,endings:[],
 events:[{turn:2,kind:'aff',text:'好感变化：李佳瑜 +2（现在 8 / 72）'}],
 memos:[{t:1,m:'玩家在天台撞见睡觉的常一江',a:''},{t:2,m:'李佳瑜找来，要常一江回去补作业',a:'「谢了，班长。」'},{t:3,m:'常一江嘴硬说在思考人生',a:'「我没睡，我在充电。」'}],
 history:[Object.assign({turn:3,playerAction:'玩家选了：「我没睡，我在充电。」'},turn1)]};
const L=[];
L.push('# 学院路物语 · AI 模式提示词');
L.push('');
L.push('> 本文件由 `node tools/gen-prompt-sample.js` 自动生成，勿手改；内容就是游戏实际发给文字 API 的内容。');
L.push('> 每回合的请求 = 第 1 节（system）+ 最近 6 回合的历史（user/assistant 成对）+ 第 3 节那样的当前状态（user）。');
L.push('');
L.push('## 1. 系统提示词（每次请求原样发送，共 '+sys.length+' 字）');
L.push('');L.push('```');L.push(sys);L.push('```');L.push('');
L.push('## 2. 历史消息里 assistant 那条长什么样');
L.push('');
L.push('和系统提示词要求的输出格式完全一致（含 actions、scene、memo），这样模型会照着继续调工具、写 memo：');
L.push('');L.push('```json');L.push(JSON.stringify(JSON.parse(E.historyAssistant(state.history[0])),null,2));L.push('```');L.push('');
L.push('## 3. 每回合最后一条 user 消息（当前状态，纯文本）');
L.push('');L.push('```');L.push(E.buildAiContext(state,'玩家选了：「我没睡，我在充电。」'));L.push('```');L.push('');
L.push('## 4. 随机开局（新局从这里抽一个）');
L.push('');
OPEN.forEach(function(o){L.push('- `'+o.id+'`（'+o.place+'，在场：'+o.chars.map(function(id){return C[id]?C[id].name:id}).join('、')+'）：'+o.event+' '+o.hook)});
L.push('');
fs.writeFileSync(path.join(root,'AI-PROMPT-SAMPLE.md'),L.join('\n'));
console.log('wrote AI-PROMPT-SAMPLE.md ('+L.join('\n').length+' chars, system prompt '+sys.length+' chars)');
