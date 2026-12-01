/* ---- AI 模式 · 引擎（文字生成 + 图片生成 + 解析校验）----
每次问 AI 都带上 buildAiContext(state) 的当前状态：
好感度、当前场景/立绘、故事进展、之前剧情摘要、玩家最新行动。
输出必须是严格 JSON；解析失败会用修复提示重试一次。 */
var AI_ENGINE={
/* ---- 系统提示词：人设 + 世界观 + 工具定义 + 素材目录 ---- */
buildSystemPrompt:function(){
var L=[];
L.push('你是《学院路物语》AI 模式的编剧兼导演。玩家在玩一款校园恋爱文字冒险游戏，你负责现编剧情。');
L.push('绝不重演原剧本：不许照搬转学第一天撞豆浆、周五值日、社团三选一、研究会三件材料、豆浆铺爷爷腰伤、结局 e1~e20 的具体情节。每次新开局都必须随机编一个全新的故事：随机开场、随机遭遇、随机转折，场景、人物、事件都要和上一次不同。');
L.push(''+AI_SETTING.world+' 地点：'+AI_SETTING.places+' 社团与组织：'+AI_SETTING.groups+' 常见物品：'+AI_SETTING.items+' 基调：'+AI_SETTING.tone);
AI_SETTING.rules.forEach(function(r,i){L.push(''+r)});
L.push('');
Object.keys(CHARACTERS).forEach(function(id){
var c=CHARACTERS[id];
L.push('- '+c.name+'（代号 '+id+'，'+c.role+'，'+c.gender+'）：'+c.persona+' 说话风格：'+c.speech+(c.rel&&Object.keys(c.rel).length?' 关系：'+Object.keys(c.rel).map(function(k){return k+': '+c.rel[k]}).join('；'):'')+(c.states?' 特殊状态：'+c.states:''));
});
L.push('');
L.push('主角常一江出场最多：每回合尽量让他有台词或在场，并根据剧情换他的表情——他有 37 张立绘（男/女校服与运动服各 8 种表情、朱丽叶戏服、男娘），是所有角色里最多的，换表情最能带出情绪。');
L.push('');
AI_TOOLS.forEach(function(t){
L.push('- '+t.name+'('+Object.keys(t.params).map(function(k){return k+': '+t.params[k]}).join(', ')+')：'+t.desc+' 例子：'+JSON.stringify(t.ex));
});
L.push('');
L.push('背景（switchScene 可用）：'+AI_BG.map(function(b){return b.n+'（'+b.d+'）'}).join('；'));
L.push('立绘（switchSprite 可用）：'+Object.keys(AI_SPRITES).map(function(id){var s=AI_SPRITES[id];return s.name+'（'+id+'）：'+s.note}).join('；'));
L.push('音乐（switchMusic 可用）：'+AI_BGM.map(function(b){return b.n+'（'+b.d+'）'}).join('；'));
L.push('');
L.push(JSON.stringify({narration:'旁白（可空字符串）',speaker:'说话人代号（C=常一江，P=玩家，ljy/yxk/lxt/ctr/zny/zmy/wym/zzy/gp=对应角色，空字符串=只有旁白）',dialogue:'台词（speak 工具的 dialogue）',actions:[{name:'switchScene',args:{background:'07_school_gate_sakura'}},{name:'switchSprite',args:{id:'ljy',expression:'hap',position:'left'}},{name:'addAffection',args:{id:'cyj',delta:2}}],affection_note:'（注意：好感变化必须同时写进 actions 里调用 addAffection，不要只写在别处）',options:['选项1','选项2','选项3'],scene:'当前场景名',ending:null}));
L.push('ending 平时是 null；只有故事该收尾时才填 {"endingId":"ai_good|ai_friend|ai_distant|ai_funny|ai_bitter|ai_open","epilogue":"结局尾声"}。');
L.push('需要生成 CG 的关键时刻（新场景、情感高峰、结局），在 actions 里加一个 {"name":"generateCG","args":{"prompt":"中文详细画面描述：谁在场、什么表情、什么场景、什么气氛，清新校园水彩风格","moment":"这张 CG 对应的剧情时刻","kind":"cg"}}；不要每个回合都生成。');
L.push('全部用中文；台词要符合说话人的人设和当前好感度（好感低时常一江更冷淡、更短；好感高时更温柔）；每回合对话 1~3 句，不要太长；选项 2~4 个，要有区别（温柔/搞笑/毒舌/回避等不同方向），不要出现“什么都不做”这种无效选项。');
return L.join('\n');
},
/* ---- 每回合发给 AI 的当前状态（好感度、场景、之前剧情、玩家行动）---- */
buildAiContext:function(state,playerAction){
var L=[];
L.push('回合 '+(state.turn||0)+' / 约 25~40 回合收尾；随机开局种子：'+(state.seed||'')+'（'+(state.opening||'')+'）。');
var affs=Object.keys(state.aff||{}).map(function(id){var c=CHARACTERS[id];return (c?c.name:id)+' '+(state.aff[id]||0)+' / 72'}).join('，');
L.push(''+(affs||'全部 0 / 72')+'。好感决定角色语气和结局：低好感更冷淡，高好感更温柔。');
L.push(''+(state.scene||'未定')+'；背景 '+(state.bg||'未定')+'；在场立绘：主角常一江 '+(state.cy&&state.cy.on?state.cy.e:'不在场')+'，同学 '+(state.np&&state.np.on?(CHARACTERS[state.np.id]?CHARACTERS[state.np.id].name:state.np.id)+' '+state.np.e:'不在场')+'；音乐 '+(state.bgm||'无')+'。');
L.push(''+(state.summary||'刚开局。'));
var recent=(state.history||[]).slice(-6).map(function(h,i){return '第'+(h.turn)+'回合：'+(h.speaker?CHARACTERS[h.speaker]?CHARACTERS[h.speaker].name:h.speaker:'旁白')+'：'+h.dialogue+(h.playerAction?'（玩家：'+h.playerAction+'）':'')}).join('\n');
L.push('\n'+(recent||'（无）'));
L.push(''+(playerAction||'（开局）'));
L.push('请根据以上状态继续剧情：先调用工具（切换场景/音乐/立绘、增减好感、生成 CG），再输出台词和 2~4 个选项。保持人设一致，剧情要有新发展，不要重复。');
return L.join('\n');
},
/* ---- 文字生成 API（OpenAI 兼容 /v1/chat/completions）---- */
callText:function(messages,cfg,fetchFn){
var fetchImpl=fetchFn||(typeof fetch!=='undefined'?fetch:null);
if(!fetchImpl)return Promise.reject(new Error('当前环境不支持 fetch'));
var url=(cfg.base||'').replace(/\/$/,'')+'/chat/completions';
return fetchImpl(url,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+cfg.apiKey},body:JSON.stringify({model:cfg.model,messages:messages,temperature:cfg.temperature===undefined?0.9:cfg.temperature,max_tokens:cfg.maxTokens||1200})}).then(function(r){
if(!r.ok)return r.text().then(function(t){throw new Error('文字 API 返回 '+r.status+'：'+String(t||'').slice(0,200))});
return r.json();
}).then(function(j){
var c=j&&j.choices&&j.choices[0]&&j.choices[0].message&&j.choices[0].message.content;
if(!c)throw new Error('文字 API 没有返回内容');
return c;
});
},
/* ---- 图片生成 API（OpenAI 兼容 /v1/images/generations）---- */
callImage:function(prompt,cfg,fetchFn){
var fetchImpl=fetchFn||(typeof fetch!=='undefined'?fetch:null);
if(!fetchImpl)return Promise.reject(new Error('当前环境不支持 fetch'));
var url=(cfg.base||'').replace(/\/$/,'')+'/images/generations';
return fetchImpl(url,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+cfg.apiKey},body:JSON.stringify({model:cfg.model,prompt:prompt,n:1,size:cfg.size||'1024x1024'})}).then(function(r){
if(!r.ok)return r.text().then(function(t){throw new Error('图片 API 返回 '+r.status+'：'+String(t||'').slice(0,200))});
return r.json();
}).then(function(j){
var d=j&&j.data&&j.data[0];
if(d&&d.url)return {url:d.url};
if(d&&d.b64_json)return {url:'data:image/png;base64,'+d.b64_json};
throw new Error('图片 API 没有返回图片');
});
},
/* ---- 拉取模型列表：GET /v1/models，返回去重后的模型 id 数组 ---- */
fetchModels:function(cfg,fetchFn){
var fetchImpl=fetchFn||(typeof fetch!=='undefined'?fetch:null);
if(!fetchImpl)return Promise.reject(new Error('当前环境不支持 fetch'));
if(!cfg||!cfg.base)return Promise.reject(new Error('先填 API Base'));
if(!cfg.apiKey)return Promise.reject(new Error('先填 API Key'));
var url=String(cfg.base).replace(/\/$/,'')+'/models';
return fetchImpl(url,{method:'GET',headers:{'Authorization':'Bearer '+cfg.apiKey}}).then(function(r){
if(!r.ok)return r.text().then(function(t){throw new Error('返回 '+r.status+'：'+String(t||'').slice(0,160))});
return r.json();
}).then(function(j){
var ids=[];
(j&&j.data||[]).forEach(function(d){var id=d&&d.id?String(d.id):'';if(id&&ids.indexOf(id)<0)ids.push(id)});
ids.sort();
return {ok:true,models:ids};
});
},
/* ---- 测试连接：用 /v1/models 验证 key + base（不花图片/对话费用）---- */
testConnection:function(cfg,fetchFn){
var fetchImpl=fetchFn||(typeof fetch!=='undefined'?fetch:null);
if(!fetchImpl)return Promise.reject(new Error('当前环境不支持 fetch'));
var url=(cfg.base||'').replace(/\/$/,'')+'/models';
return fetchImpl(url,{method:'GET',headers:{'Authorization':'Bearer '+cfg.apiKey}}).then(function(r){
if(!r.ok)return r.text().then(function(t){throw new Error('返回 '+r.status+'：'+String(t||'').slice(0,160))});
return r.json();
}).then(function(j){return {ok:true,models:(j&&j.data?j.data.length:0)}});
},
/* ---- 解析 + 校验 AI 的 JSON；失败时返回 {error} 供调用方修复重试 ---- */
parseTurn:function(raw){
var txt=String(raw||'').trim();
txt=txt.replace(/^```(?:json)?\s*/i,'').replace(/```\s*$/,'').trim();
var obj;
try{obj=JSON.parse(txt)}catch(e){
var m=txt.match(/\{[\s\S]*\}/);
if(!m)return {error:'AI 返回的不是合法 JSON：'+String(e.message||e)};
try{obj=JSON.parse(m[0])}catch(e2){return {error:'AI 返回的不是合法 JSON：'+String(e2.message||e2)}}
}
if(!obj||typeof obj!=='object')return {error:'AI 返回的不是对象'};
var warns=[];
if(typeof obj.dialogue!=='string')obj.dialogue='';
if(typeof obj.narration!=='string')obj.narration='';
if(!obj.speaker)obj.speaker='';
if(!SP_EAKER_OK(obj.speaker)){warns.push('speaker 不合法，已按旁白处理：'+obj.speaker);obj.speaker=''}
if(!Array.isArray(obj.actions))obj.actions=[];
if(!Array.isArray(obj.options))obj.options=[];
obj.options=obj.options.map(function(o){return typeof o==='string'?o:(o&&o.text?String(o.text):'')}).filter(function(s){return s});
if(obj.options.length>4){obj.options=obj.options.slice(0,4);warns.push('选项超过 4 个，已截断')}
if(typeof obj.scene!=='string')obj.scene='';
if(obj.ending&&(!obj.ending.endingId||!AI_ENDINGS[obj.ending.endingId])){warns.push('endingId 不合法，已忽略');obj.ending=null}
return {turn:obj,warns:warns};
},
/* ---- 执行一回合的 actions（按顺序调 callTool；generateCG 是异步的）---- */
runActions:function(turn,ctx){
var results=[], chain=Promise.resolve();
(turn.actions||[]).forEach(function(a){
chain=chain.then(function(){
if(!a||!a.name)return;
if(a.name==='generateCG'){
var p=(a.args&&a.args.prompt)||'';
if(!p){results.push({ok:false,tool:'generateCG',error:'缺少 prompt'});return}
if(!aiCfgHasImage()){results.push({ok:false,tool:'generateCG',error:'图片 API 未配置，已跳过'});return}
var cfg=aiCfgGet('img');
return AI_ENGINE.callImage(p,cfg,ctx&&ctx.fetchFn).then(function(r){
results.push({ok:true,tool:'generateCG',url:r.url,moment:(a.args&&a.args.moment)||''});
if(ctx&&ctx.onImage)ctx.onImage(r.url,(a.args&&a.args.prompt)||'',(a.args&&a.args.moment)||'');
}).catch(function(e){results.push({ok:false,tool:'generateCG',error:String(e&&e.message||e)})});
}
results.push(callTool(a.name,a.args||{},ctx));
});
});
return chain.then(function(){return results});
}
};
function SP_EAKER_OK(sp){return sp===''||sp==='C'||sp==='P'||!!CHARACTERS[sp]}
