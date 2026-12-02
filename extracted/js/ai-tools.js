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
   giveOptions(options)              给出 2~6 个选项
   giveItem(name, desc, to, imagePrompt)  给玩家/角色一件道具（进背包，可配图）
   showItem(id/name)               展示背包里已有的道具
   generateCG(prompt, moment)        按剧情生成 CG（图片 API，未配置时跳过）
   showCG(nameOrUrl, caption)        全屏显示一张 CG（已有 cg_* 或刚生成的图）
   endGame(endingId, epilogue)       打出 AI 结局，结束本局
*/
var AI_TOOLS=[
 {name:'speak',viaField:true,desc:'说一句台词。speaker 用角色代号：C=常一江，P=玩家，ljy/yxk/lxt/ctr/zny/zmy/wym/zzy/gp=对应同学/爷爷。性转后的角色说话仍用原来代号（比如性转后的赵鸣远仍用 zmy，不要写 zmyx）。',params:{speaker:'string（必填，见上）',dialogue:'string（必填，台词本身，不要带说话人名字）'},ex:{name:'speak',args:{speaker:'C',dialogue:'……豆浆。它自己扑上来的。'}}},
 {name:'narrate',viaField:true,desc:'显示一段旁白（没有说话人，描写场景/心理/时间流逝）。',params:{text:'string（必填）'},ex:{name:'narrate',args:{text:'九月的风里，还夹着一点没来得及收走的夏天。'}}},
 {name:'switchScene',desc:'切换场景/背景。background 必须是素材目录（系统提示词第七节）里的背景名，或 keep（保持当前背景）。换了背景记得让不在这个场景的人 hideSprite。',params:{background:'string（必填，见素材目录或 keep）'},ex:{name:'switchScene',args:{background:'07_school_gate_sakura'}}},
 {name:'switchMusic',desc:'切换音乐/BGM。bgm 必须是素材目录里的音乐名，或 keep（保持当前音乐）。',params:{bgm:'string（必填，见素材目录或 keep）'},ex:{name:'switchMusic',args:{bgm:'Cozy1'}}},
 {name:'switchSprite',desc:'让一个角色上场/换表情。id=cyj 是主角常一江（画面中央大立绘）：可选 outfit 换装（sch 校服 / rst 运动服 / cas 便服·米色卫衣（男）或淡紫卫衣（女）/ cas2 便服·黑色卫衣 / jul 朱丽叶戏服 / mad 男娘，jul 与 mad 只有男生版，女生常一江只有 sch、rst、cas、cas2），不写 outfit 就保持当前服装；表情 nrm 平常 / hap 开心 / shy 害羞 / sur 惊讶 / ann 生气 / irr 不耐烦 / dis 嫌弃 / cry 哭（jul 只有 nrm/hap/shy/sur/cry；mad 只有 nrm/hap/ann/shy/sur/cry，没有的表情自动回退 nrm）。id 是同学/爷爷代号时是小立绘，同屏只能站一个同学（新上场的会顶掉旧的）；表情只能用该角色实际有的（见素材目录），没有的自动回退 nrm；position 只有 left（同学站左、常一江在右）或 right（同学站右、常一江在左）；swapped=true 表示该角色喝了药水/汽水性转：同学（只有 ljy/yxk/lxt/ctr/zny/zmy 有性转立绘，六位同学的性转版 8 个表情全有）；对常一江 cyj 传 swapped:true 是让他在剧情里喝下神秘小药水变成女生，false 变回男生（和玩家点药水面板、从背包里给他喝药水走同一套记录，性别状态/变性次数/剧情记录都会记）。不写则保持原状。',params:{id:'string（必填）',expression:'string（必填）',outfit:'string（可选，仅 id=cyj：sch|rst|cas|cas2|jul|mad）',position:'string（可选，left|right，默认 left，仅同学）',swapped:'boolean（可选，同学或主角 cyj）'},ex:{name:'switchSprite',args:{id:'ljy',expression:'hap',position:'left'}}},
 {name:'hideSprite',desc:'撤下某个角色的立绘（该角色离场）。',params:{id:'string（必填）'},ex:{name:'hideSprite',args:{id:'ljy'}}},
 {name:'addAffection',desc:'好感增减。id 是角色代号（cyj=常一江主角好感，ljy 等是其他角色）；delta 是整数，每回合每人只能 -5..+5，超出会被截断；好感总分范围 -16..72。温柔/帮忙/真心话加好感，伤人/冷漠/食言扣好感。',params:{id:'string（必填）',delta:'number（必填，-5..+5）'},ex:{name:'addAffection',args:{id:'cyj',delta:2}}},
 {name:'giveItem',desc:'给玩家（或某个角色）一件道具，例如一杯豆浆、一个 U 盘、一张纸条。道具会进背包（道具面板里能看到），存进 AI 存档，下一回合的上下文会列出已有道具，AI 可以让角色使用或提到它。想给道具配一张小图时填 imagePrompt（用图片 API 生成，失败就只显示文字，不会卡住）；不填就只有文字。道具本身不加好感——想让道具带来好感变化时，再调一次 addAffection。',params:{name:'string（必填，道具名，如“一杯热豆浆”）',desc:'string（必填，一句话说明这是什么，有什么用）',to:'string（可选，给谁：player=玩家，cyj=常一江，或其他角色代号，默认 player）',imagePrompt:'string（可选，道具小图的画面描述，如“一杯冒着热气的豆浆，卡通贴纸风格”）'},ex:{name:'giveItem',args:{name:'一杯热豆浆',desc:'常一江请的豆浆，还冒着热气',to:'player',imagePrompt:'一杯冒着热气的豆浆，卡通贴纸风格'}}},
 {name:'showItem',desc:'把背包里已有的某件道具拿出来展示（有图就显示图，没图就显示名字和说明）。id 或 name 二选一填。',params:{id:'string（可选，道具 id）',name:'string（可选，道具名）'},ex:{name:'showItem',args:{name:'一杯热豆浆'}}},
 {name:'giveOptions',viaField:true,desc:'给出 2~6 个选项，让玩家选下一步。每个选项只有文字；不要在这里写选项的后果。',params:{options:'array（必填，2~6 个字符串）'},ex:{name:'giveOptions',args:{options:['「赔你一杯豆浆吧。」','默默递上一包纸巾','「带我一程，我不认路！」']}}},
 {name:'generateCG',desc:'按当前/接下来的剧情生成一张 CG（关键时刻才用：新场景、情感高峰、结局）。prompt 用中文详细描写画面：谁在场、什么表情、什么场景、什么气氛、画风要和本作一致（清新校园、水彩感）。kind 只能是 cg。图片 API 未配置时会自动跳过，不会报错。如果 CG 没生成（没配图片 API 或生成失败），剧情照常继续，不要在台词里提 CG、不要追问、不要重画同一张。同一个场景、同一时刻不要重复生成 CG；已经生成过的画面不要再画一遍，想换画面就等场景或剧情明显变了再生成。',params:{prompt:'string（必填，画面描述）',moment:'string（必填，这张 CG 对应的剧情时刻，如“雨天共伞”）',kind:'string（固定为 cg）'},ex:{name:'generateCG',args:{prompt:'黄昏的樱花校门下，常一江和转学生并肩站着，两人共撑一把伞，清新校园水彩风格',moment:'雨天共伞',kind:'cg'}}},
 {name:'showCG',desc:'全屏弹出一张已有的 CG 大图。nameOrUrl 只填已有的 CG 名字（cg_gate/cg_storm/cg_sunrise/cg_umbrella）。generateCG 画好的图会自动全屏显示，不需要再调 showCG。',params:{nameOrUrl:'string（必填）',caption:'string（可选，CG 下方的小字）'},ex:{name:'showCG',args:{nameOrUrl:'cg_umbrella',caption:'一把伞，两个人'}}},
 {name:'endGame',viaField:true,desc:'打出 AI 结局，结束本局。endingId 只能是素材目录里列的 AI 结局 id：ai_good（真爱）/ ai_friend（友情）/ ai_distant（疏远）/ ai_funny（搞笑）/ ai_bitter（苦涩）/ ai_open（开放）。epilogue 是结局尾声文字。',params:{endingId:'string（必填）',epilogue:'string（必填，结局尾声）'},ex:{name:'endGame',args:{endingId:'ai_good',epilogue:'樱花落下来的时候，他终于把那句话说出口了。'}}}
];
var AI_TOOL_NAMES=AI_TOOLS.map(function(t){return t.name});
/* 主角各服装实际有的表情；有性转（x）立绘的六位同学性转版都是 8 个表情 */
var AI_CY_OUTFIT_EXPR={sch:['nrm','hap','shy','sur','ann','irr','dis','cry'],rst:['nrm','hap','shy','sur','ann','irr','dis','cry'],cas:['nrm','hap','shy','sur','ann','irr','dis','cry'],cas2:['nrm','hap','shy','sur','ann','irr','dis','cry'],jul:['nrm','hap','shy','sur','cry'],mad:['nrm','hap','ann','shy','sur','cry']};
var AI_SWAPPABLE=['ljy','yxk','lxt','ctr','zny','zmy'];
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
        /* m1：'C'/'P' 在这里归一化成 cyj/player，别让两套代号在 history 里混着跑 */
        if(sp==='C')sp='cyj';if(sp==='P')sp='player';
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
          var curO=(ctx.state&&ctx.state.cy&&ctx.state.cy.o)||'sch', V0=B.getV?B.getV():null;
          var girl=(ctx.state&&ctx.state.sex==='g')||(V0&&V0.sex==='g');
          var genderChanged=false;
          if(args.swapped!==undefined&&args.swapped!==null){
            var _toGirl=(args.swapped===true||args.swapped==='true');
            if(girl!==_toGirl){
              /* 主角在剧情里喝药水变性：走和药水面板同一套（引擎 swapGender + genderLog + 闪光特效），
                 只是 via 记成“剧情药水”，和玩家点的“药水”区分开。重复传同一个值不记、不闪。 */
              if(B.swapGender){var _sex=B.swapGender();if(ctx.state)ctx.state.sex=_sex;girl=(_sex==='g')}
              else if(ctx.state){ctx.state.sex=_toGirl?'g':'b';girl=_toGirl}
              if(B.fx)B.fx('flash');if(B.sfx)B.sfx('magic');
              if(ctx.state){
                if(!Array.isArray(ctx.state.genderLog))ctx.state.genderLog=[];
                ctx.state.genderLog.push({id:'cyj',from:_toGirl?'男':'女',to:_toGirl?'女':'男',turn:ctx.turnNo||((ctx.state.turn||0)+1),via:'剧情药水'});
              }
              genderChanged=true;
            }
          }
          var outfit=args.outfit||((V0&&V0.cd)?V0.cd:curO), warn='';
          if(['sch','rst','cas','cas2','jul','mad'].indexOf(outfit)<0){warn='outfit 不合法，已保持当前服装：'+outfit;outfit=(V0&&V0.cd)?V0.cd:curO}
          if(girl&&(outfit==='jul'||outfit==='mad')){warn='女生版常一江没有 '+outfit+' 立绘，已改用校服';outfit='sch'}
          if(EXPRESSIONS.indexOf(ex)<0)ex='nrm';
          var okEx=(AI_CY_OUTFIT_EXPR[outfit]||EXPRESSIONS);
          if(okEx.indexOf(ex)<0)ex='nrm';
          /* jul / mad 由引擎的 V.cd 控制（男生才有）；sch / rst / cas / cas2 由 cy.o 控制，换回校服要清掉 V.cd */
          if(V0)V0.cd=(outfit==='jul'||outfit==='mad')?outfit:'';
          if(B.setProtagonist)B.setProtagonist(ex,outfit);
          if(ctx.state){ctx.state.cy={on:true,o:outfit,e:ex}}
          var rr={id:'cyj',expression:ex,outfit:outfit,swapped:girl};if(genderChanged)rr.genderChanged=true;if(warn)rr.warn=warn;
          return ok(rr);
        }
        if(!CHARACTERS[id]||!CHARACTERS[id].sprite)return fail('没有这个角色的立绘：'+id);
        var swp=args.swapped;
        if(swp!==undefined&&swp!==null){
          swp=(swp===true||swp==='true');
          var V1=B.getV?B.getV():null;
          if(AI_SWAPPABLE.indexOf(id)>=0){
            /* 性转是性别变化：记进 genderLog（本来性别/现在性别/回合/方式），
               下回合 buildAiContext 的【性别状态】会告诉 AI。只在真的变了时记，
               AI 每回合重复传 swapped:true 不会重复记。 */
            if(ctx.state){
              var _oldSw=!!(ctx.state.swp&&ctx.state.swp[id]);
              if(_oldSw!==swp){
                var _orig=(typeof CHARACTERS!=='undefined'&&CHARACTERS[id])?CHARACTERS[id].gender:'男';
                if(!Array.isArray(ctx.state.genderLog))ctx.state.genderLog=[];
                ctx.state.genderLog.push({id:id,from:_oldSw?(_orig==='女'?'男':'女'):_orig,to:swp?(_orig==='女'?'男':'女'):_orig,turn:ctx.turnNo||((ctx.state.turn||0)+1),via:'汽水'});
              }
            }
            if(V1){V1.swp=V1.swp||{};V1.swp[id]=swp}
            if(ctx.state){ctx.state.swp=ctx.state.swp||{};ctx.state.swp[id]=swp}
          }
        }
        var isSw=!!(ctx.state&&ctx.state.swp&&ctx.state.swp[id]);
        var allowed;
        if(isSw){
          /* 性转版实际有的表情从素材目录的 spr_<id>x_sch_* 文件名现场归纳（六位同学的性转版都是 8 个） */
          allowed=[];
          if(typeof AI_SPRITES!=='undefined'&&AI_SPRITES[id]&&AI_SPRITES[id].files){
            AI_SPRITES[id].files.forEach(function(f){if(f.indexOf('spr_'+id+'x_sch_')===0)allowed.push(f.split('_').pop())});
          }
          if(!allowed.length)allowed=['nrm'];
        }else{
          allowed=NPC_EXPR[id]||['nrm'];
        }
        if(allowed.indexOf(ex)<0)ex='nrm';
        if(pos!=='left'&&pos!=='right'&&pos!=='center')pos='left';
        if(B.setNPC)B.setNPC(id,ex,pos==='right'?'r':'l');
        if(ctx.state){ctx.state.np={on:true,id:id,e:ex,side:pos==='right'?'r':'l'}}
        return ok({id:id,expression:ex,position:pos==='right'?'right':'left',swapped:isSw});
      }
      case 'hideSprite':{
        var hid=args.id||'';
        if(!hid)return fail('缺少 id');
        if(hid==='cyj'||hid==='C'){if(B.hideProtagonist)B.hideProtagonist();if(ctx.state)ctx.state.cy.on=false;return ok({id:'cyj'})}
        /* m14：按 id 核对在场的是谁——不在场的角色不能把在场的人撤下来 */
        if(ctx.state&&ctx.state.np&&ctx.state.np.on&&ctx.state.np.id!==hid)return ok({id:hid,warn:'该角色不在场，没什么可撤的：'+hid});
        if(B.hideNPC)B.hideNPC();if(ctx.state)ctx.state.np.on=false;
        return ok({id:hid});
      }
      case 'addAffection':{
        var aid=args.id||'', d=Math.round(+args.delta||0);
        if(aid==='C')aid='cyj';
        /* m15：玩家没有好感度，'player'/'P' 不进好感表（之前会记成字面量 {P}） */
        if(aid==='player'||aid==='P')return fail('玩家没有好感度');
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
      case 'giveItem':{
        var gname=String(args.name||'').trim();
        if(!gname)return fail('缺少 name');
        var gto=args.to||'player';
        if(gto==='C')gto='cyj';if(gto==='P')gto='player';
        var it={id:'it_'+Date.now()+'_'+Math.floor(Math.random()*1000),name:gname,desc:String(args.desc||'').slice(0,80),to:gto,givenAt:ctx.turnNo||((ctx.state.turn||0)+1)}; /* turnNo 是正在打的回合号（播台词时 state.turn 已+1，不能再+1） */
        if(ctx.state){ctx.state.items=ctx.state.items||[];ctx.state.items.push(it)}
        if(ctx.onItem)ctx.onItem(it);
        if(args.imagePrompt&&ctx.requestItemImage)ctx.requestItemImage(it,String(args.imagePrompt));
        return ok({item:it});
      }
      case 'showItem':{
        var items=(ctx.state&&ctx.state.items)||[];
        var found=null;
        for(var si=0;si<items.length;si++){if((args.id&&items[si].id===args.id)||(args.name&&items[si].name===args.name)){found=items[si];break}}
        if(!found)return fail('背包里没有这件道具：'+(args.name||args.id||''));
        if(ctx.onItemShow)ctx.onItemShow(found);
        return ok({item:found});
      }
      case 'giveOptions':{
        var opts=args.options;
        if(!opts||!opts.length)return fail('缺少 options');
        if(typeof opts[0]==='object')opts=opts.map(function(o){return o.text||''});
        opts=opts.map(function(s){return String(s)}).filter(function(s){return s});
        if(opts.length<2)return fail('选项至少 2 个');
        if(opts.length>6)opts=opts.slice(0,6);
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
