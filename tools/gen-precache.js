// 用法：node tools/gen-precache.js —— 生成 precache.json（外壳文件 + 素材清单），并把 sw.js 的 VERSION 更新为内容哈希。
// 每次改过 html / css / js / 素材之后都要运行一次，已安装的玩家下次联网打开时才会拿到新版本。
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const root=path.join(__dirname,'..');
const walk=d=>fs.readdirSync(path.join(root,d),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(d+'/'+e.name):[d+'/'+e.name]);
const shell=['./','index.html','manifest.webmanifest',...walk('css'),...walk('js'),...walk('icons')];
const assets=[...walk('assets'),...walk('audio')].map(u=>({u,s:fs.statSync(path.join(root,u)).size})).filter(x=>x.s>0);
const h=crypto.createHash('sha1');shell.filter(f=>f!=='./').forEach(f=>h.update(fs.readFileSync(path.join(root,f))));
/* 素材按内容哈希（不只是文件名+大小）：同名文件换了内容、大小没变时，版本也必须变，否则 SW 不更新、旧图一直读缓存。 */
assets.forEach(a=>{h.update(a.u);h.update(fs.readFileSync(path.join(root,a.u)))});
const version=h.digest('hex').slice(0,10);
fs.writeFileSync(path.join(root,'precache.json'),JSON.stringify({version,shell,assets,bytes:assets.reduce((n,a)=>n+a.s,0)}));
const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8').replace(/const VERSION='[^']*';/,"const VERSION='"+version+"';");
fs.writeFileSync(path.join(root,'sw.js'),sw);
console.log('precache.json',shell.length,'个外壳文件,',assets.length,'个素材,',(assets.reduce((n,a)=>n+a.s,0)/1048576).toFixed(1)+'MB, version',version);
