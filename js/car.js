// 後輪駆動のGTカー。前後のタイヤの「ふんばる力」を、曲がる・止まる・進むで分け合う。
import {clamp,lerp,wrap,G} from './track.js';
export const CAR={m:1280,a:1.22,b:1.33,h:.54,P:285e3,Fmax:9600,cd:.92,roll:190,mu:1.34,df:2.1,track:1.62};
// ドリフト教習の車: align=前タイヤが勝手に行き先を向く強さ, lock=手で切れる角, loose=全開で後ろが逃げる量
export const DR={align:.8,lock:.30,loose:.72,from:.5,push:.6,damp:.9,hold:.75,back:1.5};
const WB=CAR.a+CAR.b,PK=.115; // PK: いちばんふんばる すべり角
const tyre=a=>{const x=a/PK,s=Math.sign(x),q=Math.abs(x);return s*(q<1?Math.sin(1.5708*Math.pow(q,.92)):Math.max(.80,1-.10*(q-1)))};
export class Car{
  constructor(track){this.track=track;this.q={};this.reset(0,0,0)}
  reset(s,d,v){const p=this.track.at(s,d);Object.assign(this,{x:p.x,y:p.y,z:p.z,yaw:p.yaw,u:v,w:0,r:0,steer:0,th:0,br:0,ax:0,ay:0,af:0,ar:0,delta:0,speed:v,surf:0,wheel:0,rpm:.4,gear:1,shiftT:0,slipF:0,slipR:0,lock:0,spin:0,hit:0,useF:0,wantK:0,ev:[],pitch:0,rollA:0});
    this.vx=Math.sin(p.yaw)*v;this.vz=Math.cos(p.yaw)*v;this.track.locate(p.x,p.z,-1,this.q);this.prog=s;this.lastS=this.q.s;this.autoGear(true)}
  autoGear(now){const T=[0,19,29,39,49.5,61,75],v=this.speed;if(now){this.gear=1;while(this.gear<6&&v>T[this.gear]*.96)this.gear++}
    else if(this.shiftT<=0){if(v>T[this.gear]*.985&&this.gear<6&&this.th>.1){this.gear++;this.shiftT=.11;this.ev.push('up')}else if(this.gear>1&&v<T[this.gear-1]*(this.br>.1?.86:.72)){this.gear--;this.ev.push('down')}}
    return v/T[this.gear]}
  step(dt,I){
    const c=CAR,q=this.q;
    // ペダルとハンドルは、すこし遅れてついてくる
    const pr=(cur,t,up,dn)=>cur+clamp(t-cur,-dn*dt,up*dt);
    this.th=pr(this.th,clamp(I.th,0,1),7,12);this.br=pr(this.br,clamp(I.br,0,1),9,14);
    const sp=this.speed,rate=(Math.abs(I.st)<Math.abs(this.steer)||I.st*this.steer<0?7.5:lerp(5,3.4,clamp(sp/55,0,1))*(I.rate||1))*dt;this.steer+=clamp(clamp(I.st,-1,1)-this.steer,-rate,rate);
    let sx=Math.sin(this.yaw),cz=Math.cos(this.yaw),u=this.vx*sx+this.vz*cz,w=this.vx*cz-this.vz*sx;
    const ad=Math.abs(q.d),hw=this.track.hw;this.surf=ad<hw?0:ad<hw+1.1?1:this.track.gravel&&this.track.gravel(q.near,q.d)?3:2;
    const mu=c.mu*[1,.97,.50,.46][this.surf],au=Math.max(Math.abs(u),.5);
    const W=c.m*G+c.df*sp*sp,tr=c.m*this.ax*c.h/WB; // 荷重移動
    const Nf=Math.max(400,W*c.b/WB-tr),Nr=Math.max(400,W*c.a/WB+tr);
    // ハンドルは「前タイヤのすべり角」を決める。切りすぎると、ふんばる力がへる
    const vaf=Math.atan2(w+c.a*this.r,au),var_=Math.atan2(w-c.b*this.r,au);
    const want=this.steer*PK*1.45,geo=clamp(vaf+want,-.56,.56);
    const slow=clamp((au-3)/5,0,1);const dm=this.dm,de=lerp(this.steer*.5,dm?clamp(vaf*DR.align+this.steer*DR.lock,-.75,.75):geo,slow);this.delta=de;
    const af=de-vaf,ar=-var_;
    // 前後の力
    if(this.shiftT>0)this.shiftT-=dt;
    let drive=this.shiftT>0?0:this.th*Math.min(c.Fmax,c.P/au);const eb=this.th<.04&&u>4?900+9*sp:0;
    let bf=this.br*W*1.06*.60,brr=this.br*W*1.06*.40;
    // ABSとトラクションコントロール（空転・ロックの手前で止める）
    const capF=mu*Nf,capR=mu*1.05*Nr;this.lock=clamp((bf/capF-.93)*4,0,1);bf=Math.min(bf,capF*.95);
    const latR=Math.min(1,Math.abs(tyre(ar)));const tc=capR*Math.sqrt(Math.max(.05,1-latR*latR*.93));this.spin=clamp((drive/tc-1)*1.5,0,1);let fr=Math.min(drive,tc)-Math.min(brr+eb,capR*.8);
    let over=0;
    if(dm){ // すべり止めなし。踏むほど後ろのふんばりがへる
      over=clamp((drive/capR-DR.from)/(1-DR.from),0,1);this.spin=over;fr=drive*DR.push-Math.min(brr+eb*.5,capR*.8)}
    const s1=clamp(u/1,-1,1);const Fxf=-bf*s1,Fxr=fr<0?fr*s1:fr;
    const kf=Math.sqrt(Math.max(.05,1-(bf/capF)**2)),kr=Math.sqrt(Math.max(.09,1-(Fxr/capR)**2));
    const Fyf=tyre(af)*capF*kf,Fyr=tyre(ar)*capR*(dm?1-DR.loose*over:Math.max(kr,.72));
    this.useF=Math.hypot(Fyf,bf)/capF;
    let drag=c.cd*sp*sp*.62+c.roll;if(this.surf===2)drag+=c.m*(1.6+sp*.045);if(this.surf===3)drag+=c.m*(4.5+sp*.10);
    const cs=Math.cos(de),sn=Math.sin(de),gx=-q.slope*(sx*q.tx+cz*q.tz)*c.m*G,gy=(q.bank)*c.m*G*(q.tx*sx+q.tz*cz);
    const ax=(Fxr+Fxf*cs-Fyf*sn*.7-drag*s1+gx)/c.m,ay=(Fyr+Fyf*cs+Fxf*sn+gy)/c.m;
    const Iz=c.m*1.65,beta=Math.atan2(w,au);let rr=(c.a*(Fyf*cs+Fxf*sn)-c.b*Fyr)/Iz-this.r*(.9+ (this.surf>1?1.2:0));
    // ドリフト: 回りすぎをおさえ、角度が深すぎるほど戻そうとする
    if(dm){rr-=this.r*DR.damp*slow;const ex=Math.abs(beta)-DR.hold;if(ex>0&&Math.abs(beta)<1.2)rr+=Math.sign(beta)*ex*DR.back}
    u+=(ax+this.r*w)*dt;w+=(ay-this.r*u)*dt;this.r+=rr*dt;
    if(slow<1){const kk=u*Math.tan(de)/WB;this.r=lerp(kk,this.r,slow);w=lerp(this.r*c.b,w,slow)} // 低速は後輪を軸に回る
    if(this.br>.1&&this.th<.1&&Math.abs(u)<.6){u=0}
    this.yaw+=this.r*dt;sx=Math.sin(this.yaw);cz=Math.cos(this.yaw);this.vx=u*sx+w*cz;this.vz=u*cz-w*sx;
    this.x+=this.vx*dt;this.z+=this.vz*dt;this.track.locate(this.x,this.z,q.near,q);
    // ガイドありのドリフト教習: 道の端に近づくと、外へ向かう勢いだけをやわらげる
    if(this.rail){const e=Math.abs(q.d)-(hw-3);if(e>0){const sd=Math.sign(q.d),nx=q.tz*sd,nz=-q.tx*sd,vn=this.vx*nx+this.vz*nz;if(vn>0){const f=Math.min(1,this.rail*e*dt);this.vx-=nx*vn*f;this.vz-=nz*vn*f}}}
    const lim=this.track.wallAt(q.near,q.d)-1.05;
    if(Math.abs(q.d)>lim){const sd=Math.sign(q.d),nx=q.tz*sd,nz=-q.tx*sd,ov=Math.abs(q.d)-lim,vn=this.vx*nx+this.vz*nz;this.x-=nx*ov;this.z-=nz*ov;if(vn>0){this.vx=(this.vx-nx*vn*1.2)*.82;this.vz=(this.vz-nz*vn*1.2)*.82;this.r*=.3;const dy=wrap(Math.atan2(q.tx,q.tz)-this.yaw);this.yaw+=dy*.12;if(vn>2)this.ev.push('wall');this.hit=1}}
    let ds=q.s-this.lastS;const L=this.track.len;if(ds>L/2)ds-=L;if(ds<-L/2)ds+=L;this.prog+=ds;this.lastS=q.s;
    this.speed=Math.hypot(this.vx,this.vz);this.u=u;this.w=w;this.y=q.y;this.ax=lerp(this.ax,ax,clamp(dt*12,0,1));this.ay=lerp(this.ay,ay,clamp(dt*12,0,1));
    this.af=af;this.ar=ar;this.slipF=clamp((Math.abs(af)/PK-.85)*1.6,0,1)*slow;this.slipR=clamp((Math.abs(ar)/PK-.85)*1.6,0,1)*slow;
    this.wheel+=u*dt/.335;this.hit=Math.max(0,this.hit-dt*3);
    const rp=this.autoGear();this.rpm=lerp(this.rpm,clamp(rp,.12,1.03)+(this.spin*.05),1-Math.exp(-dt*22));
    this.pitch+=((-this.ax*.0032)-this.pitch)*Math.min(1,dt*7);this.rollA+=((this.ay*.0036)-this.rollA)*Math.min(1,dt*7);
  }
}
// お手本ドライバー。 o.mode: 'full'=ずっと踏みっぱなし, 'late'=おくれて止まる
export class Driver{
  constructor(track,v,o={}){this.t=track;this.v=v;this.o=o;this.I={st:0,th:0,br:0}}
  think(c){const T=this.t,q=c.q,v=Math.max(4,c.speed),o=this.o,La=3.2+.30*v,s=q.s+La,d=clamp(o.line?o.line(s):T.lineAt(s),-T.hw+.9,T.hw-.9),p=T.at(s,d,this.p=this.p||{}),dx=p.x-c.x,dz=p.z-c.z,D=Math.hypot(dx,dz);
    const al=wrap(Math.atan2(dx,dz)-Math.atan2(c.vx+Math.sin(c.yaw)*3,c.vz+Math.cos(c.yaw)*3)),need=v*v*2*Math.sin(al)/D,g=CAR.mu*(G+CAR.df*v*v/CAR.m);
    const y=clamp(need/g,-1,1);this.I.st=clamp(Math.sign(y)*Math.pow(Math.asin(Math.min(1,Math.abs(y)))/1.5708,1/.92)/1.45,-.76,.76);
    const i=(q.near+Math.round(v*.09/T.ds)+1)%T.n,e=this.v[i]*(o.k||1)-c.speed;
    if(o.mode==='full'){this.I.th=1;this.I.br=0}else{const lim=1-clamp((Math.abs(this.I.st)-.40)/.42,0,1)*.75;this.I.th=e>.3?Math.min(1,.25+e*.5,Math.max(lim,.18)):e>-.8?.22:0;this.I.br=e<-.5?clamp(-e*.75,0,1):0;if(o.nobr)this.I.br=0}
    return this.I}
}
