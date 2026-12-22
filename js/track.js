// コースの形・理想の走行ライン（計算だけ）
// y が上。d は中心から左が＋。yaw は +z が 0 で左回りが＋。曲率は＋が左コーナー。
export const G=9.81;
export const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t, smooth=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
export const wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
// 直線:[長さ]  コーナー:[長さ0, 半径, 角度(右が＋), 名前]
export const SEGS=[
  {l:450},{r:44,a:92,n:'T1'},{l:180},{r:82,a:-60,n:'T2'},{l:190},{r:58,a:134,n:'T3'},{l:300,free:1},
  {r:54,a:-62,n:'T4'},{l:30},{r:52,a:88,n:'T5'},{l:170},{r:18,a:168,n:'T6'},{l:110},{r:40,a:-88,n:'T7'},{l:200,free:1},{r:66,a:88,n:'T8'},
];
function build(segs,ds){let x=0,z=0,h=0;const P=[],C=[];let s=0;for(const g of segs){const s0=s;
    if(g.l){const n=Math.max(1,Math.round(g.l/ds)),d=g.l/n;for(let i=0;i<n;i++){P.push([x,z]);x+=Math.sin(h)*d;z+=Math.cos(h)*d}s+=g.l}
    else{const L=g.r*Math.abs(g.a)*Math.PI/180,n=Math.round(L/ds),d=L/n,dh=-g.a*Math.PI/180/n;for(let i=0;i<n;i++){P.push([x,z]);x+=Math.sin(h+dh/2)*d;z+=Math.cos(h+dh/2)*d;h+=dh}s+=L;C.push({n:g.n,s0,s1:s,r:g.r,a:g.a})}}
  return {P,C,x,z,h,s}}
function close(){ // 2つの直線の長さをかえて、ちょうど1周つなげる
  const f=SEGS.filter(s=>s.free);for(let it=0;it<4;it++){const b=build(SEGS,1),e=[b.x,b.z];const J=f.map(g=>{g.l+=1;const q=build(SEGS,1);g.l-=1;return[q.x-e[0],q.z-e[1]]});
    const D=J[0][0]*J[1][1]-J[1][0]*J[0][1];const a=(-e[0]*J[1][1]+J[1][0]*e[1])/D,c=(-J[0][0]*e[1]+e[0]*J[0][1])/D;f[0].l+=a;f[1].l+=c}return build(SEGS,1)}
export function blurRing(a,sig){const n=a.length,r=Math.ceil(sig*3),k=[];let s=0;for(let i=-r;i<=r;i++){const w=Math.exp(-i*i/(2*sig*sig));k.push(w);s+=w}const o=new Float64Array(n);for(let i=0;i<n;i++){let v=0;for(let j=-r;j<=r;j++)v+=a[(i+j+n*4)%n]*k[j+r];o[i]=v/s}return o}
export class Track{
  constructor(){
    const b=close(),raw=b.P,m=raw.length;this.err=[b.x,b.z,b.h];
    const cum=[0];for(let i=1;i<=m;i++){const a=raw[i-1],c=raw[i%m];cum.push(cum[i-1]+Math.hypot(c[0]-a[0],c[1]-a[1]))}
    const tot=cum[m],N=Math.round(tot/2);this.n=N;this.len=tot;this.ds=tot/N;
    let x=new Float64Array(N),z=new Float64Array(N),y=new Float64Array(N),j=0;
    for(let i=0;i<N;i++){const s=i*this.ds;while(cum[j+1]<s)j++;const t=(s-cum[j])/(cum[j+1]-cum[j]),a=raw[j],c=raw[(j+1)%m];x[i]=lerp(a[0],c[0],t);z[i]=lerp(a[1],c[1],t);const u=i/N*6.28318;y[i]=5+3.4*Math.sin(u-1.9)+1.5*Math.sin(2*u+.6)+.5*Math.sin(5*u)}
    x=blurRing(x,4);z=blurRing(z,4);this.x=x;this.y=y;this.z=z;this.corners=b.C;
    this.tx=new Float64Array(N);this.tz=new Float64Array(N);this.sl=new Float64Array(N);const k=new Float64Array(N);
    for(let i=0;i<N;i++){const a=(i+N-1)%N,c=(i+1)%N,dx=x[c]-x[a],dz=z[c]-z[a],h=Math.hypot(dx,dz);this.tx[i]=dx/h;this.tz[i]=dz/h;this.sl[i]=(y[c]-y[a])/h}
    for(let i=0;i<N;i++){const a=(i+N-1)%N,c=(i+1)%N;k[i]=(this.tz[a]*this.tx[c]-this.tx[a]*this.tz[c])/(2*this.ds)}
    this.k=blurRing(k,2);this.bank=blurRing(this.k.map(v=>clamp(v*1.6,-.045,.045)),9);this.hw=6.2;
    this.makeLine();this.layout()}
  layout(){ // 壁までの幅と、砂利の場所
    const N=this.n,A=[new Float64Array(N).fill(11.5),new Float64Array(N).fill(11.5)];this.gr=[new Uint8Array(N),new Uint8Array(N)];
    for(const c of this.corners){const o=c.a>0?0:1,i0=Math.round((c.s0-25)/this.ds),i1=Math.round((c.s1+60)/this.ds),big=c.r<30?17:22;for(let i=i0;i<=i1;i++){const q=(i+N)%N;A[o][q]=big;A[1-o][q]=Math.min(A[1-o][q],10.5)}
      for(let i=Math.round((c.s0+4)/this.ds);i<=Math.round((c.s1+34)/this.ds);i++)this.gr[o][(i+N)%N]=1}
    this.wd=A.map(a=>blurRing(a,6))}
  wallAt(i,d){return this.wd[d>0?0:1][i]}
  gravel(i,d){const s=d>0?0:1,a=Math.abs(d);return !!this.gr[s][i]&&a>this.hw+3.2&&a<this.wd[s][i]-1.6}
  makeLine(){
    const N=this.n,st=2,M=Math.floor(N/st),lim=this.hw-1.15,d=new Float64Array(M);
    const X=i=>this.x[i*st]+this.tz[i*st]*d[i],Z=i=>this.z[i*st]-this.tx[i*st]*d[i];
    for(const gap of[16,8,4,2,1])for(let it=0;it<420;it++)for(let i=0;i<M;i++){const a2=(i-2*gap+8*M)%M,a=(i-gap+8*M)%M,b=(i+gap)%M,b2=(i+2*gap)%M,nx=this.tz[i*st],nz=-this.tx[i*st];
      const gx=(4*(X(a)+X(b))-X(a2)-X(b2))/6-this.x[i*st],gz=(4*(Z(a)+Z(b))-Z(a2)-Z(b2))/6-this.z[i*st];d[i]=clamp(d[i]+.9*((gx*nx+gz*nz)-d[i]),-lim,lim)}
    const L=new Float64Array(N);for(let i=0;i<N;i++){const f=i/st,a=Math.floor(f)%M,b=(a+1)%M;L[i]=lerp(d[a],d[b],f-Math.floor(f))}this.line=blurRing(L,2.5);
    const lx=i=>this.x[(i+N)%N]+this.tz[(i+N)%N]*this.line[(i+N)%N],lz=i=>this.z[(i+N)%N]-this.tx[(i+N)%N]*this.line[(i+N)%N],kk=new Float64Array(N),g=3;
    for(let i=0;i<N;i++){const ax=lx(i)-lx(i-g),az=lz(i)-lz(i-g),bx=lx(i+g)-lx(i),bz=lz(i+g)-lz(i),la=Math.hypot(ax,az),lb=Math.hypot(bx,bz);kk[i]=(az*bx-ax*bz)/(la*lb)/((la+lb)/2)}
    this.lk=blurRing(kk,2)}
  profile(lat,brk,top){const N=this.n,v=new Float64Array(N);
    for(let i=0;i<N;i++){const k=Math.max(1e-4,Math.abs(this.lk[i]));v[i]=Math.min(top,Math.sqrt(lat/Math.max(k-.0012,1e-4)),Math.sqrt(lat*1.13/k))}
    for(let p=0;p<2;p++)for(let i=N-1;i>=0;i--){const n=v[(i+1)%N],u=clamp(n*n*Math.abs(this.lk[i])/(lat*1.08),0,1),b=brk*Math.sqrt(Math.max(.06,1-u*u));v[i]=Math.min(v[i],Math.sqrt(n*n+2*b*this.ds))}return v}
  locate(px,pz,h,o){const N=this.n;let bi=h,bd=1e18;const lo=h<0?0:-10,hi=h<0?N:10;
    for(let q=lo;q<hi;q++){const i=((h<0?0:h)+q+N)%N,dx=px-this.x[i],dz=pz-this.z[i],e=dx*dx+dz*dz;if(e<bd){bd=e;bi=i}}
    let f=(px-this.x[bi])*this.tx[bi]+(pz-this.z[bi])*this.tz[bi],i=bi;if(f<0){i=(bi+N-1)%N;f=(px-this.x[i])*this.tx[i]+(pz-this.z[i])*this.tz[i]}
    const t=clamp(f/this.ds,0,1),j=(i+1)%N;let tx=lerp(this.tx[i],this.tx[j],t),tz=lerp(this.tz[i],this.tz[j],t);const q=Math.hypot(tx,tz);tx/=q;tz/=q;
    const cx=lerp(this.x[i],this.x[j],t),cz=lerp(this.z[i],this.z[j],t);o.near=bi;o.s=(i+t)*this.ds;o.d=(px-cx)*tz-(pz-cz)*tx;o.tx=tx;o.tz=tz;o.bank=lerp(this.bank[i],this.bank[j],t);o.slope=lerp(this.sl[i],this.sl[j],t);o.y=lerp(this.y[i],this.y[j],t)-clamp(o.d,-9,9)*o.bank;return o}
  at(s,d=0,o={}){const N=this.n;s=((s%this.len)+this.len)%this.len;const f=s/this.ds,i=Math.floor(f)%N,j=(i+1)%N,t=f-Math.floor(f),tx=lerp(this.tx[i],this.tx[j],t),tz=lerp(this.tz[i],this.tz[j],t);
    o.tx=tx;o.tz=tz;o.x=lerp(this.x[i],this.x[j],t)+tz*d;o.z=lerp(this.z[i],this.z[j],t)-tx*d;o.bank=lerp(this.bank[i],this.bank[j],t);o.slope=lerp(this.sl[i],this.sl[j],t);o.y=lerp(this.y[i],this.y[j],t)-clamp(d,-9,9)*o.bank;o.yaw=Math.atan2(tx,tz);o.i=i;return o}
  lineAt(s){const f=(((s%this.len)+this.len)%this.len)/this.ds,i=Math.floor(f)%this.n;return lerp(this.line[i],this.line[(i+1)%this.n],f-Math.floor(f))}
}
