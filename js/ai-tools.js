/* ---- AI 模式 · 工具分发器（唯一入口 callTool）----
   提示词里列出的函数，和这里支持的函数一一对应，名字与参数完全相同。
   分发器只做三件事：校验参数（名字必须在素材目录里）、执行、返回结果。
   不在表里的工具一律拒绝；参数非法时回退到 keep / 默认值，绝不崩溃。

   工具一览（完整说明见 README-AI.md）：
   speak(speaker, dialogue)          说一句台词
   narrate(text)                     显示一段旁白
   switchScene(background)           切换场景/背景
   switchMusic(bgm)                  切换音乐/BGM
   switchSprite(id, expression, position)  切换角色立绘
   hideSprite(id)                    撤下立绘
   addAffection(id, delta)           好感增减（每回合每人 -5..+5）
   giveOptions(options)              给出 2~4 个选项
   generateCG(prompt, moment)        按剧情生成 CG（图片 API，未配置时跳过）
   showCG(nameOrUrl, caption)        全屏显示一张 CG（已有 cg_* 或刚生成的图）
   endGame(endingId, epilogue)       打出 AI 结局，结束本局
*/
var AI_TOOLS=[
 {name:'speak',desc:'说一句台词。speaker 用角色代号：C=常一江，P=玩家，ljy/yxk/lxt/ctr/zny/zmy/wym/zzy/gp=对应同学/爷爷。',params:{speaker:'string（必填，见上）',dialogue:'string（必填，台词本身，不要带说话人名字）'},ex:{name:'speak',args:{speaker:'C',dialogue:'……豆浆。它自己扑上来的。'}}},
 {name:'narrate',desc:'显示一段旁白（没有说话人，描写场景/心理/时间流逝）。',params:{text:'string（必填）'},ex:{name:'narrate',args:{text:'九月的风里，还夹着一点没来得及收走的夏天。'}}},
 {name:'switchScene',desc:'切换场景/背景。background 必须是 AI_BG 目录里的名字（见素材目录），或 keep（保持当前场景）。',params:{background:'string（必填，见素材目录或 keep）'},ex:{name:'switchScene',args:{background:'07_school_gate_sakura'}}},
 {name:'switchMusic',desc:'切换音乐/BGM。bgm 必须是 AI_BGM 目录里的名字，或 keep。',params:{bgm:'string（必填，见素材目录或 keep）'},ex:{name:'switchMusic',args:{bgm:'Cozy1'}}},
 {name:'switchSprite',desc:'切换角色立绘。id 是角色代号（cyj=常一江主角立绘，ljy/yxk/lxt/ctr/zny/zmy/wym/zzy/gp=同学/爷爷）；expression 是表情（nrm 平常 / hap 开心 / shy 害羞 / sur 惊讶 / ann 生气 / irr 不耐烦 / dis 嫌弃 / cry 哭），必须是该角色实际有的表情，否则自动回退到 nrm；position 是 left（常一江在右）/ right（常一江在左）/ center。',params:{id:'string（必填）',expression:'string（必填）',position:'string（left|right|center，默认 left）'},ex:{name:'switchSprite',args:{id:'ljy',expression:'hap',position:'left'}}},
 {name:'hideSprite',desc:'撤下某个角色的立绘（该角色离场）。',params:{id:'string（必填）'},ex:{name:'hideSprite',args:{id:'ljy'}}},
 {name:'addAffection',desc:'好感增减。id 是角色代号（cyj=常一江主角好感，ljy 等是其他角色）；delta 是整数，每回合每人只能 -5..+5，超出会被截断；好感总分范围 -16..72。温柔/帮忙/真心话加好感，伤人/冷漠/食言扣好感。',params:{id:'string（必填）',delta:'number（必填，-5..+5）'},ex:{name:'addAffection',args:{id:'cyj',delta:2}}},
 {name:'giveOptions',desc:'给出 2~4 个选项，让玩家选下一步。每个选项只有文字；不要在这里写选项的后果。',params:{options:'array（必填，2~4 个字符串）'},ex:{name:'giveOptions',args:{options:['「赔你一杯豆浆吧。」','默默递上一包纸巾','「带我一程，我不认路！」']}}},
 {name:'generateCG',desc:'按当前/接下来的剧情生成一张 CG（关键时刻才用：新场景、情感高峰、结局）。prompt 用中文详细描写画面：谁在场、什么表情、什么场景、什么气氛、画风要和本作一致（清新校园、水彩感）。kind 只能是 cg。图片 API 未配置时会自动跳过，不会报错。',params:{prompt:'string（必填，画面描述）',moment:'string（必填，这张 CG 对应的剧情时刻，如“雨天共伞”）',kind:'string（固定为 cg）'},ex:{name:'generateCG',args:{prompt:'黄昏的樱花校门下，常一江和转学生并肩站着，两人共撑一把伞，清新校园水彩风格',moment:'雨天共伞',kind:'cg'}}},
 {name:'showCG',desc:'全屏显示一张 CG。nameOrUrl 可以是已有的 CG 名字（cg_gate/cg_storm/cg_sunrise/cg_umbrella），或 generateCG 刚返回的图片地址。',params:{nameOrUrl:'string（必填）',caption:'string（可选，CG 下方的小字）'},ex:{name:'showCG',args:{nameOrUrl:'cg_umbrella',caption:'一把伞，两个人'}}},
 {name:'endGame',desc:'打出 AI 结局，结束本局。endingId 只能是 AI_ENDINGS 里的 id：ai_good（真爱）/ ai_friend（友情）/ ai_distant（疏远）/ ai_funny（搞笑）/ ai_bitter（苦涩）/ ai_open（开放）。epilogue 是结局尾声文字。',params:{endingId:'string（必填）',epilogue:'string（必填，结局尾声）'},ex:{name:'endGame',args:{endingId:'ai_good',epilogue:'樱花落下来的时候，他终于把那句话说出口了。'}}}
];
var AI_TOOL_NAMES=AI_TOOLS.map(function(t){return t.name});
/* callTool(name, args, ctx)：ctx 由 ai-ui.js 传入，含 bridge/状态/回调。
   返回 {ok:true, ...} 或 {ok:false, error}；绝不抛错。 */
function callTool(name,args,ctx){
  args=args||{}; ctx=ctx||{};
  var B=ctx.bridge||{};
  function ok(extra){var r={ok:true,tool:name};if(extra)for(var k in extra)r[k]=extra[k];return r}
  function fail(err){return {ok:false,tool:name,error:err}}
  try{
    switch(name){
      case 'speak':{
        if(!args.dialogue)return fail('缺少 dialogue');
        var sp=args.speaker||'';
        if(SP_EAKER_OK(sp))return ok({speaker:sp,dialogue:String(args.dialogue)});
        return fail('speaker 不合法：'+sp);
      }
      case 'narrate':{
        if(!args.text)return fail('缺少 text');
        return ok({text:String(args.text)});
      }
      case 'switchScene':{
        var bg=args.background||'keep';
        if(bg==='keep')return ok({background:'keep'});
        if(AI_BG_NAMES.indexOf(bg)<0)return ok({background:'keep',warn:'背景不在目录里，已保持当前场景：'+bg});
        if(B.setBg)B.setBg(bg);
        if(ctx.state)ctx.state.bg=bg;
        return ok({background:bg});
      }
      case 'switchMusic':{
        var m=args.bgm||'keep';
        if(m==='keep')return ok({bgm:'keep'});
        if(AI_BGM_NAMES.indexOf(m)<0)return ok({bgm:'keep',warn:'音乐不在目录里，已保持：'+m});
        if(B.playBgm)B.playBgm(m);
        if(ctx.state)ctx.state.bgm=m;
        return ok({bgm:m});
      }
      case 'switchSprite':{
        var id=args.id||'', ex=args.expression||'nrm', pos=args.position||'left';
        if(!id)return fail('缺少 id');
        if(id==='cyj'||id==='C'){
          if(EXPRESSIONS.indexOf(ex)<0)ex='nrm';
          if(B.setProtagonist)B.setProtagonist(ex);
          if(ctx.state){ctx.state.cy={on:true,o:'sch',e:ex}}
          return ok({id:'cyj',expression:ex});
        }
        if(!CHARACTERS[id]||!CHARACTERS[id].sprite)return fail('没有这个角色的立绘：'+id);
        var allowed=NPC_EXPR[id]||['nrm'];
        if(allowed.indexOf(ex)<0)ex='nrm';
        if(pos!=='left'&&pos!=='right'&&pos!=='center')pos='left';
        if(B.setNPC)B.setNPC(id,ex,pos==='right'?'r':'l');
        if(ctx.state){ctx.state.np={on:true,id:id,e:ex,side:pos==='right'?'r':'l'}}
        return ok({id:id,expression:ex,position:pos});
      }
      case 'hideSprite':{
        var hid=args.id||'';
        if(!hid)return fail('缺少 id');
        if(hid==='cyj'||hid==='C'){if(B.hideProtagonist)B.hideProtagonist();if(ctx.state)ctx.state.cy.on=false;return ok({id:'cyj'})}
        if(B.hideNPC)B.hideNPC();if(ctx.state)ctx.state.np.on=false;
        return ok({id:hid});
      }
      case 'addAffection':{
        var aid=args.id||'', d=Math.round(+args.delta||0);
        if(!aid)return fail('缺少 id');
        if(!CHARACTERS[aid]&&aid!=='cyj')return fail('没有这个角色：'+aid);
        if(d>5)d=5;if(d<-5)d=-5;
        if(ctx.state){
          ctx.state.aff=ctx.state.aff||{};
          var cur=ctx.state.aff[aid]||0, nv=Math.max(-16,Math.min(72,cur+d));
          ctx.state.aff[aid]=nv;
          if(aid==='cyj'&&B.setAff)B.setAff(nv);
          if(ctx.onAffection)ctx.onAffection(aid,d,nv);
          return ok({id:aid,delta:d,now:nv});
        }
        return ok({id:aid,delta:d});
      }
      case 'giveOptions':{
        var opts=args.options;
        if(!opts||!opts.length)return fail('缺少 options');
        if(typeof opts[0]==='object')opts=opts.map(function(o){return o.text||''});
        opts=opts.map(function(s){return String(s)}).filter(function(s){return s});
        if(opts.length<2)return fail('选项至少 2 个');
        if(opts.length>4)opts=opts.slice(0,4);
        if(ctx.state)ctx.state.options=opts;
        return ok({options:opts});
      }
      case 'generateCG':{
        if(!args.prompt)return fail('缺少 prompt');
        if(ctx.requestImage){ctx.requestImage(String(args.prompt),args.moment||'',args.kind||'cg')}
        return ok({queued:true,moment:args.moment||''});
      }
      case 'showCG':{
        var u=args.nameOrUrl||'';
        if(!u)return fail('缺少 nameOrUrl');
        if(ctx.showCG)ctx.showCG(u,args.caption||'');
        return ok({shown:u});
      }
      case 'endGame':{
        var eid=args.endingId||'';
        if(!AI_ENDINGS[eid])return fail('endingId 不在 AI_ENDINGS 里：'+eid);
        if(ctx.endGame)ctx.endGame(eid,args.epilogue||'');
        return ok({endingId:eid});
      }
      default:return fail('不支持的工具：'+name);
    }
  }catch(e){return {ok:false,tool:name,error:String(e&&e.message||e)}}
}
function SP_EAKER_OK(sp){return sp===''||sp==='C'||sp==='P'||!!CHARACTERS[sp]}
