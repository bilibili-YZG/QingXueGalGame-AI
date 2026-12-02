// 用法：node tools/analyze-sprites.js [类别] [json]
// 沿剧本所有分支模拟立绘状态（引擎规则：换背景/章节卡/结局自动撤下立绘；CYE 不会让已退场的人复活），报告：
//  [说话无立绘]       常一江/同学说话，但对应立绘不在场
//  [OFF时同学仍在场]  常一江退场了，同学立绘还挂着
const fs=require('fs'),vm=require('vm'),path=require('path');
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const files=[...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m=>m[1]).filter(f=>f!=='js/engine.js');
const ctx={};vm.createContext(ctx);
const hook=`;(function(){var o=_p;_p=function(x){var m=(new Error().stack||'').split('\\n'),at='';for(var i=1;i<m.length;i++){var r=/(\\d[\\w-]*\\.js):(\\d+):\\d+/.exec(m[i]);if(r&&r[1]!=='dsl.js'){at=r[1]+':'+r[2];break}}x.at=at;o(x)}})();`;
files.forEach(f=>{
  let code=fs.readFileSync(path.join(root,f),'utf8');
  if(f==='js/dsl.js')code+=hook;
  vm.runInContext(code,ctx,{filename:path.basename(f)});
});
const S=vm.runInContext('S',ctx),L=vm.runInContext('L',ctx);
const NPN={ljy:'李佳瑜',yxk:'杨小焜',lxt:'刘馨桐',ctr:'陈天睿',zny:'张宁远',zmy:'赵鸣远',wym:'闻一鸣',zzy:'赵子一',gp:'常爷爷'};
const NID={};Object.keys(NPN).forEach(k=>NID[NPN[k]]=k);
const warns=[],seenW=new Set();
function W(cat,c,extra){const key=cat+'|'+c.at+'|'+extra;if(seenW.has(key))return;seenW.add(key);
  let t=typeof c.t==='function'?'(分档文本)':String(c.t||'');warns.push({cat,at:c.at,extra:extra||'',text:t.slice(0,40)})}
const seen=new Set(),stack=[[0,0,'','']];
while(stack.length){
  let [i,cy,np,bg]=stack.pop();
  while(i<S.length){
    const key=i+'|'+cy+'|'+np+'|'+bg;if(seen.has(key))break;seen.add(key);
    const c=S[i];let stop=false;
    switch(c.k){
      case 'bg':if(c.n!==bg){cy=0;np=''}bg=c.n;break;
      case 'cap':cy=0;np='';break;
      case 'cy':if(c.o)cy=1;break;
      case 'cyoff':cy=0;np='';break;
      case 'np':np=c.id;break;
      case 'npoff':np='';break;
      case 'end':stop=true;break;
      case 'goto':i=L[c.l];continue;
      case 'if':stack.push([L[c.l],cy,np,bg]);break;
      case 'choice':
        c.opts.forEach(o=>{stack.push([L[o.l],cy,np,bg]);if(o.rnd)stack.push([L[o.rnd[1]],cy,np,bg])});
        stop=true;break;
      case 'say':{
        const w=c.w;
        if(w==='C'||w==='常一江'){if(!cy)W('说话无立绘',c,'')}
        else if(NID[w]){const id=NID[w];
          if(!np)W('说话无立绘',c,id+'|'+w+'(无同学立绘)');
          else if(np!==id)W('说话无立绘',c,id+'|'+w+'(场上是'+NPN[np]+')');}
        break}
    }
    if(stop)break;i++;
  }
}
const cats=process.argv.slice(2).filter(a=>a!=='json'),asJson=process.argv.includes('json');
const out=warns.filter(w=>!cats.length||cats.includes(w.cat));
if(asJson){console.log(JSON.stringify(out))}
else{const by={};out.forEach(w=>(by[w.cat]=by[w.cat]||[]).push(w));
  Object.keys(by).forEach(k=>{console.log('=== '+k+' ('+by[k].length+') ===');by[k].forEach(w=>console.log(w.at.padEnd(24),(w.extra||'').padEnd(16),'「'+w.text+'」'))});
  if(!out.length)console.log('=== '+(cats[0]||'全部')+' (0) ===\n\n共 0 条')}
