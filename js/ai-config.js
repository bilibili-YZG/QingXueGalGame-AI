/* ---- AI 模式 · 设置（文字生成 API + 图片生成 API）----
   API Key 只存在这台设备的浏览器 localStorage 里，绝不写进代码、
   绝不随存档导出、绝不提交到 GitHub。 */
var AI_CFG_KEY='xyl_ai_cfg', AI_IMG_KEY='xyl_ai_imgcfg';
var AI_TEXT_DEFAULTS={base:'https://apihub.agnes-ai.com/v1',model:'gpt-4o-mini',temperature:0.9,maxTokens:1200};
var AI_IMG_DEFAULTS={base:'https://apihub.agnes-ai.com/v1',model:'dall-e-3',size:'1024x1024'};
var AI_PRESETS={
 agnes:{label:'Agnes（默认）',textBase:'https://apihub.agnes-ai.com/v1',textModel:'gpt-4o-mini',imgBase:'https://apihub.agnes-ai.com/v1',imgModel:'dall-e-3'},
 openai:{label:'OpenAI',textBase:'https://api.openai.com/v1',textModel:'gpt-4o-mini',imgBase:'https://api.openai.com/v1',imgModel:'dall-e-3'},
 deepseek:{label:'DeepSeek（文字）',textBase:'https://api.deepseek.com/v1',textModel:'deepseek-chat',imgBase:'',imgModel:''},
 custom:{label:'自定义 / 其他兼容服务',textBase:'',textModel:'',imgBase:'',imgModel:''}
};
function aiCfgGet(kind){
  var key=kind==='img'?AI_IMG_KEY:AI_CFG_KEY, def=kind==='img'?AI_IMG_DEFAULTS:AI_TEXT_DEFAULTS, out={};
  var raw=null; try{raw=localStorage.getItem(key)}catch(e){}
  var saved={}; try{saved=raw?JSON.parse(raw):{}}catch(e){}
  for(var k in def)out[k]=saved[k]!==undefined&&saved[k]!==''?saved[k]:def[k];
  out.apiKey=saved.apiKey||'';
  return out;
}
function aiCfgSet(kind,patch){
  var key=kind==='img'?AI_IMG_KEY:AI_CFG_KEY, cur=aiCfgGet(kind);
  for(var k in patch)cur[k]=patch[k];
  try{localStorage.setItem(key,JSON.stringify(cur))}catch(e){}
  return cur;
}
function aiCfgClear(kind){ try{localStorage.removeItem(kind==='img'?AI_IMG_KEY:AI_CFG_KEY)}catch(e){} }
function aiCfgHasText(){ var c=aiCfgGet('text'); return !!(c.apiKey&&c.base&&c.model); }
function aiCfgHasImage(){ var c=aiCfgGet('img'); return !!(c.apiKey&&c.base&&c.model); }
