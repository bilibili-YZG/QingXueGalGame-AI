/* ---- AI 模式 · 设置（文字生成 API + 图片生成 API + AI 模型库）----
   API Key 只存在这台设备的浏览器 localStorage 里，绝不写进代码、
   绝不随存档导出、绝不提交到 GitHub。
   模型库：localStorage 键 xyl_ai_models，存多个模型条目；
   每条含名字、类型（text/image/both）、Base、Key、模型名、
   Temperature / MaxTokens（文字）、Size（图片）。
   文字用当前生效的文字模型，图片用当前生效的图片模型；
   旧的单配置键 xyl_ai_cfg / xyl_ai_imgcfg 只作迁移来源和回退。 */
var AI_CFG_KEY='xyl_ai_cfg', AI_IMG_KEY='xyl_ai_imgcfg', AI_MODELS_KEY='xyl_ai_models';
var AI_TEXT_DEFAULTS={base:'https://apihub.agnes-ai.com/v1',model:'agnes-3.0-flash',temperature:0.9,maxTokens:4000};
var AI_IMG_DEFAULTS={base:'https://apihub.agnes-ai.com/v1',model:'agnes-image-2.5-flash',size:'1024x1024'};
var AI_PRESETS={
 agnes:{label:'Agnes（默认）',textBase:'https://apihub.agnes-ai.com/v1',textModel:'agnes-3.0-flash',imgBase:'https://apihub.agnes-ai.com/v1',imgModel:'agnes-image-2.5-flash'},
 openai:{label:'OpenAI',textBase:'https://api.openai.com/v1',textModel:'gpt-4o-mini',imgBase:'https://api.openai.com/v1',imgModel:'dall-e-3'},
 deepseek:{label:'DeepSeek（文字）',textBase:'https://api.deepseek.com/v1',textModel:'deepseek-chat',imgBase:'',imgModel:''},
 custom:{label:'自定义 / 其他兼容服务',textBase:'',textModel:'',imgBase:'',imgModel:''}
};
/* ---- 模型名 × 服务商校验：防止“旧模型 + 新 Base”导致 404 model_not_found ----
   每个模型名前缀属于某个服务商（agnes- / gpt- / dall-e- / deepseek- 开头），
   Base 属于某个服务商（apihub.agnes-ai.com / api.openai.com / api.deepseek.com）。
   两边对不上（例如 Agnes 的 Base 配 gpt-4o-mini）就换成该 Base 的默认模型。
   用户浏览器里还存着旧配置时，这一步会在迁移/读取时自动纠正，不用用户手动清缓存。 */
var AI_AGNES_TEXT='agnes-3.0-flash', AI_AGNES_IMG='agnes-image-2.5-flash';
/* ---- API Key 清洗：Key 只能是 ASCII（sk- 开头的英文、数字、-、_、.）----
   手机上从聊天记录里粘贴 Key 很容易带进脏字符：中文标点、全角字符、
   零宽空格、换行、前后空格。浏览器发请求前会校验请求头是不是
   ISO-8859-1（Latin-1），但凡有一个脏字符，fetch 在发请求前就直接抛
   "String contains non ISO-8859-1 code point"，拉取模型列表、测试连接、
   对话、生成图片全在同一个地方失败——这就是截图里那个拉取失败的原因。
   清洗规则：全角字符转半角；所有空白、中文、零宽/不可见字符全部去掉，
   只留可打印 ASCII。合法的 Key（sk-…纯英文数字）原样不动。 */
function aiCleanApiKey(k){
var s=String(k||''), out='';
for(var i=0;i<s.length;i++){
var c=s.charCodeAt(i);
if(c>=0xFF01&&c<=0xFF5E)c-=0xFEE0; /* 全角 → 半角 */
else if(c===0x3000)c=0x20; /* 全角空格 → 空格 */
if(c<0x21||c>0x7E)continue; /* 空白、中文、零宽/不可见字符全部去掉 */
out+=String.fromCharCode(c);
}
return out;
}
function aiApiKeyHasJunk(k){return String(k||'')!==aiCleanApiKey(k)}
function aiBaseFamily(base){var b=String(base||'');if(/agnes-ai\.com|apihub/i.test(b))return 'agnes';if(/api\.openai\.com/i.test(b))return 'openai';if(/api\.deepseek\.com/i.test(b))return 'deepseek';return ''}
function aiModelFamily(m){var s=String(m||'');if(/^agnes-/i.test(s))return 'agnes';if(/^gpt-|^dall-e|^o1-|^o3-/i.test(s))return 'openai';if(/^deepseek/i.test(s))return 'deepseek';return ''}
function aiFixModelForBase(base,model,kind){
var m=String(model||'').trim();if(!m)return m;
var bf=aiBaseFamily(base), mf=aiModelFamily(m);
if(bf&&mf&&bf!==mf){
if(bf==='agnes')return kind==='img'?AI_AGNES_IMG:AI_AGNES_TEXT;
if(bf==='openai')return kind==='img'?'dall-e-3':'gpt-4o-mini';
if(bf==='deepseek')return kind==='img'?m:'deepseek-chat';
}
if(kind==='text'&&aiModelKindOf(m)==='image')return bf==='agnes'?AI_AGNES_TEXT:(bf==='openai'?'gpt-4o-mini':m);
if(kind==='img'&&aiModelKindOf(m)!=='image')return bf==='agnes'?AI_AGNES_IMG:(bf==='openai'?'dall-e-3':m);
return m;
}
/* 每次读库时顺手纠正全库的模型名、清洗 Key（只在改动过时才写回，不会反复写 localStorage） */
function aiModelsSanitize(lib){
if(!lib||!Array.isArray(lib.models))return lib;
var changed=false;
lib.models.forEach(function(md){
var nm=aiFixModelForBase(md.base,md.model,'text');
var ni=md.imageModel?aiFixModelForBase(md.base,md.imageModel,'img'):md.imageModel;
if(nm!==md.model||ni!==md.imageModel){md.model=nm;md.imageModel=ni;changed=true}
/* 自愈：之前存进去的 Key 如果带了中文/空格/换行等脏字符（手机粘贴常见），
   在这里自动洗掉——用户下次打开游戏就不用重新粘贴 Key，拉取模型也不再报 ISO-8859-1 错误 */
var nk=aiCleanApiKey(md.apiKey);
if(nk!==md.apiKey){md.apiKey=nk;changed=true}
/* 推理模型会先花大量 token 在隐藏思考上，1200 的旧上限经常把正文 JSON 从中间切断
   （游戏里报“AI 返回的不是合法 JSON”）：还停留在旧上限的条目自动抬到 4000 */
if(!md.maxTokens||md.maxTokens<=1200){md.maxTokens=4000;changed=true}
/* 关闭深度思考开关：老条目没有这个字段时默认开——推理模型的隐藏思考会吃光额度、
   正文生成不出来（用户实测 DeepSeek V4 中招），默认关掉思考更稳 */
if(md.noThink===undefined){md.noThink=true;changed=true}
});
if(changed)aiModelsSave(lib);
return lib;
}
/* ---- 模型库默认条目（只有 Base/模型，没有 Key，Key 永远由用户在设置里填）---- */
function aiModelDefaults(){
var now=Date.now();
return [
{id:'m-agnes',name:'Agnes 默认',type:'both',base:'https://apihub.agnes-ai.com/v1',apiKey:'',model:'agnes-3.0-flash',imageModel:'agnes-image-2.5-flash',temperature:0.9,maxTokens:4000,noThink:true,size:'1024x1024',createdAt:now},
{id:'m-openai',name:'OpenAI',type:'both',base:'https://api.openai.com/v1',apiKey:'',model:'gpt-4o-mini',imageModel:'dall-e-3',temperature:0.9,maxTokens:4000,noThink:true,size:'1024x1024',createdAt:now+1},
{id:'m-deepseek',name:'DeepSeek',type:'text',base:'https://api.deepseek.com/v1',apiKey:'',model:'deepseek-chat',imageModel:'',temperature:0.9,maxTokens:4000,noThink:true,size:'1024x1024',createdAt:now+2}
];
}
function aiModelsRaw(){
try{var v=JSON.parse(localStorage.getItem(AI_MODELS_KEY)||'null');return v&&typeof v==='object'?v:null}catch(e){return null}
}
function aiModelsSave(lib){
try{localStorage.setItem(AI_MODELS_KEY,JSON.stringify(lib))}catch(e){}
return lib;
}
/* 初始化 + 迁移：库不存在时用默认三条建库；旧单配置里有 Key/Base/模型就迁成条目并设为生效 */
function aiModelsEnsure(){
var lib=aiModelsRaw();
if(lib&&Array.isArray(lib.models)&&lib.models.length)return aiModelsSanitize(lib);
lib={v:1,models:aiModelDefaults(),activeTextId:'m-agnes',activeImageId:'m-agnes'};
function migrateOld(key,def,kind){
var raw=null;try{raw=localStorage.getItem(key)}catch(e){}
var saved={};try{saved=raw?JSON.parse(raw):{}}catch(e){}
if(!saved.apiKey&&!saved.base&&!saved.model)return;
var base=saved.base||def.base, model=saved.model||def.model;
var hit=null;
for(var i=0;i<lib.models.length;i++){var cand=lib.models[i];var okKind=kind==='text'?(cand.type==='text'||cand.type==='both'):(cand.type==='image'||cand.type==='both');if(okKind&&cand.base===base&&(!cand.apiKey||!saved.apiKey||cand.apiKey===saved.apiKey)){hit=cand;break}}
if(hit){
if(saved.apiKey)hit.apiKey=aiCleanApiKey(saved.apiKey);
/* 旧配置里的模型名也要过一遍服务商校验：Agnes 的 Base 配 gpt-4o-mini 会 404，
   不能原样迁过来（这就是线上报 model_not_found 的原因） */
if(kind==='text'){if(saved.model)hit.model=aiFixModelForBase(base,saved.model,'text');lib.activeTextId=hit.id}
else{if(saved.model)hit.imageModel=aiFixModelForBase(base,saved.model,'img');lib.activeImageId=hit.id}
}else{
var id='m-mig-'+kind+'-'+Date.now();
lib.models.push({id:id,name:kind==='text'?'已保存的文字 API':'已保存的图片 API',type:kind==='text'?'text':'image',base:base,apiKey:aiCleanApiKey(saved.apiKey),model:kind==='text'?aiFixModelForBase(base,model,'text'):(aiBaseFamily(base)==='agnes'?AI_AGNES_TEXT:(aiBaseFamily(base)==='deepseek'?'deepseek-chat':'gpt-4o-mini')),imageModel:kind==='img'?aiFixModelForBase(base,model,'img'):'',temperature:0.9,maxTokens:4000,noThink:true,size:'1024x1024',createdAt:Date.now()});
if(kind==='text')lib.activeTextId=id;else lib.activeImageId=id;
}
}
migrateOld(AI_CFG_KEY,AI_TEXT_DEFAULTS,'text');
migrateOld(AI_IMG_KEY,AI_IMG_DEFAULTS,'img');
return aiModelsSanitize(aiModelsSave(lib));
}
function aiModelsList(){return aiModelsEnsure().models.slice()}
function aiModelGet(id){
var ms=aiModelsList();
for(var i=0;i<ms.length;i++)if(ms[i].id===id)return ms[i];
return null;
}
function aiModelKindOk(m,kind){
if(!m)return false;
if(kind==='text')return m.type==='text'||m.type==='both';
return m.type==='image'||m.type==='both';
}
function aiModelActive(kind){
var lib=aiModelsEnsure();
var id=kind==='img'?lib.activeImageId:lib.activeTextId;
var m=id?aiModelGet(id):null;
if(m&&aiModelKindOk(m,kind))return m;
for(var i=0;i<lib.models.length;i++)if(aiModelKindOk(lib.models[i],kind))return lib.models[i];
return null;
}
/* 下拉选择用：按 kind 过滤模型库（text → text/both，img → image/both） */
function aiModelsFor(kind){
var lib=aiModelsEnsure();
return lib.models.filter(function(m){return aiModelKindOk(m,kind)});
}
function aiIsImageModelName(n){return /image|dall|gpt-image|flux|midjourney|stable-diffusion|\bsd\b|kolors/i.test(String(n||''))}
function aiIsVideoModelName(n){return /video/i.test(String(n||''))}
/* 按模型名分类：image → 图片，video → 视频（文字/图片都不能用），其余 → 文字 */
function aiModelKindOf(name){
var n=String(name||'');
if(aiIsVideoModelName(n))return 'video';
if(aiIsImageModelName(n))return 'image';
return 'text';
}
function aiModelNewId(){return 'm-'+Date.now().toString(36)+'-'+Math.floor(Math.random()*1296).toString(36)}
function aiModelNormalize(e){
var o={};
o.id=e.id||aiModelNewId();
o.name=String(e.name||'未命名模型').slice(0,24);
o.type=(e.type==='text'||e.type==='image'||e.type==='both')?e.type:'both';
o.base=String(e.base||'').trim();
o.apiKey=aiCleanApiKey(e.apiKey); /* Key 入库前先清洗：去掉粘贴带进的中文/空格/换行/不可见字符 */
/* 模型名按 Base 的服务商纠正（空模型按 Base 给默认，不再一律默认 gpt-4o-mini，
   否则 Agnes 的条目新建时就会带一个 Agnes 上没有的模型） */
o.model=aiFixModelForBase(o.base,String(e.model||'').trim(),'text')||(aiBaseFamily(o.base)==='agnes'?AI_AGNES_TEXT:(aiBaseFamily(o.base)==='deepseek'?'deepseek-chat':'gpt-4o-mini'));
o.imageModel=String(e.imageModel||'').trim()?aiFixModelForBase(o.base,String(e.imageModel||'').trim(),'img'):'';
o.temperature=(e.temperature===undefined||e.temperature===null||e.temperature==='')?0.9:Number(e.temperature);
if(!(o.temperature>=0&&o.temperature<=2))o.temperature=0.9;
o.maxTokens=(e.maxTokens===undefined||e.maxTokens===null||e.maxTokens==='')?4000:parseInt(e.maxTokens,10);
if(!(o.maxTokens>0))o.maxTokens=4000;
o.noThink=e.noThink===undefined?true:!!e.noThink; /* 关闭深度思考：没存过就默认开 */
o.size=/^\d+x\d+$/.test(String(e.size||'').trim())?String(e.size).trim():'1024x1024'; /* m10：图片尺寸必须像 1024x1024，非法回退 */
o.createdAt=e.createdAt||Date.now();
return o;
}
function aiModelAdd(entry){
var lib=aiModelsEnsure();
var m=aiModelNormalize(entry);
lib.models.push(m);
if(aiModelKindOk(m,'text')&&!aiModelGet(lib.activeTextId))lib.activeTextId=m.id;
if(aiModelKindOk(m,'img')&&!aiModelGet(lib.activeImageId))lib.activeImageId=m.id;
aiModelsSave(lib);
return m;
}
function aiModelUpdate(id,patch){
var lib=aiModelsEnsure();
for(var i=0;i<lib.models.length;i++){
if(lib.models[i].id!==id)continue;
var merged={};for(var k in lib.models[i])merged[k]=lib.models[i][k];
for(var p in patch)merged[p]=patch[p];
lib.models[i]=aiModelNormalize(merged);
aiModelsSave(lib);
return lib.models[i];
}
return null;
}
function aiModelDelete(id){
var lib=aiModelsEnsure();
if(lib.models.length<=1)return null;
var idx=-1;
for(var i=0;i<lib.models.length;i++)if(lib.models[i].id===id)idx=i;
if(idx<0)return null;
var gone=lib.models.splice(idx,1)[0];
function firstOk(k){for(var j=0;j<lib.models.length;j++){var mm=lib.models[j];if(k==='text'?(mm.type==='text'||mm.type==='both'):(mm.type==='image'||mm.type==='both'))return mm}return null}
if(lib.activeTextId===id){var t=firstOk('text');lib.activeTextId=t?t.id:''}
if(lib.activeImageId===id){var g=firstOk('img');lib.activeImageId=g?g.id:''}
aiModelsSave(lib);
return gone;
}
function aiModelSetActive(kind,id){
var lib=aiModelsEnsure();
var m=aiModelGet(id);
if(!m||!aiModelKindOk(m,kind))return false;
if(kind==='img')lib.activeImageId=id;else lib.activeTextId=id;
aiModelsSave(lib);
return true;
}
/* ---- 对外读取：优先走模型库（当前生效条目），库为空时回退旧单配置 ---- */
function aiCfgGet(kind){
var m=aiModelActive(kind);
if(m){
var out={};
if(kind==='img'){
/* m11：图片模型为空时按 Base 给默认——Agnes 给 agnes-image-2.5-flash，
   OpenAI 给 dall-e-3，自定义 Base 留空并提示（不能默认 Agnes 的模型，否则必 404） */
var fam=aiBaseFamily(m.base);
out.base=m.base;out.model=m.imageModel?aiFixModelForBase(m.base,m.imageModel,'img'):(fam==='agnes'?AI_AGNES_IMG:(fam==='openai'?'dall-e-3':''));out.size=m.size;out.temperature=m.temperature;out.maxTokens=m.maxTokens}
else{out.base=m.base;out.model=aiFixModelForBase(m.base,m.model,'text');out.temperature=m.temperature;out.maxTokens=m.maxTokens;out.noThink=m.noThink;out.size=m.size}
out.apiKey=m.apiKey||'';
out._modelId=m.id;out._modelName=m.name;
return out;
}
var key=kind==='img'?AI_IMG_KEY:AI_CFG_KEY, def=kind==='img'?AI_IMG_DEFAULTS:AI_TEXT_DEFAULTS, o={};
var raw=null; try{raw=localStorage.getItem(key)}catch(e){}
var saved={}; try{saved=raw?JSON.parse(raw):{}}catch(e){}
for(var k in def)o[k]=saved[k]!==undefined&&saved[k]!==''?saved[k]:def[k];
o.apiKey=aiCleanApiKey(saved.apiKey);
return o;
}
/* 写回：更新当前生效的库条目（保持旧调用点 aiCfgSet('text',{base…}) 继续可用） */
function aiCfgSet(kind,patch){
var m=aiModelActive(kind);
if(m){
var p={};
if(patch.base!==undefined)p.base=patch.base;
if(patch.apiKey!==undefined)p.apiKey=patch.apiKey;
if(kind==='img'){if(patch.model!==undefined)p.imageModel=patch.model;if(patch.size!==undefined)p.size=patch.size}
else{if(patch.model!==undefined)p.model=patch.model;if(patch.temperature!==undefined)p.temperature=patch.temperature;if(patch.maxTokens!==undefined)p.maxTokens=patch.maxTokens;if(patch.noThink!==undefined)p.noThink=patch.noThink}
aiModelUpdate(m.id,p);
return aiCfgGet(kind);
}
var key=kind==='img'?AI_IMG_KEY:AI_CFG_KEY, cur=aiCfgGet(kind);
for(var k in patch)cur[k]=patch[k];
try{localStorage.setItem(key,JSON.stringify(cur))}catch(e){}
return cur;
}
function aiCfgClear(kind){
var m=aiModelActive(kind);
if(m){aiModelUpdate(m.id,{apiKey:''});return}
try{localStorage.removeItem(kind==='img'?AI_IMG_KEY:AI_CFG_KEY)}catch(e){}
}
function aiCfgHasText(){ var c=aiCfgGet('text'); return !!(c.apiKey&&c.base&&c.model); }
function aiCfgHasImage(){ var c=aiCfgGet('img'); return !!(c.apiKey&&c.base&&c.model); }
