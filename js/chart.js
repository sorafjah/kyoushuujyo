// 上から見た図と、速さのグラフ
import {clamp,lerp} from './track.js';
import {at} from './lessons.js';
const C={me:'#e8590c',ref:'#1f6fd6',go:'#12a150',stop:'#d0202a',co:'#8b9790',road:'#59605c',line:'#fff',ink:'#16211c'};
const F='"BIZ UDPGothic","Hiragino Sans",sans-serif',N='700 %px "Barlow Condensed","Arial Narrow",sans-serif';
function fit(c){const r=c.getBoundingClientRect(),k=Math.min(2.5,devicePixelRatio||1),w=Math.max(60,r.width),h=Math.max(60,r.height);if(c.width!==Math.round(w*k)||c.height!==Math.round(h*k)){c.width=Math.round(w*k);c.height=Math.round(h*k)}const g=c.getContext('2d');g.setTransform(k,0,0,k,0,0);return[g,w,h]}
// runs: [{r:記録, col, name, pedal:色分け}]
export class TopView{
  constructor(cv,T,runs,a,b,o={}){Object.assign(this,{cv,T,runs,a,b,o,t:0,on:true});const h=T.at(o.up??a+30,0).yaw;this.h=h;let last=performance.now();const f=n=>{if(!cv.isConnected&&this.seen)return;if(cv.isConnected)this.seen=1;requestAnimationFrame(f);const d=Math.min(.05,(n-last)/1000);last=n;if(cv.isConnected){this.t+=d*(o.rate||1);this.draw()}};requestAnimationFrame(f)}
  R(x,z){const c=Math.cos(this.h),s=Math.sin(this.h);return[-(x*c-z*s),-(x*s+z*c)]}
  draw(){const [g,w,h]=fit(this.cv),{T,a,b,runs,o}=this;if(this.w!==w||this.H!==h){this.w=w;this.H=h;let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;const inc=(x,z,m)=>{const p=this.R(x,z);x0=Math.min(x0,p[0]-m);x1=Math.max(x1,p[0]+m);y0=Math.min(y0,p[1]-m);y1=Math.max(y1,p[1]+m)};for(let s=a;s<=b;s+=4){const p=T.at(s,0);inc(p.x,p.z,T.hw+5)}for(const r of runs)for(const p of r.r.a)if(p.s>=a&&p.s<=b)inc(p.x,p.z,4);const k=Math.min(w/(x1-x0),h/(y1-y0));this.k=k;this.ox=w/2-(x0+x1)/2*k;this.oy=h/2-(y0+y1)/2*k}
    const k=this.k,P=(x,z)=>{const p=this.R(x,z);return[p[0]*k+this.ox,p[1]*k+this.oy]};g.clearRect(0,0,w,h);g.lineJoin='round';g.lineCap='butt';
    const edge=(d,s0,s1)=>{for(let s=s0;s<=s1;s+=o.lap?5:2){const p=T.at(s,d),q=P(p.x,p.z);g.lineTo(q[0],q[1])}};
    const rd=(m,c)=>{g.fillStyle=c;g.beginPath();edge(m,a-60,b+60);const L=[];for(let s=b+60;s>=a-60;s-=o.lap?5:2){const p=T.at(s,-m),q=P(p.x,p.z);g.lineTo(q[0],q[1])}g.fill()};rd(T.hw+.7,'#fff');rd(T.hw,C.road);
    if(o.zone){const z=o.zone;g.fillStyle='rgba(208,32,42,.55)';g.beginPath();edge(T.hw,z[0],z[1]);for(let s=z[1];s>=z[0];s-=2){const p=T.at(s,-T.hw),q=P(p.x,p.z);g.lineTo(q[0],q[1])}g.fill()}
    const tm=Math.max(...runs.map(r=>at(r.r,b).t-at(r.r,a).t));const cyc=tm+1.2,t=this.t%cyc;
    for(const r of runs){const A=r.r.a;r.t0=r.t0??at(r.r,a).t;const w0=o.lap?2:Math.max(2.2,k*.7);let prev=null;g.lineWidth=r.pedal?w0*1.5:w0;for(const p of A){if(p.s<a||p.s>b){prev=null;continue}const q=P(p.x,p.z);if(prev){g.strokeStyle=r.pedal?(p.br>.15?C.stop:p.th>.3?C.go:'#e9d77a'):r.line||r.col;g.beginPath();g.moveTo(prev[0],prev[1]);g.lineTo(q[0]+(q[0]-prev[0])*.2,q[1]+(q[1]-prev[1])*.2);g.stroke()}prev=q}}
    for(const m of o.marks||[]){const p=T.at(m.s,m.d??T.lineAt(m.s)),q=P(p.x,p.z);g.strokeStyle='#fff';g.lineWidth=6;g.beginPath();g.arc(q[0],q[1],11,0,7);g.stroke();g.strokeStyle=C.stop;g.lineWidth=3.5;g.beginPath();g.arc(q[0],q[1],11,0,7);g.stroke()}
    for(const m of o.names||[]){const p=T.at(m.s,m.d),q=P(p.x,p.z);g.font=`700 13px ${F}`;g.textAlign='center';g.textBaseline='middle';const tw=g.measureText(m.t).width;const X=clamp(q[0],tw/2+8,w-tw/2-8),Y=clamp(q[1],14,h-14);g.fillStyle='rgba(22,33,28,.85)';g.fillRect(X-tw/2-6,Y-11,tw+12,22);g.fillStyle='#fff';g.fillText(m.t,X,Y+1)}
    for(const r of runs){const A=r.r.a;let i=0;while(i<A.length-1&&A[i].t<r.t0+t)i++;const p=A[i],q=P(p.x,p.z),L=clamp(4.5*k,12,30),W=L*.46,y=p.yaw-this.h;g.save();g.translate(q[0],q[1]);g.rotate(-y);g.fillStyle='#fff';rr(g,-W/2-1.6,-L/2-1.6,W+3.2,L+3.2,4);g.fillStyle=r.col;rr(g,-W/2,-L/2,W,L,3);g.fillStyle='rgba(10,20,30,.75)';g.fillRect(-W*.34,-L*.16,W*.68,L*.17);if(p.br>.15){g.fillStyle='#ff1f2a';g.fillRect(-W/2,L/2-3,W,4)}g.restore();r.now=p}
    if(this.o.tick)this.o.tick(runs)}}
function rr(g,x,y,w,h,r){g.beginPath();g.roundRect?g.roundRect(x,y,w,h,r):g.rect(x,y,w,h);g.fill()}
export function speedChart(cv,me,ref,a,b,fault){const [g,w,h]=fit(cv);g.clearRect(0,0,w,h);const L=40,R=w-10,Tp=24,ph=13,B=h-ph*2-30,X=s=>L+(s-a)/(b-a)*(R-L);const M=[me,ref].flatMap(r=>r.a.filter(p=>p.s>=a&&p.s<=b).map(p=>p.v*3.6));const lo=Math.floor(Math.max(0,Math.min(...M)-12)/20)*20,hi=Math.ceil((Math.max(...M)+6)/20)*20,Y=v=>B-(v-lo)/(hi-lo)*(B-Tp);
  g.font=`400 12px ${F}`;g.textBaseline='middle';g.textAlign='right';const st=hi-lo>120?40:20;for(let v=lo;v<=hi;v+=st){g.strokeStyle='#d5dfd8';g.lineWidth=1;g.beginPath();g.moveTo(L,Y(v));g.lineTo(R,Y(v));g.stroke();g.fillStyle='#4a5a52';g.fillText(v,L-6,Y(v))}
  if(fault!=null&&fault>a&&fault<b){g.fillStyle='rgba(208,32,42,.13)';g.fillRect(X(fault)-9,Tp-6,18,h-Tp);}
  const ln=(r,c,lw)=>{g.strokeStyle=c;g.lineWidth=lw;g.lineJoin='round';g.beginPath();for(const p of r.a)if(p.s>=a&&p.s<=b)g.lineTo(X(p.s),Y(p.v*3.6));g.stroke()};ln(ref,C.ref,2.5);ln(me,C.me,3.5);
  g.textAlign='left';g.font=`700 13px ${F}`;g.fillStyle=C.ink;g.fillText('速さ km/h',L,10);g.fillStyle=C.me;const x=w-190;g.fillRect(x,8,16,4);g.fillText('あなた',x+21,10);g.fillStyle=C.ref;g.fillRect(x+84,8,16,4);g.fillText('お手本',x+105,10);
  [[ref,'手本'],[me,'自分']].forEach(([r,n],j)=>{const y=B+18+j*(ph+3);g.fillStyle='#4a5a52';g.font=`400 12px ${F}`;g.textAlign='right';g.fillText(n,L-6,y+ph/2);g.fillStyle='#e6ece8';g.fillRect(L,y,R-L,ph);let q=null;for(const p of r.a){if(p.s<a||p.s>b)continue;if(q){const c=p.br>.15?C.stop:p.th>.3?C.go:null;if(c){g.fillStyle=c;g.fillRect(X(q.s),y,X(p.s)-X(q.s)+.6,ph)}}q=p}})}
// ドリフト角度のグラフ（緑の帯がドリフト中の目安）
export function angleChart(cv,me,ref,a,b,dir,fault){const [g,w,h]=fit(cv);g.clearRect(0,0,w,h);const L=40,R=w-10,Tp=26,B=h-22,X=s=>L+(s-a)/(b-a)*(R-L),Y=v=>B-(clamp(v,-20,70)+20)/90*(B-Tp);
  g.fillStyle='rgba(18,161,80,.14)';g.fillRect(L,Y(50),R-L,Y(18)-Y(50));g.font=`400 12px ${F}`;g.textBaseline='middle';g.textAlign='right';for(const v of[0,20,40,60]){g.strokeStyle='#d5dfd8';g.lineWidth=1;g.beginPath();g.moveTo(L,Y(v));g.lineTo(R,Y(v));g.stroke();g.fillStyle='#4a5a52';g.fillText(v+'°',L-6,Y(v))}
  if(fault!=null&&fault>a&&fault<b){g.fillStyle='rgba(208,32,42,.13)';g.fillRect(X(fault)-9,Tp-6,18,B-Tp+6)}
  const ln=(r,c,lw)=>{g.strokeStyle=c;g.lineWidth=lw;g.lineJoin='round';g.beginPath();for(const p of r.a)if(p.s>=a&&p.s<=b)g.lineTo(X(p.s),Y((p.b||0)*dir));g.stroke()};ln(ref,C.ref,2.5);ln(me,C.me,3.5);
  g.textAlign='left';g.font=`700 13px ${F}`;g.fillStyle=C.ink;g.fillText('ドリフト角度',L,10);const x=w-190;g.fillStyle=C.me;g.fillRect(x,8,16,4);g.fillText('あなた',x+21,10);g.fillStyle=C.ref;g.fillRect(x+84,8,16,4);g.fillText('お手本',x+105,10)}
