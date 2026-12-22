// ドリフト教習: お手本ドライバーと、走りの分析（画面は使わない）
import {clamp,wrap} from './track.js';
export const slip=c=>c.speed>5?Math.atan2(c.w,Math.max(c.u,.5))*57.2958:0; // 車の向きと、進む向きのずれ（度）
export const deg=(p,dir)=>p.b*dir; // ＋なら、カーブの内がわを向いたドリフト
// mode: 'ref' 手本 / 'grip' 踏まずに曲がる / 'hold' 切ったまま全開 / 'stay' 踏みっぱなしで戻さない
export class DriftDriver{
  constructor(track,L,mode='ref',p){this.t=track;this.L=L;this.mode=mode;this.p=p||L.drv;this.c=track.corners.find(q=>q.n===L.c[0]);this.I={st:0,th:0,br:0};this.on=0}
  think(c){const T=this.t,C=this.c,q=c.q,p=this.p,I=this.I,into=C.a>0?-1:1,dir=C.a>0?1:-1,v=Math.max(4,c.speed),s=c.prog,ang=slip(c)*dir;
    const La=p.la+p.lv*v,tg=T.at(q.s+La,clamp(T.lineAt(q.s+La)*p.lk,-T.hw+1.5,T.hw-1.5),this.tg=this.tg||{}),al=wrap(Math.atan2(tg.x-c.x,tg.z-c.z)-Math.atan2(c.vx+Math.sin(c.yaw)*3,c.vz+Math.cos(c.yaw)*3));
    const pre=s<C.s0+p.in,post=s>C.s1+p.out;I.br=0;
    if(this.mode==='kart'){ // まろやか: ボタンを押している間だけ、ほどよい角度で流れる。はなすと自分で立て直す
      const near=s>C.s0-45&&s<C.s1+60;if(!this.held||!near){this.on=0;if(Math.abs(ang)>8){I.st=clamp(al*p.ke,-.76,.76);I.th=.35}else{I.st=clamp(al*2.6,-.76,.76);I.th=v<p.vt?.7:.2;I.br=v>p.vt+2?.5:0}return I}
      if(ang>14)this.on=1;if(!this.on){I.st=into*.76;I.th=1}else{I.st=clamp(al*p.ka-into*(ang-p.a)*p.kb,-.76,.76);I.th=clamp(p.th+(p.a-ang)*p.kt,p.lo,1)}return I}
    if(pre){I.st=clamp(al*2.2,-.76,.76);I.th=v<p.vt?.6:0;I.br=v>p.vt+1.5?clamp((v-p.vt)/6,.2,1):0}
    else if(this.mode==='grip'){I.st=clamp(al*2.6,-.76,.76);I.th=v<p.vt-2?.45:.15;I.br=v>p.vt?.4:0}
    else if(this.mode==='hold'){I.st=into*.76;I.th=1}
    else if(post&&this.mode==='stay'){I.st=0;I.th=1}
    else if(post){I.st=clamp(al*p.ke,-.76,.76);I.th=Math.abs(ang)>8?.35:.8}
    else{if(ang>14)this.on=1;
      if(!this.on){I.st=into*.76;I.th=1}
      else{I.st=clamp(al*p.ka-into*(ang-p.a)*p.kb,-.76,.76);I.th=clamp(p.th+(p.a-ang)*p.kt,p.lo,1)}}
    return I}
}

const DM=[
 {id:'d1',no:'D1',name:'お尻を出す',drift:1,c:['T1'],pre:70,post:80,v0:21,need:.8,
  drv:{vt:21.4,in:-12.6,out:.2,la:9.9,lv:.31,lk:.18,a:33,ka:1.23,kb:.017,th:.84,kt:.015,lo:.64,ke:3.05},bad:'grip',badT:'そっと曲がる',
  one:'大きく切って、全開。後ろがすべり出す',
  todo:['カーブの手前で、内がわへ<b>大きく</b>切る。','そのまま<b>アクセル全開</b>。お尻が外へ流れたら成功。'],
  why:'アクセルを強く踏むと、後ろのタイヤは「進む」で手いっぱいになり、横にふんばれなくなります。それがドリフトの始まりです。',
  game:'ボタンでドリフトするゲームも、「曲がりたい向きに切りながら始める」は同じです。'},
 {id:'d2',no:'D2',name:'ドリフトを保つ',drift:1,c:['T3'],pre:75,post:80,v0:19,need:2,
  drv:{vt:24.86,in:-8.56,out:-9.97,la:6.93,lv:.29,lk:.08,a:38.92,ka:.82,kb:.02,th:.83,kt:0,lo:.86,ke:2.43},bad:'hold',badT:'切ったまま全開',
  one:'すべり出したら、ハンドルを戻す',
  todo:['大きく切って全開で、すべらせる。','車が内を向きすぎたら、<b>ハンドルを戻す</b>。外へふくらむなら、また切る。','アクセルは踏んだまま。'],
  why:'アクセルで角度を保ち、ハンドルで行き先を決めます。切ったままにすると、内がわへ巻きこみます。',
  game:'ドリフト中に逆へ少し切ると大回り、内へ切ると小回り。多くのゲームで使える考え方です。'},
 {id:'d3',no:'D3',name:'立て直して抜ける',drift:1,c:['T8'],pre:75,post:80,v0:23,need:1,
  drv:{vt:25.97,in:-8,out:-6.1,la:7.15,lv:.197,lk:.016,a:30.2,ka:1.395,kb:.032,th:.92,kt:.019,lo:.714,ke:2.65},bad:'stay',badT:'最後まで全開',
  one:'出口が見えたら、アクセルをゆるめる',
  todo:['ドリフトで曲がる。','出口が見えたら、アクセルを<b>半分</b>に。','車がまっすぐになったら、また全開。'],
  why:'ゆるめると後ろのタイヤがふんばりを取りもどし、車がまっすぐになります。',
  game:'ドリフトは終わらせ方で速さが決まります。早めに立て直すと、直線でのびます。'},
];
export const DRIFT=DM;
const ON=18; // この角度をこえたらドリフト中
export function stats(T,L,R){const C=T.corners.find(q=>q.n===L.c[0]),dir=C.a>0?1:-1,into=-dir,a=R.a;
  const o={best:0,total:0,max:0,init:null,spin:false,lift:0,counter:0,stIn:0,thIn:0,off:null,side:0,endAng:0,vOut:0};let cur=0;
  for(let i=1;i<a.length;i++){const p=a[i],h=p.t-a[i-1].t,g=deg(p,dir);if(g>ON&&p.v>8){cur+=h;o.total+=h;o.best=Math.max(o.best,cur);o.init??=p.s}else cur=0;
    o.max=Math.max(o.max,g);if(Math.abs(p.b)>75)o.spin=true;
    if(p.s>C.s0-35&&p.s<C.s1){o.stIn=Math.max(o.stIn,p.st*into);if(p.s>C.s0-15)o.thIn=Math.max(o.thIn,p.th)}
    if(o.init!==null&&p.s<C.s1-30&&o.best<L.need){if(p.th<.6)o.lift+=h;if(p.st*into<-.3)o.counter+=h}
    if(p.off&&o.off===null&&p.s>C.s0-40){o.off=p.s;o.side=Math.sign(p.d)*dir}}
  const end=a[a.length-1];o.endAng=Math.abs(end?.b||0);o.vOut=end?.v||0;return o}
export function analyzeDrift(T,L,R,ref){const C=T.corners.find(q=>q.n===L.c[0]),s=stats(T,L,R),r=stats(T,L,ref),F=[],add=(id,sev,at,head,why,how)=>F.push({id,sev,s:at,head,why,how,cn:L.c[0]});
  const lost=s.off!==null&&R.offT>=1||R.wall>0;
  if(s.best<.25){
    if(s.thIn<.9)add('nogas',9,r.init,'カーブの中で、全開にしていません','踏み方が弱いと、後ろのタイヤはふんばったままです。','切ったら、アクセルの<b>いちばん上</b>を押しましょう。');
    else if(s.stIn<.45)add('nosteer',9,r.init,'ハンドルの切り方が足りません','車の向きが変わる勢いがないと、後ろは流れません。','内がわへ、指を<b>大きく</b>なぞりましょう。');
    else add('noslide',8,r.init,'すべり出していません','切るのと全開が、そろっていません。','<b>切ってから、すぐ全開</b>にしましょう。')}
  else{
    if(s.max>55||s.spin)add('deep',7,s.init,'角度がつきすぎです','角度が深すぎると、速さがなくなり、回ってしまいます。','深くなったら、アクセルを<b>少しゆるめる</b>か、ハンドルを逆へ。');
    if(s.best<L.need){if(s.lift>.25)add('lift',6,s.init,'途中でアクセルをゆるめています','ゆるめると後ろがふんばって、ドリフトが終わります。','すべっている間は、<b>踏んだまま</b>にしましょう。');
      else if(s.counter>.25)add('counter',6,s.init,'逆ハンドルが大きすぎます','大きく逆へ切ると、車がまっすぐに戻るか、反対へ振られます。','逆へは<b>ほんの少し</b>。まず指を真ん中へ戻すだけで十分です。');
      else add('short',5,s.init,`ドリフトが${s.best.toFixed(1)}秒で終わりました`,'角度が途中で消えました。','車がまっすぐになりかけたら、もう一度<b>内へ切って全開</b>。')}}
  if(lost){const inner=s.side<0||(s.off===null&&s.stIn>.5&&s.counter<.1);add('off',s.best<.25?7:8,s.off??r.init,inner?'内がわへ巻きこんでいます':'外へふくらみました',inner?'切ったままにすると、車はどんどん内を向きます。':'始めるのがおそいか、速すぎます。',inner?'すべり出したら、すぐ<b>ハンドルを戻し</b>ましょう。':'もう<b>少し手前</b>で切りはじめましょう。')}
  if(L.id==='d3'&&s.best>=.25&&(s.endAng>8||!R.done))add('recover',6.5,C.s1,'出口で立て直せていません','踏みつづけると、後ろはすべったままになります。','出口が見えたら、アクセルを<b>半分</b>にして、行きたい方を向きましょう。');
  F.sort((a,b)=>b.sev-a.sev);
  const goals=[[L.id==='d1'?`お尻を${L.need}秒すべらせた`:`${L.need}秒つづけてドリフト`,s.best>=L.need]];
  if(L.id==='d3'){goals.push(['出口でまっすぐに戻した',R.done&&s.endAng<=8]);goals.push([`出口で${Math.round(r.vOut*3.6)-30}km/h以上`,R.done&&s.vOut*3.6>=r.vOut*3.6-30])}
  goals.push(['コースの中で走りきった',R.done&&R.offT<1&&!R.wall]);
  const pass=goals.every(g=>g[1]);
  const good=s.best>=r.best*.9&&s.best>1?'長くきれいに流せました':s.max>=25&&s.max<=45?'ちょうどよい角度です':s.best>.25?'ちゃんと後ろがすべりました':null;
  return{drift:s,ref:r,faults:F,goals,pass,good,t:R.t,refT:ref.t,off:R.offT,done:R.done,m:[],loss:[],line:`ドリフト <b>${s.best.toFixed(1)}</b>秒　いちばん深い角度 <b>${Math.round(s.max)}</b>°`}}
