/* ---- AI 模式 · 设置（文字生成 API + 图片生成 API + AI 模型库）----
   API Key 只存在这台设备的浏览器 localStorage 里，绝不写进代码、
   绝不随存档导出、绝不提交到 GitHub。
   模型库：localStorage 键 xyl_ai_models，存多个模型条目；
   每条含名字、类型（text/image/both）、Base、Key、模型名、
   Temperature / MaxTokens（文字）、Size（图片）。
   文字用当前生效的文字模型，图片用当前生效的图片模型；
   旧的单配置键 xyl_ai_cfg / xyl_ai_imgcfg 只作迁移来源和回退。 */
var AI_CFG_KEY='xyl_ai_cfg', AI_IMG_KEY='xyl_ai_imgcfg', AI_MODELS_KEY='xyl_ai_models';
var AI_TEXT_DEFAULTS={base:'https://apihub.agnes-ai.com/v1',model:'agnes-3.0-flash',temperature:0.9,maxTokens:1200};
var AI_IMG_DEFAULTS={base:'https://apihub.agnes-ai.com/v1',model:'agnes-image-2.5-flash',size:'1024x1024'};
var AI_PRESETS={
 agnes:{label:'Agnes（默认）',textBase:'https://apihub.agnes-ai.com/v1',textModel:'agnes-3.0-flash',imgBase:'https://apihub.agnes-ai.com/v1',imgModel:'agnes-image-2.5-flash'},
 openai:{label:'OpenAI',textBase:'https://api.openai.com/v1',textModel:'gpt-4o-mini',imgBase:'https://api.openai.com/v1',imgModel:'dall-e-3'},
 deepseek:{label:'DeepSeek（文字）',textBase:'https://api.deepseek.com/v1',textModel:'deepseek-chat',imgBase:'',imgModel:''},
 custom:{label:'自定义 / 其他兼容服务',textBase:'',textModel:'',imgBase:'',imgModel:''}
};
/* ---- 模型库默认条目（只有 Base/模型，没有 Key，Key 永远由用户在设置里填）---- */
function aiModelDefaults(){
var now=Date.now();
return [
{id:'m-agnes',name:'Agnes 默认',type:'both',base:'https://apihub.agnes-ai.com/v1',apiKey:'',model:'agnes-3.0-flash',imageModel:'agnes-image-2.5-flash',temperature:0.9,maxTokens:1200,size:'1024x1024',createdAt:now},
{id:'m-openai',name:'OpenAI',type:'both',base:'https://api.openai.com/v1',apiKey:'',model:'gpt-4o-mini',imageModel:'dall-e-3',temperature:0.9,maxTokens:1200,size:'1024x1024',createdAt:now+1},
{id:'m-deepseek',name:'DeepSeek',type:'text',base:'https://api.deepseek.com/v1',apiKey:'',model:'deepseek-chat',imageModel:'',temperature:0.9,maxTokens:1200,size:'1024x1024',createdAt:now+2}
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
if(lib&&Array.isArray(lib.models)&&lib.models.length)return lib;
lib={v:1,models:aiModelDefaults(),activeTextId:'m-agnes',activeImageId:'m-agnes'};
function migrateOld(key,def,kind){
var raw=null;try{raw=localStorage.getItem(key)}catch(e){}
var saved={};try{saved=raw?JSON.parse(raw):{}}catch(e){}
if(!saved.apiKey&&!saved.base&&!saved.model)return;
var base=saved.base||def.base, model=saved.model||def.model;
var hit=null;
for(var i=0;i<lib.models.length;i++){var cand=lib.models[i];var okKind=kind==='text'?(cand.type==='text'||cand.type==='both'):(cand.type==='image'||cand.type==='both');if(okKind&&cand.base===base&&(!cand.apiKey||!saved.apiKey||cand.apiKey===saved.apiKey)){hit=cand;break}}
if(hit){
if(saved.apiKey)hit.apiKey=saved.apiKey;
if(kind==='text'){if(saved.model)hit.model=saved.model;lib.activeTextId=hit.id}
else{if(saved.model)hit.imageModel=saved.model;lib.activeImageId=hit.id}
}else{
var id='m-mig-'+kind+'-'+Date.now();
lib.models.push({id:id,name:kind==='text'?'已保存的文字 API':'已保存的图片 API',type:kind==='text'?'text':'image',base:base,apiKey:saved.apiKey||'',model:kind==='text'?model:'gpt-4o-mini',imageModel:kind==='img'?model:'',temperature:0.9,maxTokens:1200,size:'1024x1024',createdAt:Date.now()});
if(kind==='text')lib.activeTextId=id;else lib.activeImageId=id;
}
}
migrateOld(AI_CFG_KEY,AI_TEXT_DEFAULTS,'text');
migrateOld(AI_IMG_KEY,AI_IMG_DEFAULTS,'img');
return aiModelsSave(lib);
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
o.apiKey=String(e.apiKey||'');
o.model=String(e.model||'gpt-4o-mini').trim()||'gpt-4o-mini';
o.imageModel=String(e.imageModel||'').trim();
o.temperature=(e.temperature===undefined||e.temperature===null||e.temperature==='')?0.9:Number(e.temperature);
if(!(o.temperature>=0&&o.temperature<=2))o.temperature=0.9;
o.maxTokens=(e.maxTokens===undefined||e.maxTokens===null||e.maxTokens==='')?1200:parseInt(e.maxTokens,10);
if(!(o.maxTokens>0))o.maxTokens=1200;
o.size=String(e.size||'1024x1024').trim()||'1024x1024';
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
if(kind==='img'){out.base=m.base;out.model=m.imageModel||AI_IMG_DEFAULTS.model;out.size=m.size;out.temperature=m.temperature;out.maxTokens=m.maxTokens}
else{out.base=m.base;out.model=m.model;out.temperature=m.temperature;out.maxTokens=m.maxTokens;out.size=m.size}
out.apiKey=m.apiKey||'';
out._modelId=m.id;out._modelName=m.name;
return out;
}
var key=kind==='img'?AI_IMG_KEY:AI_CFG_KEY, def=kind==='img'?AI_IMG_DEFAULTS:AI_TEXT_DEFAULTS, o={};
var raw=null; try{raw=localStorage.getItem(key)}catch(e){}
var saved={}; try{saved=raw?JSON.parse(raw):{}}catch(e){}
for(var k in def)o[k]=saved[k]!==undefined&&saved[k]!==''?saved[k]:def[k];
o.apiKey=saved.apiKey||'';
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
else{if(patch.model!==undefined)p.model=patch.model;if(patch.temperature!==undefined)p.temperature=patch.temperature;if(patch.maxTokens!==undefined)p.maxTokens=patch.maxTokens}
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
