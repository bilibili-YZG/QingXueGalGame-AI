/* 学院路物语 · Service Worker
   外壳（html/css/js）：网络优先，断网时用缓存；素材（图片/音频）：缓存优先。
   VERSION 由 tools/gen-precache.js 自动更新，改过任何文件后请重新运行它。 */
const VERSION='5f3afd6d84';
const SHELL='xyl-shell-'+VERSION, ASSETS='xyl-assets-v1';
self.addEventListener('install',e=>{
  e.waitUntil((async()=>{
    let list=['./','index.html'];
    try{const r=await fetch('precache.json',{cache:'no-store'});if(r.ok)list=(await r.json()).shell}catch(_){}
    const c=await caches.open(SHELL);
    await Promise.all(list.map(u=>c.add(new Request(u,{cache:'reload'})).catch(()=>{})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',e=>{
  e.waitUntil((async()=>{
    for(const k of await caches.keys())if(k.startsWith('xyl-shell-')&&k!==SHELL)await caches.delete(k);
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
  const isAsset=/\/(assets|audio)\//.test(u.pathname);
  if(isAsset){
    e.respondWith((async()=>{
      const hit=await caches.match(u.pathname,{ignoreSearch:true});
      if(hit)return req.headers.get('range')?rangeResp(req,hit):hit;
      const res=await fetch(req);
      if(res.ok&&res.status===200){const c=await caches.open(ASSETS);c.put(u.pathname,res.clone()).catch(()=>{})}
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
