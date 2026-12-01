/* 剧本模式已整体移除，只剩 AI 模式。
   engine.js 里尚未完全清理的旧代码还会引用下面几个全局名，这里留空壳保证页面能加载。
   S/L/GT/ENDINGS/LANES 都是空的；toneTier 永远返回 0（不再按好感改语气）。 */
var S=[],L={},GT=[],ENDINGS={},LANES=[];
function toneTier(){return 0}
var WORST_NEG1=5,WORST_NEG2=9,WORST_AFF=-4,PERF_AFF=62,PERF_FR=4,PERF_MG=10;
var A_HI=54,A_MID=34,B_MID=34,B_TRUE=50,SOY_MID=40,SOY_TOP=62,CAUGHT=12;
var COLD=14,DRAMA_GATE=28,SOY_GATE=34,SOY_GATE2=44;
var TONE_COLD=[3,14],TONE_DIST=[8,26],TONE_SCOLD=-6,NEG_BAD=-4;
function PAIRN(v){var r=((v&&v.pg==='f')?'f':'m')+((v&&v.sex==='g')?'f':'m');return r==='mm'?'兄弟俩':r==='ff'?'姐妹俩':'小情侣'}
