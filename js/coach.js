// Claudeに走りを相談する（claude.ai のアーティファクトで開いたときだけ使える）
import {LESSONS} from './lessons.js';
let sample=null,busy=false;const wait=[];
(async()=>{try{if(window.claude&&claude.use){sample=await claude.use('sample');if(sample)wait.forEach(f=>f())}}catch(e){sample=null}})();
export const onCoach=f=>sample?f():wait.push(f);
const k=v=>Math.round(v*3.6),n=(v,u='')=>v==null?'なし':Math.round(v)+u;
export function describe(L,A,S){if(L.drift){const f=(x,n)=>`${n}: ドリフト最長${x.best.toFixed(1)}秒 最大角度${Math.round(x.max)}度 出口${k(x.vOut)}km/h 出口の角度${Math.round(x.endAng)}度`;return `課目: ドリフト「${L.name}」（後輪駆動、すべり止めなし。大きく切って全開で始め、アクセルで角度を保ち、ハンドルで行き先を決める）\n結果: ${A.pass?'合格':'まだ'}\n${f(A.drift,'本人')}\n${f(A.ref,'手本')}\nコースアウト${A.off.toFixed(1)}秒\nアプリが見つけた課題: ${A.faults.slice(0,3).map(q=>q.head).join('、')||'とくになし'}`}
  const one=(m,r,c)=>`・${c}（右左: ${m.dir>0?'右':'左'}カーブ）\n  本人: 入口${k(m.vIn)}km/h 最低${k(m.vMin)}km/h 出口${k(m.vOut)}km/h / アクセルをはなした地点${n(m.sLift,'m')} ブレーキ開始${n(m.sBr,'m')} 踏みなおし${n(m.sGo,'m')} / 入口で外側の余り${m.outIn.toFixed(1)}m 内側の余り${m.inApex.toFixed(1)}m 出口で外側の余り${m.outEx.toFixed(1)}m / 切ったまま全開${m.thTurn.toFixed(1)}秒 切りすぎ${m.scrub.toFixed(1)}秒 ${m.off!=null?'コースアウトあり':'コースアウトなし'}\n  手本: 入口${k(r.vIn)}km/h 最低${k(r.vMin)}km/h 出口${k(r.vOut)}km/h / はなす${n(r.sLift,'m')} ブレーキ${n(r.sBr,'m')} 踏みなおし${n(r.sGo,'m')}`;
  let m=L.c.map((c,i)=>A.m[i]&&{i,t:one(A.m[i],A.ref[i],c),l:A.loss[i]}).filter(Boolean);if(L.lap)m=m.sort((a,b)=>b.l-a.l).slice(0,3);
  return `課目: ${L.name}\n結果: ${A.pass?'合格':'まだ'} / 本人${A.t.toFixed(1)}秒、手本${A.refT.toFixed(1)}秒\n${m.map(q=>q.t+(L.lap?`\n  損した時間 約${q.l.toFixed(1)}秒`:'')).join('\n')}\nアプリが見つけた課題: ${A.faults.slice(0,3).map(f=>f.head).join('、')||'とくになし'}\nこれまでの練習: ${LESSONS.map(l=>{const q=S.les[l.id];return q?`${l.name}${q.n}回${q.a?'(合格)':''}`:''}).filter(Boolean).join('、')||'はじめて'}`}
export async function ask(q,ctx,onText,signal){if(!sample||busy)return null;busy=true;
  try{const r=await sample(`あなたは、レースゲームが苦手な大人に教える、やさしくて的確な運転コーチです。下の走行データを読んで、日本語で答えてください。\n決まり:\n・いちばん大事なことを1つだけ選び、最初の1文で言う。\n・次の1本でためす具体的な動作を1つ書く（どこで、何を、どのくらい）。地点は「50の看板のあたり」のように画面で見える目印で言う（看板はカーブの150m・100m・50m手前。ゆるいカーブは100と50だけ）。\n・全部で150字くらい。むずかしい用語、見出し、箇条書き、記号のかざりは使わない。\n・データにないことは言わない。\n・このゲームのアクセルとブレーキは押すかはなすかだけ。踏む強さの加減はすすめない。\n\n走行データ（地点の数字はコース上の距離。大きいほど先）:\n${ctx}\n\n本人の質問: ${q||'次に何を直せばいいですか。'}`,{onText:({text})=>onText(text),cache:false,signal});return r.text}
  finally{busy=false}}
export const lost=()=>{sample=null};
