/* ---- 学院路物语 · AI 可用素材目录（由真实文件生成，勿手写新名字）----
   背景 22 个（assets/bg 18 + assets/cg 4）、立绘 323 个文件、
   BGM 13 首。AI 只能调用这里列出的名字；调用不存在的名字时
   工具分发器会回退到 keep。prompt 生成器与分发器共用同一份表。 */
var AI_BG=[
 {n:'01_classroom_day',d:'白天教室：高二(4)班，窗外梧桐，粉笔灰在阳光里飘。日常上课/同桌剧情。'},
 {n:'02_classroom_sunset',d:'黄昏教室：落日余晖，适合放学后、黄昏谈心。'},
 {n:'03_school_corridor',d:'学校走廊：课间、偶遇、追逐。'},
 {n:'04_school_rooftop',d:'学校天台：风大、视野开阔，适合告白、秘密谈话、吹风。'},
 {n:'05_gymnasium',d:'体育馆：篮球、运动、试训。'},
 {n:'06_school_library',d:'图书馆：安静、自习、找书、留字条。'},
 {n:'07_school_gate_sakura',d:'樱花校门：樱花道，开学、放学、等人，学院路的标志场景。'},
 {n:'08_infirmary',d:'校医室：生病、受伤、保健室剧情。'},
 {n:'09_club_room',d:'社团活动室：戏剧社/研究会社团活动。'},
 {n:'10_school_night',d:'夜晚校园：晚自习后、夜晚、秘密行动。'},
 {n:'ct_bakery',d:'面包房/小镇店铺：买面包、打工、小镇日常。'},
 {n:'ct_beach',d:'海边：看海、约定、日出，情感高潮场景。'},
 {n:'ct_bedroom',d:'卧室：夜里、睡前、私信、做梦。'},
 {n:'ct_cafe',d:'咖啡馆：约会、聊天、女仆咖啡厅。'},
 {n:'ct_park',d:'公园：散步、长椅谈心。'},
 {n:'ct_station',d:'车站/站台：送别、等车、出发。'},
 {n:'ct_street',d:'小镇街道：周末小镇、逛街、豆浆铺所在的街道。'},
 {n:'tsall',d:'全员变身图（特殊大图）：全员性转时的合影式画面，只在特殊喜剧场合用。'},
 {n:'cg_gate',d:'CG·校门：开学第一天的校门 CG，正式插画。'},
 {n:'cg_storm',d:'CG·暴风雨：台风夜/暴雨 CG，紧张、守护的氛围。'},
 {n:'cg_sunrise',d:'CG·日出：海边日出 CG，情感高潮、约定兑现时用。'},
 {n:'cg_umbrella',d:'CG·雨伞：一把伞两个人，雨天共伞 CG，温柔、靠近的氛围。'}
];
var AI_BG_NAMES=AI_BG.map(function(b){return b.n});
/* 立绘：按角色分组。文件名格式 spr_<角色>_<服装>_<表情>.webp
   服装：sch 校服 / cas 便服（男：米色卫衣；女：水手服）/ rst 运动服（黑色卫衣）；jul 朱丽叶戏服 / mad 男娘；后缀 x = 性转版。
   表情：nrm 平常 / hap 开心 / shy 害羞 / sur 惊讶 / ann 生气 / irr 不耐烦 / dis 嫌弃 / cry 哭。 */
var AI_SPRITES={
 cyj:{name:'常一江',note:'同桌立绘。男版短黑碎发、米色卫衣旧画；女版：紫发长发，便服 cas 是淡紫卫衣；校服 sch、便服 cas（男：米色卫衣旧画；女：淡紫卫衣）、运动服 rst（黑色卫衣重制版）各 8 种表情；变身女版读 spr_cyjg_*，男女版校服另有中性四表情 cnf 疑惑/thk 思考/daz 茫然/cur 好奇；朱丽叶戏服 spr_cyjb_jul_nrm/hap/shy/sur/cry；男娘 spr_cyjb_mad_nrm/hap/ann/shy/sur/cry。',
   files:['spr_cyjb_sch_nrm','spr_cyjb_sch_hap','spr_cyjb_sch_shy','spr_cyjb_sch_sur','spr_cyjb_sch_ann','spr_cyjb_sch_irr','spr_cyjb_sch_dis','spr_cyjb_sch_cry','spr_cyjb_sch_cnf','spr_cyjb_sch_thk','spr_cyjb_sch_daz','spr_cyjb_sch_cur','spr_cyjb_rst_nrm','spr_cyjb_rst_hap','spr_cyjb_rst_shy','spr_cyjb_rst_sur','spr_cyjb_rst_ann','spr_cyjb_rst_irr','spr_cyjb_rst_dis','spr_cyjb_rst_cry','spr_cyjb_cas_nrm','spr_cyjb_cas_hap','spr_cyjb_cas_shy','spr_cyjb_cas_sur','spr_cyjb_cas_ann','spr_cyjb_cas_irr','spr_cyjb_cas_dis','spr_cyjb_cas_cry','spr_cyjg_sch_nrm','spr_cyjg_sch_hap','spr_cyjg_sch_shy','spr_cyjg_sch_sur','spr_cyjg_sch_ann','spr_cyjg_sch_irr','spr_cyjg_sch_dis','spr_cyjg_sch_cry','spr_cyjg_sch_cnf','spr_cyjg_sch_thk','spr_cyjg_sch_daz','spr_cyjg_sch_cur','spr_cyjg_rst_nrm','spr_cyjg_rst_hap','spr_cyjg_rst_shy','spr_cyjg_rst_sur','spr_cyjg_rst_ann','spr_cyjg_rst_irr','spr_cyjg_rst_dis','spr_cyjg_rst_cry','spr_cyjg_cas_nrm','spr_cyjg_cas_hap','spr_cyjg_cas_shy','spr_cyjg_cas_sur','spr_cyjg_cas_ann','spr_cyjg_cas_irr','spr_cyjg_cas_dis','spr_cyjg_cas_cry','spr_cyjb_jul_nrm','spr_cyjb_jul_hap','spr_cyjb_jul_shy','spr_cyjb_jul_sur','spr_cyjb_jul_cry','spr_cyjb_mad_nrm','spr_cyjb_mad_hap','spr_cyjb_mad_ann','spr_cyjb_mad_shy','spr_cyjb_mad_sur','spr_cyjb_mad_cry']},
 player:{name:'主角',note:'玩家本人（转学生）。男版：短黑碎发，浓眉，不戴眼镜，米色卫衣（兜帽边有小花刺绣、棕色抽绳带坠子，单肩包背带）；女版：银白长卷发双马尾、猫耳（尖耳、内侧白毛、黑蝴蝶结）、颈上铃铛项圈，水手服（白色上衣、深色水手领、红色大蝴蝶结）。只有便服 cas 一种服装，男女版各 8 个表情。',files:['spr_player_cas_nrm','spr_player_cas_hap','spr_player_cas_shy','spr_player_cas_sur','spr_player_cas_ann','spr_player_cas_irr','spr_player_cas_dis','spr_player_cas_cry','spr_playerx_cas_nrm','spr_playerx_cas_hap','spr_playerx_cas_shy','spr_playerx_cas_sur','spr_playerx_cas_ann','spr_playerx_cas_irr','spr_playerx_cas_dis','spr_playerx_cas_cry']},
 ljy:{name:'李佳瑜',note:'班长。栗色碎长发（一侧编发扎紫色蝴蝶结发带），细框眼镜，笑起来眼睛弯弯，身高较高。校服 12 个表情：nrm 平常 / hap 开心 / shy 害羞 / sur 惊讶 / ann 生气 / irr 不耐烦 / dis 嫌弃 / cry 哭，另有中性四表情 cnf 疑惑/thk 思考/daz 茫然/cur 好奇。性转版校服 12 个表情全有（男生，身高183，栗色碎发偏紫、一侧小缕编发扎深蓝蝴蝶结，戴细框眼镜），含中性四表情 cnf 疑惑/thk 思考/daz 茫然/cur 好奇；男女版校服都有中性四表情。女版另有便服 cas 一套 12 个表情（浅紫露肩衬衫拉下双肩、细吊带内搭、深紫格纹领带与短裙、爱心腰带扣，含中性四件套 cnf/thk/daz/cur；放学后、周末、校外约会穿便服，男版没有便服）。',files:['spr_ljy_sch_nrm','spr_ljy_sch_hap','spr_ljy_sch_shy','spr_ljy_sch_sur','spr_ljy_sch_ann','spr_ljy_sch_irr','spr_ljy_sch_dis','spr_ljy_sch_cry','spr_ljy_sch_cnf','spr_ljy_sch_thk','spr_ljy_sch_daz','spr_ljy_sch_cur','spr_ljy_cas_nrm','spr_ljy_cas_hap','spr_ljy_cas_shy','spr_ljy_cas_sur','spr_ljy_cas_ann','spr_ljy_cas_irr','spr_ljy_cas_dis','spr_ljy_cas_cry','spr_ljy_cas_cnf','spr_ljy_cas_thk','spr_ljy_cas_daz','spr_ljy_cas_cur','spr_ljyx_sch_nrm','spr_ljyx_sch_hap','spr_ljyx_sch_shy','spr_ljyx_sch_sur','spr_ljyx_sch_ann','spr_ljyx_sch_irr','spr_ljyx_sch_dis','spr_ljyx_sch_cry','spr_ljyx_sch_cnf','spr_ljyx_sch_thk','spr_ljyx_sch_daz','spr_ljyx_sch_cur']},
 yxk:{name:'杨小焜',note:'英语课代表/研究会。体型偏胖，乱黑发，不戴眼镜，校服胸口有神秘学五角星徽章。校服，表情：nrm 平常 / hap 开心 / shy 害羞 / sur 惊讶 / ann 生气 / irr 不耐烦 / dis 嫌弃 / cry 哭。性转版 8 个表情全有（女生，乱黑发低马尾，不戴眼镜）。',files:['spr_yxk_sch_nrm','spr_yxk_sch_hap','spr_yxk_sch_shy','spr_yxk_sch_sur','spr_yxk_sch_ann','spr_yxk_sch_irr','spr_yxk_sch_dis','spr_yxk_sch_cry','spr_yxkx_sch_nrm','spr_yxkx_sch_hap','spr_yxkx_sch_shy','spr_yxkx_sch_sur','spr_yxkx_sch_ann','spr_yxkx_sch_irr','spr_yxkx_sch_dis','spr_yxkx_sch_cry']},
 lxt:{name:'刘馨桐',note:'学霸。黑长高马尾，红色蝴蝶结，紫白运动外套配白T恤，拿着黑色手机。校服，表情：nrm 平常 / hap 开心 / shy 害羞 / sur 惊讶 / ann 生气（训人时）/ irr 不耐烦 / dis 嫌弃 / cry 哭。性转版 8 个表情全有（男生，黑长高马尾和红色蝴蝶结不变，脸型更瘦长、眼睛更细更冷）。',files:['spr_lxt_sch_nrm','spr_lxt_sch_hap','spr_lxt_sch_shy','spr_lxt_sch_sur','spr_lxt_sch_ann','spr_lxt_sch_irr','spr_lxt_sch_dis','spr_lxt_sch_cry','spr_lxtx_sch_nrm','spr_lxtx_sch_hap','spr_lxtx_sch_shy','spr_lxtx_sch_sur','spr_lxtx_sch_ann','spr_lxtx_sch_irr','spr_lxtx_sch_dis','spr_lxtx_sch_cry']},
 ctr:{name:'陈天睿',note:'戏剧社导演。黑色卷发，红贝雷帽，红斗篷（金色纽扣）。校服 12 个表情全有（含中性四件套 cnf 困惑/cur 好奇/daz 发呆/thk 思考）：nrm 平常 / hap 开心 / shy 害羞 / sur 惊讶 / ann 生气（导演发火时）/ irr 不耐烦 / dis 嫌弃 / cry 哭。性转版 12 个表情全有（含中性四件套 cnf 困惑/cur 好奇/daz 发呆/thk 思考；女生，卷棕长发，红贝雷帽，红斗篷，紫色蝴蝶结领结）。',files:['spr_ctr_sch_nrm','spr_ctr_sch_hap','spr_ctr_sch_shy','spr_ctr_sch_sur','spr_ctr_sch_ann','spr_ctr_sch_irr','spr_ctr_sch_dis','spr_ctr_sch_cry','spr_ctr_sch_cnf','spr_ctr_sch_cur','spr_ctr_sch_daz','spr_ctr_sch_thk','spr_ctrx_sch_nrm','spr_ctrx_sch_hap','spr_ctrx_sch_shy','spr_ctrx_sch_sur','spr_ctrx_sch_ann','spr_ctrx_sch_irr','spr_ctrx_sch_dis','spr_ctrx_sch_cry','spr_ctrx_sch_cnf','spr_ctrx_sch_cur','spr_ctrx_sch_daz','spr_ctrx_sch_thk']},
 zny:{name:'张宁远',note:'编程高手，懂一点 AI。校服，表情：nrm 平常 / hap 开心 / shy 害羞 / sur 惊讶 / ann 生气 / irr 烦躁 / dis 嫌弃 / cry 哭，男女版校服另有中性四表情 cnf 疑惑/thk 思考/daz 茫然/cur 好奇。男版另有便服一套 12 个表情（黑紫连帽外套、白 T 恤印大像素兔、抱白兔玩偶，含中性四表情 cnf/thk/daz/cur）。性转版 8 个表情全有，另有便服一套 12 个表情（含中性四表情 cnf/thk/daz/cur）（校服版是深紫大缎带蝴蝶结、紫白条纹运动外套；便服版是大型花朵蕾丝发饰、紫白荷叶边洛丽塔风私服）。外貌：灰紫色头发（后发到后颈、碎刘海分束、发尾外翘），紫罗兰色半睁眼，不戴眼镜，白兔发夹加紫色发卡（性转版不戴），脖子挂黑紫耳机（耳罩紫色小兔子图案），细银链紫水晶吊坠。',files:['spr_zny_sch_nrm','spr_zny_sch_hap','spr_zny_sch_shy','spr_zny_sch_sur','spr_zny_sch_ann','spr_zny_sch_irr','spr_zny_sch_dis','spr_zny_sch_cry','spr_zny_sch_cnf','spr_zny_sch_thk','spr_zny_sch_daz','spr_zny_sch_cur','spr_zny_cas_nrm','spr_zny_cas_hap','spr_zny_cas_shy','spr_zny_cas_sur','spr_zny_cas_ann','spr_zny_cas_irr','spr_zny_cas_dis','spr_zny_cas_cry','spr_zny_cas_cnf','spr_zny_cas_thk','spr_zny_cas_daz','spr_zny_cas_cur','spr_znyx_sch_nrm','spr_znyx_sch_hap','spr_znyx_sch_shy','spr_znyx_sch_sur','spr_znyx_sch_ann','spr_znyx_sch_irr','spr_znyx_sch_dis','spr_znyx_sch_cry','spr_znyx_sch_cnf','spr_znyx_sch_thk','spr_znyx_sch_daz','spr_znyx_sch_cur','spr_znyx_cas_nrm','spr_znyx_cas_hap','spr_znyx_cas_shy','spr_znyx_cas_sur','spr_znyx_cas_ann','spr_znyx_cas_irr','spr_znyx_cas_dis','spr_znyx_cas_cry','spr_znyx_cas_cnf','spr_znyx_cas_thk','spr_znyx_cas_daz','spr_znyx_cas_cur']},
 zmy:{name:'赵鸣远',note:'语文课代表。短黑发，圆脸，笑起来眼睛弯弯，阳光开朗，带点书卷气。校服，表情：nrm 平常 / hap 开心 / shy 害羞 / sur 惊讶 / ann 生气 / irr 不耐烦 / dis 嫌弃 / cry 哭。性转版 8 个表情全有（女生，银白长卷发双马尾、尖猫耳（内侧白毛）、身后白猫尾巴、紫色蝴蝶结+金色铃铛、胸前蝴蝶结领结配金铃铛）。',files:['spr_zmy_sch_nrm','spr_zmy_sch_hap','spr_zmy_sch_shy','spr_zmy_sch_sur','spr_zmy_sch_ann','spr_zmy_sch_irr','spr_zmy_sch_dis','spr_zmy_sch_cry','spr_zmyx_sch_nrm','spr_zmyx_sch_hap','spr_zmyx_sch_shy','spr_zmyx_sch_sur','spr_zmyx_sch_ann','spr_zmyx_sch_irr','spr_zmyx_sch_dis','spr_zmyx_sch_cry']},
 wym:{name:'闻一鸣',note:'戏剧社。黑色凌乱短发，半眯着眼，紫白运动外套配白T恤，拿着黑色手机。校服，表情：nrm 平常 / hap 开心 / shy 害羞 / sur 惊讶 / ann 生气 / irr 不耐烦 / dis 嫌弃 / cry 哭。性转版 8 个表情全有（女生，黑色凌乱短发不变，脸更圆润、眼睛更大）。',files:['spr_wym_sch_nrm','spr_wym_sch_hap','spr_wym_sch_shy','spr_wym_sch_sur','spr_wym_sch_ann','spr_wym_sch_irr','spr_wym_sch_dis','spr_wym_sch_cry','spr_wymx_sch_nrm','spr_wymx_sch_hap','spr_wymx_sch_shy','spr_wymx_sch_sur','spr_wymx_sch_ann','spr_wymx_sch_irr','spr_wymx_sch_dis','spr_wymx_sch_cry']},
 zzy:{name:'赵子一',note:'睡神（备注：aaa数码批发），天天在学校睡觉。黑长发，侧边紫色缎带和紫色猫咪发夹，整天一副没睡醒、困倦的样子，习惯趴在桌子上睡觉。校服，表情：nrm 平常 / hap 开心 / shy 害羞 / sur 惊讶 / ann 生气 / irr 不耐烦 / dis 嫌弃 / cry 哭。性转版 8 个表情全有（男生，黑色碎短发，紫色猫咪发夹，紫色蝴蝶结领结）。',files:['spr_zzy_sch_nrm','spr_zzy_sch_hap','spr_zzy_sch_shy','spr_zzy_sch_sur','spr_zzy_sch_ann','spr_zzy_sch_irr','spr_zzy_sch_dis','spr_zzy_sch_cry','spr_zzyx_sch_nrm','spr_zzyx_sch_hap','spr_zzyx_sch_shy','spr_zzyx_sch_sur','spr_zzyx_sch_ann','spr_zzyx_sch_irr','spr_zzyx_sch_dis','spr_zzyx_sch_cry']},
 lsr:{name:'李思睿',note:'高二(2)班同学，分班考从四班调到二班。天然卷黑发，蓬松微乱，头发又多又翘，怎么压都压不平；圆脸，笑起来眼睛弯弯。平时穿校服，冬天爱穿紫色外套（紫白条纹拉链外套）。校服，表情：nrm 平常 / hap 开心 / shy 害羞 / sur 惊讶 / ann 生气 / irr 不耐烦 / dis 嫌弃 / cry 哭。性转版 8 个表情全有（女生，天然卷黑发留长披到肩膀，发尾往外翘，发梢别一个小发夹）。',files:['spr_lsr_sch_nrm','spr_lsr_sch_hap','spr_lsr_sch_shy','spr_lsr_sch_sur','spr_lsr_sch_ann','spr_lsr_sch_irr','spr_lsr_sch_dis','spr_lsr_sch_cry','spr_lsrx_sch_nrm','spr_lsrx_sch_hap','spr_lsrx_sch_shy','spr_lsrx_sch_sur','spr_lsrx_sch_ann','spr_lsrx_sch_irr','spr_lsrx_sch_dis','spr_lsrx_sch_cry']},
 tqz:{name:'仝启正',note:'同班同学。短黑发碎发，细框眼镜，圆脸，笑起来眼睛弯弯；穿校服，外面常套一件紫白条纹外套。语气平稳、不紧不慢，平时话不多，熟了才开玩笑。校服，表情：nrm 平常 / hap 开心 / shy 害羞 / sur 惊讶 / ann 生气 / irr 不耐烦 / dis 嫌弃 / cry 哭。性转版 8 个表情全有（女生，黑发留长披到肩膀，发尾微翘，细框眼镜，圆脸，戴蓝色蝴蝶结，穿校服）。',files:['spr_tqz_sch_nrm','spr_tqz_sch_hap','spr_tqz_sch_shy','spr_tqz_sch_sur','spr_tqz_sch_ann','spr_tqz_sch_irr','spr_tqz_sch_dis','spr_tqz_sch_cry','spr_tqzx_sch_nrm','spr_tqzx_sch_hap','spr_tqzx_sch_shy','spr_tqzx_sch_sur','spr_tqzx_sch_ann','spr_tqzx_sch_irr','spr_tqzx_sch_dis','spr_tqzx_sch_cry']},
 wzw:{name:'王子文',note:'学生会会长（管纪律和社团经费、说话算数，全校都认）。高官之女，父亲是市里的高官，机关大院长大，专车接送，本人极低调、在学校从不提家世，也不喜欢别人因为她家世另眼相看。轻浮系：总是一副平静玩味的表情，会主动找人聊天、调戏别人，自己永远不会被调戏到；内心防线极强，极难对别人产生好感、好感升温非常慢；公事公办，不涉及核心利益一切无所谓；很幽默，脑洞大连三界，团队主心骨；超级无敌抖 S，只当上面那个掌权者。口头禅“你真行。”。黑色齐下巴短发、细长凤眼、两眉无疤、平时面无表情，穿校服。校服，表情：nrm 平常 / hap 开心 / shy 害羞 / sur 惊讶 / ann 生气 / irr 不耐烦 / dis 嫌弃 / cry 哭。性转版 8 个表情全有（男生，黑色蓬松短发、发尾到耳侧和颈根、脸更年轻稍圆、同样凤眼、两眉无疤，同样是学生会会长，性格语气同女版）。',files:['spr_wzw_sch_nrm','spr_wzw_sch_hap','spr_wzw_sch_shy','spr_wzw_sch_sur','spr_wzw_sch_ann','spr_wzw_sch_irr','spr_wzw_sch_dis','spr_wzw_sch_cry','spr_wzwx_sch_nrm','spr_wzwx_sch_hap','spr_wzwx_sch_shy','spr_wzwx_sch_sur','spr_wzwx_sch_ann','spr_wzwx_sch_irr','spr_wzwx_sch_dis','spr_wzwx_sch_cry']},
 zab:{name:'张奥博',note:'学生会干部，学生会里的实干派。高二(4)班同学。沉稳可靠，做事认真有条理，行动力很强；说话直来直去、不留情面，看不惯的事当场就怼，怼完就过不记仇；外表看着懒散，实际很靠谱；平时话不多，一开口就带刺，熟了更不客气。黑色短发往上梳，发梢蓬松凌乱，额前一小撮碎发翘起来；圆脸，脸颊饱满，下巴短圆；眉毛粗直，眉尾不往下收；深棕色杏眼，眼尾微微下垂；抿嘴微笑；皮肤白皙；黑色短款羽绒服敞开穿，内搭白色高领拉链衫，胸口有圆形校徽。校服，表情：nrm 平常 / hap 开心 / shy 害羞 / sur 惊讶 / ann 生气 / irr 不耐烦 / dis 嫌弃 / cry 哭。性转版 8 个表情全有（女生，黑色长发到肩膀，发尾上翘蓬松，额前一小撮碎发翘起来，右侧星星发夹、左侧白色蝴蝶结，圆脸，同样羽绒服加白色拉链衫）。',files:['spr_zab_sch_nrm','spr_zab_sch_hap','spr_zab_sch_shy','spr_zab_sch_sur','spr_zab_sch_ann','spr_zab_sch_irr','spr_zab_sch_dis','spr_zab_sch_cry','spr_zabx_sch_nrm','spr_zabx_sch_hap','spr_zabx_sch_shy','spr_zabx_sch_sur','spr_zabx_sch_ann','spr_zabx_sch_irr','spr_zabx_sch_dis','spr_zabx_sch_cry']},
 xjt:{name:'邢进涛',note:'男生，学习委员兼四班团支书。高二(4)班同学。正面阳光，为人和善；学习和纪律都上心，乐于助人；做事有条理，爱讲道理；正事上认真负责，平时爱开玩笑。黑色短发往一侧梳，额前一撮头发翘起来；圆脸，脸颊饱满；眉毛粗直；深棕色眼睛，眼神平静；抿嘴微笑；小麦色皮肤；白色拉链运动外套，胸口有圆形校徽，肩膀紫色拼接，内搭黑色高领衫。校服，表情：nrm 平常 / hap 开心 / shy 害羞 / sur 惊讶 / ann 生气 / irr 不耐烦 / dis 嫌弃 / cry 哭。性转版 8 个表情全有（女生，黑色长发到肩膀，发尾微翘，额前一小撮碎发翘起来，一侧戴蓝色蝴蝶发夹，翅膀带花纹，圆脸，同样白色拉链运动外套加黑色高领衫）。',files:['spr_xjt_sch_nrm','spr_xjt_sch_hap','spr_xjt_sch_shy','spr_xjt_sch_sur','spr_xjt_sch_ann','spr_xjt_sch_irr','spr_xjt_sch_dis','spr_xjt_sch_cry','spr_xjtx_sch_nrm','spr_xjtx_sch_hap','spr_xjtx_sch_shy','spr_xjtx_sch_sur','spr_xjtx_sch_ann','spr_xjtx_sch_irr','spr_xjtx_sch_dis','spr_xjtx_sch_cry']},
 gmx:{name:'郭梦萱',note:'高二(3)班文艺委员。喜欢画画，课间在本子角上画小人儿，班里的黑板报多半是她画的。文静慢热，轻声细语；心细，别人随口提过的小事都记得住；不太会拒绝人，答应的事都认真做完；熟了之后会小声吐槽。黑中带紫的深色中短发，长度刚到肩膀，发量蓬松，整片厚刘海、微中分；皮肤白皙，脸型圆润、下巴不尖；异色瞳——左眼紫色、右眼金色，眼神安静温和；左侧戴银色月亮+星星发夹，垂着紫色长缎带和紫水晶吊坠，同侧戴紫水晶耳坠；白衬衫配紫色领结，外搭紫色背带马甲（带白色星星纹样）。校服，表情：nrm 平常 / hap 开心 / shy 害羞 / sur 惊讶 / ann 生气 / irr 不耐烦 / dis 嫌弃 / cry 哭。性转版 8 个表情全有（男生，黑中带紫的深色凌乱短发，刘海较长、略遮眼，皮肤白皙，脸型圆润、下巴不尖，异色瞳左紫右金，同样戴月亮+星星发夹、紫缎带和紫水晶耳坠，左手腕有一根紫色编织手绳，白衬衫配紫色领带、外搭深紫色马甲，性格一样文静，话更少）。',files:['spr_gmx_sch_nrm','spr_gmx_sch_hap','spr_gmx_sch_shy','spr_gmx_sch_sur','spr_gmx_sch_ann','spr_gmx_sch_irr','spr_gmx_sch_dis','spr_gmx_sch_cry','spr_gmxx_sch_nrm','spr_gmxx_sch_hap','spr_gmxx_sch_shy','spr_gmxx_sch_sur','spr_gmxx_sch_ann','spr_gmxx_sch_irr','spr_gmxx_sch_dis','spr_gmxx_sch_cry']},
 wyx:{name:'王艺潇',note:'高二(3)班卫生委员。过敏体质（花粉、粉尘都敏感），一年大半时间戴口罩；安静、观察力极强，人称“三班情报站”；说话慢、声音轻，开口前爱先“嗯——”，冷不丁一句很准。黑色长发低双马尾（浅米色发圈），左侧刘海边一枚棕色小熊发夹；齐刘海，两侧鬓角碎发垂到下巴；大框圆形眼镜（深色框）；圆脸，皮肤白皙，眼睛圆润；白色短袖校服 T 恤，左胸圆形校徽。立绘分戴口罩 / 不戴口罩两套：戴口罩版是白色一次性口罩（细小圆点花纹、左上方一枚小熊卡通印花），默认戴口罩。性转版 8 个表情全有（男生，黑色短发，碎发齐刘海，左侧刘海边一枚棕色小熊发夹；大框圆形眼镜；圆脸；穿白色 polo 衫（藏青滚边），戴口罩和摘口罩都是这一件）。',files:['spr_wyx_opn_nrm','spr_wyx_opn_hap','spr_wyx_opn_shy','spr_wyx_opn_sur','spr_wyx_opn_ann','spr_wyx_opn_irr','spr_wyx_opn_dis','spr_wyx_opn_cry','spr_wyx_sch_nrm','spr_wyx_sch_hap','spr_wyx_sch_shy','spr_wyx_sch_sur','spr_wyx_sch_ann','spr_wyx_sch_irr','spr_wyx_sch_dis','spr_wyx_sch_cry','spr_wyxx_opn_nrm','spr_wyxx_opn_hap','spr_wyxx_opn_shy','spr_wyxx_opn_sur','spr_wyxx_opn_ann','spr_wyxx_opn_irr','spr_wyxx_opn_dis','spr_wyxx_opn_cry','spr_wyxx_sch_nrm','spr_wyxx_sch_hap','spr_wyxx_sch_shy','spr_wyxx_sch_sur','spr_wyxx_sch_ann','spr_wyxx_sch_irr','spr_wyxx_sch_dis','spr_wyxx_sch_cry']},
 wmh:{name:'吴墨菡',note:'高二(3)班心理委员。慢热，刚认识时比较拘谨；熟悉之后会变得活泼；有时敏感，有时迟钝；偶尔嘴硬，不太愿意承认自己的情绪；对熟悉的人比较放松。黑色齐肩短发（bob 头），碎刘海；细金属框圆形眼镜（银色框）；紫色瞳孔；眼睛清澈，眼神安静温和；五官清秀，气质自然朴素；穿白紫拼接外套 + 黑色连帽卫衣，肩上背紫色双肩包。主题台词：“我还是我啊，只不过看起来有一点不一样了。”性转版 8 个表情全有（男生，黑色短发，碎发齐刘海；细金属框圆形眼镜（黑色框）；紫色瞳孔；面部轮廓略显清秀；穿白紫 T 恤（紫领口、紫袖条）；紫色双肩包；性格语气和女版完全一致）。',files:['spr_wmh_sch_nrm','spr_wmh_sch_hap','spr_wmh_sch_shy','spr_wmh_sch_sur','spr_wmh_sch_ann','spr_wmh_sch_irr','spr_wmh_sch_dis','spr_wmh_sch_cry','spr_wmhx_sch_nrm','spr_wmhx_sch_hap','spr_wmhx_sch_shy','spr_wmhx_sch_sur','spr_wmhx_sch_ann','spr_wmhx_sch_irr','spr_wmhx_sch_dis','spr_wmhx_sch_cry']},
 lyh:{name:'鲁雨航',note:'高二(3)班学生。清新、温柔、安静，偶尔害羞；看起来很文静，熟悉之后会露出一点俏皮和小孩子气；说话声音轻、语速慢，开口前爱先轻轻“嗯——”，口头禅“慢慢来嘛。”。黑色长发低马尾，额前自然碎刘海；深棕色眼睛；侧边白色小花发饰 + 淡紫色大蝴蝶结丝带；白紫色运动外套 + 白色内搭；深蓝色书包带（女版立绘里书包带是素的，白兔挂件不在画面内）。性转版 8 个表情全有（男生，黑色中短发带狼尾感、碎刘海；深棕色眼睛；侧边别白色小花发夹；白紫色运动外套 + 白色内搭；深蓝色书包带上系着淡紫色蝴蝶结，挂着白兔挂件，画面里能看见；性格语气和女版完全一致）。',files:['spr_lyh_sch_nrm','spr_lyh_sch_hap','spr_lyh_sch_shy','spr_lyh_sch_sur','spr_lyh_sch_ann','spr_lyh_sch_irr','spr_lyh_sch_dis','spr_lyh_sch_cry','spr_lyhx_sch_nrm','spr_lyhx_sch_hap','spr_lyhx_sch_shy','spr_lyhx_sch_sur','spr_lyhx_sch_ann','spr_lyhx_sch_irr','spr_lyhx_sch_dis','spr_lyhx_sch_cry']},
 fsx:{name:'冯绍轩',note:'高二(3)班学生、团支书。银白长卷发双马尾，黑色大蝴蝶结缎带（右侧带银色十字饰件），左侧黑色 X 发夹，发饰垂紫色宝石挂坠；异色瞳，左眼绿色、右眼蓝紫色；脸型娇小，身高 162；紫色校服连衣裙（紫白条纹上身、层叠荷叶边裙摆、胸前深紫色大蝴蝶结、白色小花饰件）。性转版立绘暂缺，性转功能先关着。',files:['spr_fsx_sch_nrm','spr_fsx_sch_hap','spr_fsx_sch_shy','spr_fsx_sch_sur','spr_fsx_sch_ann','spr_fsx_sch_irr','spr_fsx_sch_dis','spr_fsx_sch_cry']},
 gyf:{name:'管一凡',note:'高二(4)班学生，篮球队。人称「孤狼」，话极少、惜字如金，温和但永远隔着一层距离。黑色短发，发梢随意垂在额前，碎发自然不整齐；眉眼细长，眼神淡淡的、带挥不散的倦意；肤色偏素净，很少有鲜明的表情。常穿浅灰色机能冲锋衣（深灰与浅灰拼接、连帽，兜帽绳松散垂着），衣料宽松。性转版立绘暂缺，性转功能先关着。',files:['spr_gyf_sch_nrm','spr_gyf_sch_hap','spr_gyf_sch_shy','spr_gyf_sch_sur','spr_gyf_sch_ann','spr_gyf_sch_irr','spr_gyf_sch_dis','spr_gyf_sch_cry']},
 zwd:{name:'赵文迪',note:'高二(4)班学生。看着老实好说话，其实心里特别有主意；不爱出头，摊上事不躲；慢热闷葫芦，熟了话变多、爱冷不丁讲个冷笑话；做事不声不响地靠谱，答应的事一定办到。说话慢悠悠、句子不长，爱先“嗯……”想一想再说，口头禅“不急，先看看。”。黑色短发，发量厚，碎刘海垂到眉毛、两边盖耳；黑框半框眼镜（上半黑框、下半金属细边）；脸型偏圆润、下颌线柔和，眉毛浓，眼神平静带一点没睡醒的倦意；紫白运动校服外套（白底紫条）配紫色内搭，不穿羽绒马甲。校服，表情：nrm 平常 / hap 开心 / shy 害羞 / sur 惊讶 / ann 生气 / irr 不耐烦 / dis 嫌弃 / cry 哭。无性转版。',files:['spr_zwd_sch_nrm','spr_zwd_sch_hap','spr_zwd_sch_shy','spr_zwd_sch_sur','spr_zwd_sch_ann','spr_zwd_sch_irr','spr_zwd_sch_dis','spr_zwd_sch_cry']},
 zjm:{name:'临云初晓',note:'高二(4)班学生，女，身高155。清冷温柔、话不多，像清晨云雾，熟了会轻轻开玩笑；说话轻声慢语，口头禅“晨光正好。”。少女形体，皮肤粉白肉色；浅蓝色长发披肩（明显浅蓝、不是白发），右边刘海齐刘海、左边斜刘海，耳朵后面两侧各一束头发在耳下方扎束辫自然垂落；棱形瞳孔，主体蓝色；头上左上方深红色梅花发夹，发夹下垂黄色流苏；浅蓝色为主、黄与梅红装饰的新中式长裙，深蓝色鞋子。表情：nrm 平常 / hap 开心 / shy 害羞 / sur 惊讶 / ann 生气 / irr 不耐烦 / dis 嫌弃 / cry 哭。不可攻略、无好感度，无性转版。',files:['spr_zjm_sch_nrm','spr_zjm_sch_hap','spr_zjm_sch_shy','spr_zjm_sch_sur','spr_zjm_sch_ann','spr_zjm_sch_irr','spr_zjm_sch_dis','spr_zjm_sch_cry']},
 gzx:{name:'郭子煦',note:'高二(3)班学生。温和老实、规矩认真，慢热内向，怕麻烦别人，好学生气质。黑色中长发，微卷，侧分碎刘海，发量蓬松；黑框方形眼镜（粗框）；脸型偏圆润显小，五官清秀，眼神温和；紫色连帽羽绒马甲罩在紫白运动校服外套外面，胸口一枚圆形校徽。性转版 8 个表情全有（女生，黑色长直发扎成高马尾、发根带一点卷、只一根黑皮筋、无其余任何装饰；粗黑框方形眼镜；同样紫色连帽羽绒马甲罩紫白运动校服外套、胸口圆形校徽；性格语气和男版完全一致）。',files:['spr_gzx_sch_nrm','spr_gzx_sch_hap','spr_gzx_sch_shy','spr_gzx_sch_sur','spr_gzx_sch_ann','spr_gzx_sch_irr','spr_gzx_sch_dis','spr_gzx_sch_cry','spr_gzxg_sch_nrm','spr_gzxg_sch_hap','spr_gzxg_sch_shy','spr_gzxg_sch_sur','spr_gzxg_sch_ann','spr_gzxg_sch_irr','spr_gzxg_sch_dis','spr_gzxg_sch_cry']},
 gp:{name:'常爷爷',note:'豆浆铺爷爷。灰白短发，灰蓝 polo 衫，深色围裙，肩上搭着白毛巾。表情：nrm 平常 / hap 开心 / shy 害羞 / sur 惊讶 / ann 生气 / irr 不耐烦 / dis 嫌弃 / cry 哭。',files:['spr_gp_cas_nrm','spr_gp_cas_hap','spr_gp_cas_shy','spr_gp_cas_sur','spr_gp_cas_ann','spr_gp_cas_irr','spr_gp_cas_dis','spr_gp_cas_cry']},
 hu:{name:'胡老师',note:'班主任。黑色短卷发，深蓝色 V 领 T 恤（短袖，袖口网眼）。严厉，班会必点名，但心里护着学生。表情：nrm 平常 / hap 开心 / shy 害羞 / sur 惊讶 / ann 生气 / irr 不耐烦 / dis 嫌弃 / cry 哭。',files:['spr_hu_cas_nrm','spr_hu_cas_hap','spr_hu_cas_shy','spr_hu_cas_sur','spr_hu_cas_ann','spr_hu_cas_irr','spr_hu_cas_dis','spr_hu_cas_cry']},
 dean:{name:'教导主任',note:'教导主任李主任。女，姓李。戴眼镜，深色头发盘成低发髻，米色西装配白高领，挂工作牌，别党徽。表情：nrm 平常 / hap 开心 / shy 害羞 / sur 惊讶 / ann 生气 / irr 不耐烦 / dis 嫌弃 / cry 哭。',files:['spr_dean_cas_nrm','spr_dean_cas_hap','spr_dean_cas_shy','spr_dean_cas_sur','spr_dean_cas_ann','spr_dean_cas_irr','spr_dean_cas_dis','spr_dean_cas_cry']},
 /* 郑老师、刘老师：普通线是普通教师，反派线是反派小组成员；🐴：只在反派线出现（正常角色，能上台说话发短信），普通线完全不存在。三人都在 CHARACTERS 里，不可攻略、没有好感、不可性转。 */
 msh:{name:'🐴',note:'英语教师，反派小组的首脑。平时温和耐心、讲课生动、从不发火，学生都觉得她好说话；背地里控制欲极强、记仇，擅长挑拨离间，让别人替她动手，自己永远站在“受害者”那一边。反派线里是正常角色，可以上台、说话、直接下命令；普通线里完全不存在。外貌：棕色齐耳短发，左侧一撮碎发遮住半边眉毛；细长眼睛，笑起来眯成一条缝；常穿浅灰色连帽外套，里面白色高领衫；左手无名指一枚不起眼的银戒指，转戒指是她动心思时的习惯动作。口头禅：“老师都是为你好。”“这事可别往外说。”表情：nrm 平常 / hap 开心 / shy 害羞 / sur 惊讶 / ann 生气 / irr 不耐烦 / dis 嫌弃 / cry 哭。',files:['spr_msh_cas_nrm','spr_msh_cas_hap','spr_msh_cas_shy','spr_msh_cas_sur','spr_msh_cas_ann','spr_msh_cas_irr','spr_msh_cas_dis','spr_msh_cas_cry']},
 zyj:{name:'郑老师',note:'物理老师。普通线里是普通教师，脾气急、说话直，爱用居高临下的心理说教口吻；反派线里是反派小组的执行者，脾气爆、动手快。中年男子，黑色短发、发顶略稀，圆脸淡胡茬，戴黑框眼镜，眼神凶、眉头常皱，穿蓝色细条纹衬衫、袖口卷到小臂，身材壮实、站姿挺直，看着像体育老师、实际是物理老师。表情：nrm 平常 / hap 开心 / shy 害羞 / sur 惊讶 / ann 生气 / irr 不耐烦 / dis 嫌弃 / cry 哭。',files:['spr_zyj_cas_nrm','spr_zyj_cas_hap','spr_zyj_cas_shy','spr_zyj_cas_sur','spr_zyj_cas_ann','spr_zyj_cas_irr','spr_zyj_cas_dis','spr_zyj_cas_cry']},
 lg:{name:'刘老师',note:'教师。普通线里是普通老师，平时就爱讲玄学的东西，神神叨叨；反派线里是郑老师的随从，装神弄鬼、散布谣言。老年男子，白发短发、发顶稀疏，脸瘦眼窝深，穿深灰色长袖 Polo 衫，身形干瘦、背微驼，手里常捏一串木珠子，神神叨叨。表情：nrm 平常 / hap 开心 / shy 害羞 / sur 惊讶 / ann 生气 / irr 不耐烦 / dis 嫌弃 / cry 哭。',files:['spr_lg_cas_nrm','spr_lg_cas_hap','spr_lg_cas_shy','spr_lg_cas_sur','spr_lg_cas_ann','spr_lg_cas_irr','spr_lg_cas_dis','spr_lg_cas_cry']}
};
/* BGM：19 首。感情/适用场景按文件名 + 引擎 END_BGM 与剧本 MU() 用法归纳。 */
var AI_BGM=[
 {n:'Upbeat1',d:'明快日常一：轻快、上学路上、日常。'},
 {n:'Upbeat2',d:'明快日常二：轻快、课间、热闹。'},
 {n:'Upbeat3',d:'活力：有干劲、运动、出发。'},
 {n:'Upbeat4',d:'热闹：庆典、校园祭、人多。'},
 {n:'Healing1',d:'静谧治愈：安静、夜晚、独处、温柔。'},
 {n:'Healing2',d:'温柔治愈：标题曲、回忆、暖心。'},
 {n:'TechMysterious1',d:'科技神秘：未来科技、神秘事件、电子悬念。'},
 {n:'Cozy1',d:'温暖：豆浆铺、家里、家常、安心。'},
 {n:'Happy1',d:'甜蜜：开心、告白成功、好结局。'},
 {n:'Melancholy1',d:'雨与惆怅：下雨、失落、想念。'},
 {n:'Melancholy2',d:'遗憾：错过、分别、坏结局。'},
 {n:'Funny1',d:'搞笑：喜剧、变身、出糗、轻松。'},
 {n:'Playful1',d:'俏皮：玩笑、捉弄、活泼。'},
 {n:'Dark1',d:'阴沉压迫：反派谋划、霸凌、威胁。'},
 {n:'Dark2',d:'阴沉压迫：恐怖梦魇、心理压迫、步步紧逼。'},
 {n:'Tense1',d:'紧张对峙：正面冲突、剑拔弩张。'},
 {n:'Tense2',d:'紧张对峙：对峙升级、层层递进。'},
 {n:'Mysterious1',d:'神秘：氛围悬疑、诡异、暗中调查。'},
 {n:'Mysterious2',d:'神秘：悬疑侦探、暗中调查。'}
];
var AI_BGM_NAMES=AI_BGM.map(function(b){return b.n});
/* 展示CG：鉴赏阁每个版本（原版/性转版）页签底部的展示图，按立绘前缀挂（zny/znyx/cyjb/cyjg/player/playerx…）；没有就不显示 */
var AI_SHOWCASE={
zny:['assets/showcase/zny_1.jpg'],
znyx:['assets/showcase/znyx_1.jpg'],
gp:['assets/showcase/gp_1.jpg'],
ljy:['assets/showcase/ljy_1.jpg'],
ctr:['assets/showcase/ctr_1.jpg'],
ctrx:['assets/showcase/ctrx_1.jpg'],
msh:['assets/showcase/msh_1.jpg'],
zyj:['assets/showcase/zyj_1.jpg'],
lg:['assets/showcase/lg_1.jpg'],
cyjb:['assets/showcase/cyjb_1.jpg'],
cyjg:['assets/showcase/cyjg_1.jpg'],
yxkx:['assets/showcase/yxkx_1.jpg'],
zmyx:['assets/showcase/zmyx_1.jpg','assets/showcase/zmyx_2.jpg'],
dean:['assets/showcase/dean_1.jpg'],
gmx:['assets/showcase/gmx_1.jpg'],
zzy:['assets/showcase/zzy_1.jpg'],
hu:['assets/showcase/hu_1.jpg'],
fsx:['assets/showcase/fsx_1.jpg'],
gyf:['assets/showcase/gyf_1.jpg'],
gzx:['assets/showcase/gzx_1.jpg'],
gzxg:['assets/showcase/gzxg_1.jpg'],
zjm:['assets/showcase/zjm_1.jpg']
};
