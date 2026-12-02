#!/usr/bin/env python3
"""把模块化项目打成单个 dist/index.html（CSS/JS 内联，场景与立绘转 base64 注入 ASSETS）。
用法：python3 tools/build-single.py   需要：Pillow 非必需，仅标准库。"""
import re,base64,os,json
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
h=open(os.path.join(root,'index.html'),encoding='utf-8').read()
h=re.sub(r'<link rel="stylesheet" href="([^"]+)">',lambda m:'<style>'+open(os.path.join(root,m.group(1)),encoding='utf-8').read()+'</style>',h)
assets={}
for d in ('bg','sprites','cg'):
    for f in os.listdir(os.path.join(root,'assets',d)):
        n,ext=os.path.splitext(f);p=os.path.join(root,'assets',d,f)
        if os.path.getsize(p)==0:continue
        assets[n]='data:image/%s;base64,%s'%('png' if ext=='.png' else 'webp',base64.b64encode(open(p,'rb').read()).decode())
def sub(m):
    src=m.group(1);code=open(os.path.join(root,src),encoding='utf-8').read()
    if src=='js/config.js':code='var ASSETS=%s;\n'%json.dumps(assets)
    return '<script>'+code+'</script>'
h=re.sub(r'<script src="([^"]+)"></script>',sub,h)
os.makedirs(os.path.join(root,'dist'),exist_ok=True)
open(os.path.join(root,'dist','index.html'),'w',encoding='utf-8').write(h)
print('dist/index.html',len(h)//1024,'KB（音频仍需放在 audio/ 目录）')
