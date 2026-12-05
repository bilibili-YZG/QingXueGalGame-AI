/* 学院路物语 · Service Worker
   外壳（html/css/js）：网络优先，断网时用缓存；素材（图片/音频）：缓存优先。
   VERSION 由 tools/gen-precache.js 自动更新（内容哈希：任何文件一改版本就变），改过任何文件后请重新运行它。
   资源缓存名带 VERSION（xyl-assets-<VERSION>）：版本一变旧缓存就作废，同名立绘换了新版也不会再读旧图。
   以前的固定名 xyl-assets-v1 是必现 bug：旧图一旦进缓存就一直用旧的，新版推上去也换不掉。
   清理分三层：install/activate 时清旧版本缓存；每次打开页面（导航请求）时清一次；每次 SW 唤醒后第一次拉素材前也清一次。
   兜底：如果 precache.json 里的 version 和本 SW 的 VERSION 对不上（比如只推了清单没推 sw.js），
   拉到新 version 时立刻清掉旧资源缓存，强制重新拉取。 */
const VERSION='71711d31ec';
const SHELL='xyl-shell-'+VERSION, ASSETS='xyl-assets-'+VERSION;
async function dropStaleAssetCaches(){
  for(const k of await caches.keys())if(k.startsWith('xyl-assets-')&&k!==ASSETS)await caches.delete(k);
}
let stalePurged=false;
async function purgeStaleOnce(){
  if(stalePurged)return;stalePurged=true;
  try{await dropStaleAssetCaches()}catch(_){}
}
self.addEventListener('install',e=>{
  e.waitUntil((async()=>{
    let list=['./','index.html'];
    try{const r=await fetch('precache.json',{cache:'no-store'});if(r.ok){const j=await r.json();list=j.shell;if(j.version&&j.version!==VERSION)await dropStaleAssetCaches()}}catch(_){}
    const c=await caches.open(SHELL);
    await Promise.all(list.map(u=>c.add(new Request(u,{cache:'reload'})).catch(()=>{})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',e=>{
  e.waitUntil((async()=>{
    for(const k of await caches.keys())if((k.startsWith('xyl-shell-')&&k!==SHELL)||(k.startsWith('xyl-assets-')&&k!==ASSETS))await caches.delete(k);
    await self.clients.claim();
  })());
});
async function rangeResp(req,res){
  const m=/bytes=(\d*)-(\d*)/.exec(req.headers.get('range')||'');if(!m)return res;
  const buf=await res.arrayBuffer(),size=buf.byteLength,start=m[1]?+m[1]:0,end=m[2]?Math.min(+m[2],size-1):size-1;
  return new Response(buf.slice(start,end+1),{status:206,statusText:'Partial Content',headers:{'Content-Type':res.headers.get('Content-Type')||'audio/mpeg','Content-Range':'bytes '+start+'-'+end+'/'+size,'Content-Length':String(end-start+1),'Accept-Ranges':'bytes'}});
}
self.addEventListener('fetch',e=>{
  const req=e.request,u=new URL(req.url);
  if(req.method!=='GET'||u.origin!==location.origin)return;
  if(req.mode==='navigate')e.waitUntil(purgeStaleOnce());
  if(u.pathname.endsWith('precache.json')){
    /* 清单本身永远走网络：拿到新 version 就清旧资源缓存，兜底。断网时用缓存里的那份。 */
    e.respondWith((async()=>{
      try{
        const res=await fetch(req,{cache:'no-store'});
        if(res.ok){const j=await res.clone().json().catch(()=>null);if(j&&j.version&&j.version!==VERSION)await dropStaleAssetCaches();return res}
      }catch(_){}
      return (await caches.match(req,{ignoreSearch:true}))||Response.error();
    })());
    return;
  }
  const isAsset=/\/(assets|audio)\//.test(u.pathname);
  if(isAsset){
    e.respondWith((async()=>{
      await purgeStaleOnce(); /* 每次 SW 唤醒后第一次拉素材前，先清掉旧版本资源缓存（比如 xyl-assets-v1） */
      /* 页面给素材 URL 带的 ?v= 若和本 SW 的 VERSION 对不上，说明页面和 SW 新旧不一致（更新传播窗口）：
         绝不能按路径名供缓存里的旧图，直接走网络拿服务器上的现行版本，也别把异版本图写进本版本缓存。 */
      const wantV=u.searchParams.get('v');
      const mismatch=!!wantV&&wantV!==VERSION;
      if(!mismatch){
        const hit=await caches.match(u.pathname,{ignoreSearch:true});
        if(hit)return req.headers.get('range')?rangeResp(req,hit):hit;
      }
      const res=await fetch(req);
      if(res.ok&&res.status===200&&!mismatch){const c=await caches.open(ASSETS);c.put(u.pathname,res.clone()).catch(()=>{})}
      return res;
    })());
  }else{
    e.respondWith((async()=>{
      try{
        const res=await fetch(req);
        if(res.ok){const c=await caches.open(SHELL);c.put(req,res.clone()).catch(()=>{})}
        return res;
      }catch(_){
        return (await caches.match(req,{ignoreSearch:true}))||(await caches.match('index.html'))||Response.error();
      }
    })());
  }
});
