// 教習の中身・お手本づくり・走りの分析（画面は使わない）
import {clamp,lerp} from './track.js';
import {Car,Driver} from './car.js';
import {DRIFT,DriftDriver,analyzeDrift,slip} from './drift.js';
export const LESSONS=[
 {id:'check',no:'0',name:'実力チェック',c:['T3'],pre:215,post:150,v0:42,free:1,
  one:'まずは好きに走る。くせを見つけます',
  todo:['いつもどおりに、カーブを1つ走ってください。','終わったら、いちばん先に直すとよい所を1つ伝えます。'],
  game:'どのゲームでも、上達は「自分のくせを知る」ことから始まります。'},
 {id:'lift',no:'1',name:'アクセルをはなす',c:['T2'],pre:195,post:110,v0:40,lift:1,bad:'full',badT:'踏みっぱなし',
  one:'踏みっぱなしは、曲がれないから遅い',
  todo:['カーブの<b>手前</b>でアクセルをはなす。','車が内がわを向いたら、また踏む。'],
  why:'タイヤのふんばる力には限りがあります。速すぎると、ハンドルを切っても外へふくらみます。',
  game:'どのゲームでも同じ。曲がれないと感じたら、ハンドルを足すより先に、はなす。'},
 {id:'brake',no:'2',name:'まっすぐ止まる',c:['T1'],pre:270,post:90,v0:52,bad:'late',badT:'ブレーキがおそい',
  one:'ハンドルを切る前に、ブレーキを終える',
  todo:['<b>まっすぐのうちに</b>、ブレーキを強く踏む。','曲がりはじめたら、ブレーキをゆるめる。'],
  why:'止まる力と曲がる力は、同じタイヤの分け合いです。止まりながらでは、あまり曲がれません。',
  game:'「150・100・50」の看板や、路面の色の変わり目を、ブレーキの目印に決めておくと安定します。'},
 {id:'slow',no:'3',name:'ゆっくり入って、早く出る',c:['T3'],pre:200,post:150,v0:44,bad:'fastin',badT:'速く入りすぎ',
  one:'入口でがまん。出口でかせぐ',
  todo:['入口では「おそすぎるかな」と思うくらいまで落とす。','出口が見えたら、だれよりも<b>早く</b>踏む。'],
  why:'出口の速さは、次の直線の終わりまでずっと続きます。入口の速さは、カーブで消えてしまいます。',
  game:'直線の前のカーブほど、これが効きます。ライバルをぬくのは、たいてい出口からの直線です。'},
 {id:'line',no:'4',name:'外 → 内 → 外',c:['T8'],pre:190,post:110,v0:46,gates:1,bad:'mid',badT:'まん中を走る',
  one:'道はばを全部使って、カーブをゆるくする',
  todo:['入口は<b>外</b>、まん中で<b>内</b>、出口はまた<b>外</b>へ。','白い3つのゲートを通ってください。'],
  why:'同じカーブでも、大きな円で走るほど速いまま曲がれます。',
  game:'カートゲームでも同じ。内がわのふち（縁石）に、いちばん奥で近づくのが目印です。'},
 {id:'exit',no:'5',name:'戻しながら踏む',c:['T7'],pre:95,post:140,v0:27,bad:'power',badT:'切ったまま全開',
  one:'ハンドルを戻した分だけ、アクセルを踏む',
  todo:['ハンドルを大きく切っている間は、アクセルをがまん。','ハンドルを<b>戻しながら</b>、だんだん踏む（アクセルの指を<b>下から上へ</b>すべらせる）。'],
  why:'切ったまま全開にすると、前のタイヤが軽くなって外へ流れます。',
  game:'キーやボタンが「押すか、はなすか」だけのゲームでは、細かくポンポンと押して加減します。'},
 {id:'hair',no:'6',name:'ヘアピン',c:['T6'],pre:135,post:90,v0:34,bad:'late',badT:'ブレーキがおそい',
  one:'きついカーブほど、しっかり落とす',
  todo:['思っているより、ずっとおそくまで落とす。','内がわにつくのは、カーブの<b>後ろ半分</b>。'],
  why:'早く内がわにつくと、出口で道が足りなくなります。おくらせると、出口をまっすぐに使えます。',
  game:'ヘアピンは差がつきやすい所です。カートゲームなら、ドリフトを早めに始める所でもあります。'},
 {id:'s',no:'7',name:'S字は2つ目のために',c:['T4','T5'],pre:170,post:120,v0:42,bad:'fastin',badT:'1つ目で急ぐ',
  one:'1つ目をがまんすると、2つ目が速い',
  todo:['1つ目は少しおそめに。','1つ目の出口で<b>ふくらまず</b>、2つ目の外がわに車を置く。'],
  why:'1つ目で外へふくらむと、2つ目の入口がきつくなり、出口まで全部おそくなります。',
  game:'カーブが続く所は「最後の1つ」をいちばんきれいに。前のカーブは、その準備です。'},
 {id:'lap',no:'検',name:'卒業検定',lap:1,c:['T1','T2','T3','T4','T5','T6','T7','T8'],pre:0,post:0,v0:44,
  one:'1周。8つのカーブを、つなげて走る',
  todo:['コースアウトしないことを、いちばん大事に。','カーブごとに、いちばん損をした所を伝えます。'],
  game:'新しいコースを覚えるときも、「損が大きいカーブを1つずつ」がいちばんの近道です。'},
 ...DRIFT,
];
const S1=1; // 1mごとに記録
export class Recorder{
  constructor(){this.a=[];this.t=0;this.over=0;this.offT=0;this.offS=null;this.wall=0}
  step(c,dt){this.t+=dt;if(c.surf>1){this.offT+=dt;if(this.offS===null)this.offS=c.prog}
    if(c.slipF>.45&&c.speed>9&&c.surf<2)this.over+=dt;
    const n=this.next??(this.next=Math.ceil(c.prog));if(c.prog>=n){this.a.push({s:c.prog,d:c.q.d,v:c.speed,th:c.th,br:c.br,st:c.steer,t:this.t,x:c.x,z:c.z,yaw:c.yaw,sf:c.slipF,off:c.surf>1?1:0,b:slip(c)});this.next=Math.floor(c.prog)+S1}}
}
export const at=(r,s)=>{const a=r.a;let lo=0,hi=a.length-1;if(s<=a[0].s)return a[0];if(s>=a[hi].s)return a[hi];while(hi-lo>1){const m=lo+hi>>1;a[m].s<=s?lo=m:hi=m}return a[s-a[lo].s<a[hi].s-s?lo:hi]};
export function profile(T,lat=11.2,brk=10.8){const v=T.profile(lat,brk,70);for(let i=0;i<T.n;i++){const k=Math.abs(T.lk[i]);v[i]*=1-.09*clamp((k-.030)/.02,0,1)}
  for(let p=0;p<2;p++)for(let i=T.n-1;i>=0;i--)v[i]=Math.min(v[i],Math.sqrt(v[(i+1)%T.n]**2+2*brk*T.ds));return v}
export function span(T,L){if(L.lap)return{a:60,s0:60,s1:T.len+100};const c=L.c.map(n=>T.corners.find(q=>q.n===n));return{a:c[0].s0-L.pre,s0:c[0].s0-L.pre,s1:Math.min(c[c.length-1].s1+L.post,c[c.length-1].s1+L.post)}}
export function simulate(T,L,mode,v){
  const sp=span(T,L),c=new Car(T);let o={},pv=v;
  if(L.drift){c.dm=1;c.reset(sp.a,T.lineAt(sp.a),L.v0);const D=new DriftDriver(T,L,mode||'ref'),R=new Recorder(),dt=1/120;while(c.prog<sp.s1&&R.t<(mode?11:20)){c.step(dt,D.think(c));R.step(c,dt)}R.done=c.prog>=sp.s1;return R}
  if(L.lift&&!mode){const c=marksC(T,L.c[0]),w=profile(T,11.8,2.6);pv=v.map((q,i)=>{const s=i*T.ds;return s>sp.a-5&&s<c.s1?w[i]:q});o.nobr=1}
  if(mode==='full')o.mode='full';if(mode==='fastin'){pv=T.profile(19,11,70)}if(mode==='late'){pv=T.profile(12,22,70)}
  if(mode==='mid'){o.line=()=>0;pv=profile(T,8.4,10)}
  c.reset(sp.a,T.lineAt(sp.a),L.v0);const D=new Driver(T,pv,o),R=new Recorder(),dt=1/120;let n=0;
  while(c.prog<sp.s1&&R.t<(L.lap?150:26)&&n++<2e4){const I=D.think(c);if(mode==='power'&&c.prog>marksC(T,L.c[0]).s0-4)I.th=1,I.br=0;c.step(dt,I);R.step(c,dt)}
  R.done=c.prog>=sp.s1;return R}
const marksC=(T,n)=>T.corners.find(c=>c.n===n);
// 1つのカーブでの走りを、数字にする
export function measure(T,R,cn,ref){
  const c=marksC(T,cn),dir=Math.sign(c.a),a=R.a,m={dir}; // dir ＋=右カーブ。内がわは d が マイナス
  const a0=a[0].s,win=(s,e)=>a.filter(p=>p.s>=s&&p.s<=e);const prev=ref?ref.from:c.s0-190;m.from=Math.max(a0,prev);
  const body=win(c.s0-15,c.s1+12),zone=win(m.from,c.s1+15);if(!body.length)return null;
  let mn=body[0];for(const p of body)if(p.v<mn.v)mn=p;m.sMin=mn.s;m.vMin=mn.v;
  const inn=p=>T.hw+p.d*dir; // 内がわのふちまで
  let ap=body[0];for(const p of body)if(inn(p)<inn(ap))ap=p;m.sApex=ap.s;m.inApex=inn(ap);
  const tin=zone.find(p=>p.s>c.s0-45&&-p.st*dir>.20);m.sIn=ref?ref.sIn:(tin?tin.s:c.s0-10);m.sInMe=tin?tin.s:null;
  m.vIn=at(R,m.sIn).v;m.outIn=Math.min(...win(Math.max(a0,c.s0-75),c.s0+4).map(p=>T.hw-p.d*dir));
  const lift=zone.find(p=>p.th<.35&&p.s>m.from+4);m.sLift=lift&&lift.s<c.s1?lift.s:null;
  const br=zone.find(p=>p.br>.2);m.sBr=br&&br.s<c.s1?br.s:null;m.maxBr=Math.max(...zone.map(p=>p.br));
  const aft=win(m.sMin,c.s1+90);const ref_=ref?ref.sMin:m.sMin;const go=win(Math.max(ref_-25,c.s0),c.s1+90);let g=null;for(let i=0;i<go.length;i++){if(go[i].th>.55&&go.slice(i,i+12).every(p=>p.th>.3)){g=go[i];break}}m.sGo=g?g.s:null;
  m.vOut=at(R,c.s1+45).v;const ex=win(c.s1-8,c.s1+60);m.outEx=Math.min(...ex.map(p=>T.hw-p.d*dir));
  m.brTurn=0;m.coast=0;m.thTurn=0;for(let i=1;i<zone.length;i++){const p=zone[i],h=p.t-zone[i-1].t;if(p.br>.5&&Math.abs(p.st)>.45)m.brTurn+=h;if(p.s>c.s0-10&&p.br<.1&&p.th<.1)m.coast+=h;if(p.s>c.s0&&p.s<c.s1&&p.th>.8&&Math.abs(p.st)>.62)m.thTurn+=h}
  m.maxSt=Math.max(...body.map(p=>Math.abs(p.st)));m.scrub=0;for(let i=1;i<body.length;i++)if(body[i].sf>.45)m.scrub+=body[i].t-body[i-1].t;
  const o=a.find(p=>p.off&&p.s>c.s0-60&&p.s<c.s1+80);m.off=o?o.s:null;m.offSide=o?Math.sign(o.d)*dir:0;
  const e0=Math.max(a0,c.s0-120),e1=c.s1+80;m.time=at(R,e1).t-at(R,e0).t;return m}
const k=v=>Math.round(v*3.6),mt=v=>Math.round(Math.abs(v));
// 直す所をさがす。sev は だいたいの損の大きさ
export function faults(T,m,r,cn,focus=[]){
  const F=[],add=(id,sev,s,head,why,how)=>F.push({id,sev:sev*(focus.includes(id)?2.6:1),s,head,why,how,cn});
  const sec=(ds,v)=>Math.abs(ds)/Math.max(10,v);const dvIn=k(m.vIn)-k(r.vIn);
  const never=m.sLift===null&&m.sBr===null;
  if(never)add('never',9,r.sBr||r.sLift||r.sIn,'アクセルを一度もはなしていません','速さが落ちないまま入ると、タイヤのふんばりが足りず、外へふくらみます。',`看板が見えたら、まず<b>アクセルをはなす</b>。それだけで曲がれるようになります。`);
  else{
    if(r.sBr!==null&&m.sBr===null)add('nobrake',6,r.sBr,'ブレーキを使っていません','はなすだけでは、このカーブに合う速さまで落ちません。','まっすぐのうちに、ブレーキを<b>強く1回</b>踏みましょう。');
    else if(r.sBr!==null){const e=m.sBr-r.sBr;
      if(e>7)add('late',2+e*.12,m.sBr,`ブレーキが${mt(e)}mおそい`,`${sec(e,m.vIn+8).toFixed(1)}秒ぶん遅れると、入口で速すぎて曲がれません。`,`あと<b>車${Math.max(1,Math.round(e/4.5))}台ぶん手前</b>で踏みはじめましょう。`);
      else if(e<-24)add('early',.6+(-e-24)*.02,m.sBr,`ブレーキが${mt(e)}m早い`,'安全ですが、直線の速さをすてています。',`<b>5mずつ</b>おくらせてみましょう。一気に変えないのがコツです。`)}
    else if(r.sLift!==null){const e=(m.sLift??m.sBr)-r.sLift;if(e>14)add('liftlate',2+e*.08,m.sLift??m.sBr,`はなすのが${sec(e,m.vIn).toFixed(1)}秒おそい`,'曲がりはじめてからはなしても、速さはすぐには落ちません。',`あと<b>${mt(e)}m手前</b>ではなしましょう。`)}
    if(dvIn>8)add('fast',2.2+dvIn*.10,r.sIn,`入口が${dvIn}km/h速すぎます`,'入口で速すぎると、外へふくらんで、踏むのがおくれます。',`曲がりはじめる所で<b>${k(r.vIn)}km/h</b>が目安です。`);
    else if(dvIn<-16)add('slowin',.7-dvIn*.02,r.sIn,`入口が${-dvIn}km/hおそすぎます`,'落としすぎです。タイヤにはまだ余裕があります。',`曲がりはじめる所で<b>${k(r.vIn)}km/h</b>まで上げてみましょう。`)}
  if(m.brTurn>.6)add('brturn',1+m.brTurn*2,m.sInMe||r.sIn,`切りながら強いブレーキが${m.brTurn.toFixed(1)}秒`,'前のタイヤが「止まる」で手いっぱいになり、曲がれません。','切りはじめたら、ブレーキを<b>ゆるめて</b>いきましょう。');
  if(m.outIn>3.4&&r.outIn<3)add('entry',.8+(m.outIn-3)*.35,r.sIn,`入口で外がわに${mt(m.outIn)}mあまっています`,'道はばを使わないと、カーブが自分できつくなります。','曲がる前に、<b>外の白線</b>まで車をよせておきましょう。');
  if(m.inApex>2.6)add('apex',.8+(m.inApex-2.4)*.4,r.sApex,`内がわに${m.inApex.toFixed(1)}m届いていません`,'内がわにつかないと、遠回りになり、出口も苦しくなります。','内がわの<b>赤白の縁石</b>を見ながらハンドルを切りましょう。見た方へ車は行きます。');
  else if(m.sApex<r.sApex-16)add('earlyapex',1,m.sApex,`内がわにつくのが${mt(m.sApex-r.sApex)}m早い`,'早く内がわにつくと、出口で道が足りなくなります。','切りはじめを<b>一呼吸おそく</b>しましょう。');
  if(m.thTurn>.8)add('power',never?.5:1+Math.min(2,m.thTurn)*1.6,m.sApex,`切ったまま全開が${m.thTurn.toFixed(1)}秒`,'前のタイヤが軽くなって、外へ流れます。','ハンドルを<b>戻した分だけ</b>踏みましょう。');
  if(m.scrub>.7)add('scrub',never?.4:.8+Math.min(2,m.scrub),m.sMin,`ハンドルの切りすぎが${m.scrub.toFixed(1)}秒`,'「キー」と鳴っている間は、切っても曲がりません。速さだけがへります。','鳴ったら、少し<b>戻す</b>か、アクセルを<b>はなす</b>。');
  if(!never){if(m.sGo===null)add('nogo',2,r.sGo||r.sMin,'出口で踏めていません','出口の速さは、次の直線の終わりまで続きます。','出口の外がわが見えたら、<b>まよわず踏む</b>。');
    else if(r.sGo!==null&&m.sGo-r.sGo>16)add('golate',.7+(m.sGo-r.sGo)*.035,m.sGo,`踏みはじめが${mt(m.sGo-r.sGo)}mおそい`,'出口の速さは、次の直線の終わりまで続きます。','車が出口を向いたら、すぐに<b>踏みはじめ</b>ましょう。');
    if(m.outEx>4.2&&m.off===null&&r.outEx<3)add('exit',.5+(m.outEx-4)*.2,marksC(T,cn).s1+15,`出口で外がわに${mt(m.outEx)}mあまっています`,'道があまっているのは、もっと早く踏めたしるしです。','ハンドルを戻して、<b>外の白線まで</b>車を行かせましょう。')}
  if(m.off!==null){for(const f of F)f.sev+=['never','late','nobrake','fast','liftlate','power','earlyapex'].includes(f.id)?6:0;if(!F.some(f=>f.sev>6))add('off',7,m.off,m.offSide<0?'内がわに切りこみすぎました':'外へはみ出しました',m.offSide<0?'縁石より内がわの芝は、すべって速さが落ちます。':'カーブの出口で、道が足りなくなりました。',m.offSide<0?'切りはじめを、<b>少しおくらせて</b>みましょう。':'入口の速さを、あと<b>5km/hだけ</b>落としてみましょう。')}
  return F.sort((a,b)=>b.sev-a.sev)}
const FOCUS={check:[],lift:['never','liftlate'],brake:['late','early','nobrake','brturn'],slow:['fast','golate','nogo'],line:['entry','apex','exit','earlyapex'],exit:['power','scrub'],hair:['fast','late','earlyapex'],s:['fast','entry','golate']};
export const RECO={never:'lift',liftlate:'lift',off:'slow',nobrake:'brake',late:'brake',early:'brake',brturn:'brake',fast:'slow',slowin:'slow',golate:'slow',nogo:'slow',entry:'line',apex:'line',earlyapex:'line',exit:'line',power:'exit',scrub:'exit'};
// 課目ごとの合格の条件。 [文, できたか] を返す
function goals(L,T,m,r,R){const on=R.offT<.35,e=[],last=m[m.length-1],rl=r[r.length-1],a=m[0],q=r[0];
  const G=(t,ok)=>e.push([t,!!ok]);
  if(L.id==='lift'){G('カーブの前ではなした',a.sLift!==null&&a.sLift<q.sIn+10||a.sBr!==null&&a.sBr<q.sIn+10);G(`出口で${k(q.vOut)-22}km/h以上`,k(a.vOut)>=k(q.vOut)-22)}
  if(L.id==='brake'){G('ちょうどよい所でブレーキ',a.sBr!==null&&a.sBr-q.sBr<=14&&a.sBr-q.sBr>=-38);G(`入口で${k(q.vIn)+9}km/h以下`,k(a.vIn)<=k(q.vIn)+9)}
  if(L.id==='slow'){G(`入口で${k(q.vIn)+8}km/h以下`,k(a.vIn)<=k(q.vIn)+8);G(`出口で${k(q.vOut)-11}km/h以上`,k(a.vOut)>=k(q.vOut)-11)}
  if(L.id==='line'){G('入口で外',a.outIn<=3.1);G('まん中で内',a.inApex<=2.5);G('出口で外',a.outEx<=3.6)}
  if(L.id==='exit'){G('切ったまま全開にしない',a.thTurn<=.9&&a.scrub<=1);G(`出口で${k(q.vOut)-16}km/h以上`,k(a.vOut)>=k(q.vOut)-16)}
  if(L.id==='hair'){G(`入口で${k(q.vIn)+16}km/h以下`,k(a.vIn)<=k(q.vIn)+16);G(`${k(q.vMin)+9}km/h以下まで落とした`,a.off===null&&k(a.vMin)<=k(q.vMin)+9);G(`出口で${k(q.vOut)-12}km/h以上`,k(a.vOut)>=k(q.vOut)-12)}
  if(L.id==='s'){G('1つ目でふくらまない',a.outEx>=1.1&&a.off===null);G(`2つ目の出口で${k(rl.vOut)-12}km/h以上`,k(last.vOut)>=k(rl.vOut)-12)}
  G('コースアウトなし',on);return e}
export function analyze(T,L,R,ref){
  if(L.drift)return analyzeDrift(T,L,R,ref);
  const r=ref.m,m=[];L.c.forEach((n,i)=>m.push(measure(T,R,n,r[i])));const out={m,ref:r,t:R.t,refT:ref.t,off:R.offT,done:R.done};
  let F=[];L.c.forEach((n,i)=>{if(!m[i])return;const f=faults(T,m[i],r[i],n,FOCUS[L.id]||[]);if(L.lap){const loss=m[i].time-r[i].time;f.forEach(q=>q.sev=q.sev*.12+loss*4)}F.push(...f)});
  F.sort((a,b)=>b.sev-a.sev);out.faults=F;out.loss=L.c.map((n,i)=>m[i]?m[i].time-r[i].time:null);
  if(L.lap){const q=R.t/ref.t,rk=R.offT>4?null:q<=1.05?'優':q<=1.12?'良':q<=1.24?'可':null;out.rank=rk;out.pass=!!rk;out.goals=[[`${fmt(ref.t*1.24)}以内で1周`,q<=1.24],['コースアウトは合計4秒まで',R.offT<=4]]}
  else if(L.free){out.pass=true;out.goals=[]}
  else{out.goals=goals(L,T,m,r,R);out.pass=out.goals.every(g=>g[1])}
  // ほめる所を1つ
  const a=m[0],q=r[0],good=[];if(a&&!L.lap){if(R.offT<.12)good.push([1,'コースの中で走りきりました']);if(q.sBr!==null&&a.sBr!==null&&Math.abs(a.sBr-q.sBr)<8)good.push([4,'ブレーキの場所がぴったりです']);if(Math.abs(k(a.vIn)-k(q.vIn))<5)good.push([3,'入口の速さがちょうどよいです']);if(a.inApex<1.8&&a.off===null)good.push([2,'内がわにきれいにつけました']);if(k(m[m.length-1].vOut)>=k(r[r.length-1].vOut)-3)good.push([3.5,'出口の速さが、お手本なみです'])}
  good.sort((x,y)=>y[0]-x[0]);out.good=good[0]?.[1]||null;return out}
export const fmt=t=>{if(t==null||!isFinite(t))return'-';const m=Math.floor(t/60),s=t-m*60;return m?`${m}分${s.toFixed(1).padStart(4,'0')}秒`:`${s.toFixed(1)}秒`};
export function makeRef(T,L,v){const R=simulate(T,L,null,v);if(L.drift){R.m=[];return R}R.m=L.c.map(n=>{const m=measure(T,R,n,null);const f=m.sGo!==null&&R.a.find(p=>p.s>=m.sGo&&p.th>.88);m.sFull=f?f.s:m.sGo;return m});return R}
