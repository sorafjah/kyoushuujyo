// GTカーの形。断面をつないで面を作り、窓・灯火・ホイールの穴は画素ごとに切り分ける（ふちがぼやけない）
import * as T from 'three';
import {clamp,lerp,smooth} from './track.js';
const sp=(K,x)=>{ // なめらかな補間（単調3次）
  const n=K.length;if(x<=K[0][0])return K[0][1];if(x>=K[n-1][0])return K[n-1][1];let i=0;while(K[i+1][0]<x)i++;const h=K[i+1][0]-K[i][0],t=(x-K[i][0])/h,m=j=>{if(j<=0||j>=n-1)return 0;const a=(K[j][1]-K[j-1][1])/(K[j][0]-K[j-1][0]),b=(K[j+1][1]-K[j][1])/(K[j+1][0]-K[j][0]);return a*b<=0?0:2*a*b/(a+b)};
  const t2=t*t,t3=t2*t;return(2*t3-3*t2+1)*K[i][1]+(t3-2*t2+t)*h*m(i)+(-2*t3+3*t2)*K[i+1][1]+(t3-t2)*h*m(i+1)};
const ZF=1.33,ZR=-1.22,WR=.335;
// 前後にそった形（z, 値）
const Wd=[[-2.26,.80],[-2.16,.90],[-1.75,.955],[-1.22,.975],[-.55,.925],[.2,.905],[.8,.925],[1.33,.955],[1.75,.935],[2.02,.86],[2.2,.70],[2.30,.50]];
const Ys=[[-2.26,.88],[-1.9,.925],[-1.22,.935],[-.5,.835],[.3,.80],[.85,.805],[1.33,.80],[1.7,.735],[2.0,.63],[2.2,.53],[2.30,.47]];
const Yc=[[-2.26,.94],[-1.9,.955],[-1.4,.93],[-.5,.87],[.5,.86],[.85,.845],[1.3,.765],[1.75,.67],[2.05,.585],[2.22,.52],[2.30,.47]];
const Yb=[[-2.26,.36],[-1.95,.20],[-1.5,.14],[1.7,.12],[2.1,.125],[2.24,.16],[2.30,.22]];
function curve(P,n){const o=[],m=P.length;const L=[0];for(let i=1;i<m;i++)L.push(L[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1])**.5);const tot=L[m-1];for(let k=0;k<=n;k++){const u=k/n*tot;let i=0;while(i<m-2&&L[i+1]<u)i++;const t=(u-L[i])/(L[i+1]-L[i]),g=(j,c)=>P[clamp(j,0,m-1)][c],r=[0,1].map(c=>{const p0=g(i-1,c),p1=g(i,c),p2=g(i+1,c),p3=g(i+2,c);const d=(a,b,x,y)=>(b-a)/((y-x)||1);const t0=i>0?L[i-1]:L[0]-(L[1]-L[0]),t1=L[i],t2=L[i+1],t3=i+2<m?L[i+2]:L[m-1]+(L[m-1]-L[m-2]);
    let m1=(t2-t1)*(d(p0,p1,t0,t1)*(t2-t1)+d(p1,p2,t1,t2)*(t1-t0))/(t2-t0),m2=(t2-t1)*(d(p1,p2,t1,t2)*(t3-t2)+d(p2,p3,t2,t3)*(t2-t1))/(t3-t1);const q=t*t,w=q*t;return(2*w-3*q+1)*p1+(w-2*q+t)*m1+(-2*w+3*q)*p2+(w-q)*m2});o.push(r)}return o}
function loft(zs,sec,attr){const P=[],A=[],I=[];let m=0;zs.forEach((z,i)=>{const s=sec(z);m=s.length;s.forEach((p,j)=>{P.push(p[0],p[1],p[2]??z);A.push(...(attr?attr(z,j,s):[0,0,0,0]))});if(i)for(let j=0;j<m-1;j++){const a=(i-1)*m+j,b=a+1,c=i*m+j,d=c+1;I.push(a,b,c,b,d,c)}});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('aM',new T.Float32BufferAttribute(A,4));g.setIndex(I);g.computeVertexNormals();return g}
function weldMid(g,m,rows){const n=g.attributes.normal;for(let i=0;i<rows;i++){for(const j of[0,m-1])n.setX(i*m+j,0)}n.normalizeNormals&&n.normalizeNormals()}
const zz=(a,b,n)=>[...Array(n+1)].map((_,i)=>a+(b-a)*i/n);
function bodyGeo(){
  const zs=[...zz(-2.26,-2.0,10),...zz(-1.97,1.95,96).slice(0),...zz(1.98,2.30,22)];const half=30;
  const sec=z=>{const W=sp(Wd,z),ys=sp(Ys,z),yc=sp(Yc,z),yb=sp(Yb,z),h=ys-yb,arch=Math.exp(-(((z-ZF)/.40)**2))+Math.exp(-(((z-ZR)/.42)**2)),tuck=.045*(1-arch);
    const c=curve([[0,yb],[W*.80,yb],[W*.94-tuck*.4,yb+h*.05],[W*.985-tuck*.3,yb+h*.22],[W-tuck,yb+h*.50],[W-tuck*.1,yb+h*.76],[W*.965,yb+h*.92],[W*.88,ys+.012*arch],[W*.66,lerp(ys,yc,.55)-.012*arch],[W*.36,lerp(ys,yc,.88)],[0,yc]],half);
    const o=[];for(let j=half;j>=0;j--)o.push([-c[j][0],c[j][1]]);for(let j=1;j<=half;j++)o.push([c[j][0],c[j][1]]);return o};
  const g=loft(zs,sec);
  // 前後のふた
  const cap=(z,s)=>{const q=sec(z),P=[],I=[],n=q.length;let cy=(q[0][1]+q[half][1])/2;P.push(0,cy,z+s*.05);const K=4;for(let k=1;k<=K;k++){const f=k/K;for(const p of q)P.push(p[0]*f,cy+(p[1]-cy)*f,z+s*.05*(1-f*f))}for(let j=0;j<n-1;j++){I.push(...(s<0?[0,1+j,2+j]:[0,2+j,1+j]));for(let k=0;k<K-1;k++){const a=1+k*n+j,b=a+1,c=a+n,d=c+1;I.push(...(s<0?[a,c,b,b,c,d]:[a,b,c,b,d,c]))}}const G=new T.BufferGeometry();G.setAttribute('position',new T.Float32BufferAttribute(P,3));G.setAttribute('aM',new T.Float32BufferAttribute(new Float32Array(P.length/3*4),4));G.setIndex(I);G.computeVertexNormals();return G};
  return[g,cap(-2.26,-1),cap(2.30,1)]}
// キャビン
const Gy=[[-1.95,.935],[-1.6,1.015],[-1.1,1.135],[-.55,1.215],[-.1,1.235],[.12,1.205],[.45,1.075],[.95,.835]];
const Gw=[[-1.95,.30],[-1.6,.42],[-1.1,.50],[-.55,.545],[-.1,.565],[.12,.58],[.45,.63],[.95,.70]];
const Gb=[[-1.95,.50],[-1.5,.70],[-.9,.795],[-.2,.80],[.4,.79],[.95,.72]];
function cabinGeo(){const n1=9,n2=5,n3=8;const base=z=>Math.min(sp(Ys,z),sp(Yc,z))-.03;
  const sec=z=>{const y=sp(Gy,z),wt=sp(Gw,z),wb=sp(Gb,z),b=base(z),ye=Math.max(b+.005,y-.045),o=[];const R=[];for(let i=0;i<=n1;i++){const t=i/n1;R.push([lerp(wb,wt,t)+Math.sin(t*3.14)*.022,lerp(b,ye-.03,t)])}const e0=R[R.length-1],e2=[wt*.86,y-.022];for(let i=1;i<=n2;i++){const t=i/n2,m=[wt*.985,ye+.008];R.push([(1-t)**2*e0[0]+2*t*(1-t)*m[0]+t*t*e2[0],(1-t)**2*e0[1]+2*t*(1-t)*m[1]+t*t*e2[1]])}for(let i=1;i<=n3;i++){const t=i/n3;R.push([lerp(e2[0],0,t),y-.022*(1-t)**2])}
    const m=[];for(const p of R)m.push([p[0],p[1]]);const L=[];for(let i=0;i<m.length;i++)L.push([-m[i][0],m[i][1]]);for(let i=m.length-2;i>=0;i--)L.push(m[i]);return L};
  const N=n1+n2+n3+1,attr=(z,j,s)=>{const k=j<N?j:2*N-2-j;let d=0,c=0,cor=n1+2;for(let i=1;i<=k;i++)d+=Math.hypot(s[i][0]-s[i-1][0],s[i][1]-s[i-1][1]);for(let i=1;i<=cor;i++)c+=Math.hypot(s[i][0]-s[i-1][0],s[i][1]-s[i-1][1]);return[d,d-c,c,0]};
  return loft(zz(-1.95,.95,84),sec,attr)}
const HEAD=`varying vec3 vP;varying vec4 vM;varying vec3 vNo;uniform float uBr;float aas(float d){return clamp(.5-d/max(fwidth(d),1e-5),0.,1.);}float bx(vec2 p,vec2 c,vec2 h,float r){vec2 q=abs(p-c)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}\n`;
function skin(mat,code){mat.userData.u={uBr:{value:0}};mat.onBeforeCompile=s=>{s.uniforms.uBr=mat.userData.u.uBr;s.vertexShader='attribute vec4 aM;varying vec3 vP;varying vec4 vM;varying vec3 vNo;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;vM=aM;vNo=normal;');
    s.fragmentShader=HEAD+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat dk=0.,gl=0.,rg=-1.;vec3 em=vec3(0.);float ax=abs(vP.x);'+code+'\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012),max(dk,gl));').replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.62,dk);roughnessFactor=mix(roughnessFactor,.04,gl);').replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor*=1.-max(dk,gl);').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=em;').replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.clearcoat*=1.-dk;')};mat.customProgramCacheKey=()=>code;return mat}
let shared=null;
export function buildCar(color='#e8590c'){
  const G=new T.Group();
  if(!shared){const b=bodyGeo();shared={b,c:cabinGeo()}}
  const paint=()=>new T.MeshPhysicalMaterial({color,metalness:.32,roughness:.38,clearcoat:1,clearcoatRoughness:.03,envMapIntensity:1.05,side:T.DoubleSide});
  const bm=skin(paint(),`
    float wf=length(vP.zy-vec2(${ZF},.345)),wr=length(vP.zy-vec2(${ZR},.345));
    if(ax>.60&&(wf<.392||wr<.398))discard;
    dk=max(dk,aas(min(wf-.408,wr-.414))*step(.6,ax)); // アーチのふち
    dk=max(dk,aas(vP.y-.235-.02*smoothstep(.0,2.,vP.z))); // 下まわり
    if(vP.z>1.6){ // 前
      float g=bx(vec2(ax,vP.y),vec2(0.,.315),vec2(.52-.4*max(0.,.36-vP.y),.085),.05);g=max(g,1.86-vP.z);dk=max(dk,aas(g));
      float d2=bx(vec2(ax,vP.y),vec2(.735,.33),vec2(.075,.10),.04);d2=max(d2,1.80-vP.z);dk=max(dk,aas(d2));
      vec2 q=vec2(ax,vP.z);float h=max(dot(q-vec2(.50,2.09),normalize(vec2(.42,1.))),max(dot(q-vec2(.50,1.93),normalize(vec2(-.10,-1.))),max(.50-ax,.40-vP.y+.08)));float hh=aas(h)*step(.44,vP.y);gl=max(gl,hh);
      float st=abs(dot(q-vec2(.50,2.06),normalize(vec2(.42,1.))))-.011;em+=vec3(1.0,.97,.9)*2.2*aas(max(max(st,h),ax-.79))*step(.44,vP.y);
      float li=length(vec2(ax-.63,vP.z-1.965))-.034;em+=vec3(.9,.95,1.)*1.1*aas(max(li,h));
      float vn=max(abs(ax-.30)-.12,abs(vP.z-1.50-(ax-.3)*.35)-.035);if(vNo.y>.5&&vP.z<1.72)dk=max(dk,aas(vn));}
    if(vP.z<-1.95){ // 後ろ
      vec2 q=vec2(ax,vP.y);float t=bx(q,vec2(0.,.775),vec2(.84,.048),.03);gl=max(gl,aas(t));float b=bx(q,vec2(0.,.775),vec2(.815,.012),.01);b=max(b,.10-ax);float b2=bx(q,vec2(.70,.775),vec2(.115,.036),.012);
      em+=vec3(1.,.02,.015)*(.55+uBr*3.2)*aas(b);em+=vec3(1.,.03,.02)*(.12+uBr*4.)*aas(b2);
      dk=max(dk,aas(bx(q,vec2(0.,.30),vec2(.70,.175),.05)));float pl=bx(q,vec2(0.,.585),vec2(.245,.075),.02);dk=max(dk,aas(pl)*.9);}
    // すきま（ドアなど）
    float ln=1e3;if(ax>.6&&vP.z<.75&&vP.z>-.75){vec2 q=vP.zy;ln=min(ln,abs(q.x-.62+.10*(q.y-.5)));ln=min(ln,abs(q.x+.52-.25*(q.y-.5)));if(q.x<.62&&q.x>-.52)ln=min(ln,abs(q.y-.30));if(q.y<.30)ln=1e3;}
    if(vNo.y>.35&&vP.z>.9&&vP.z<1.88)ln=min(ln,abs(ax-(.60-.05*(vP.z-1.))));
    if(ax>.5&&vP.z>1.3)ln=min(ln,abs(vP.z-1.80-.12*(vP.y-.5))+step(.7,ax)*0.);
    diffuseColor.rgb*=1.-.80*aas(ln-.0035);
  `);
  const b=new T.Group();G.add(b);for(const g of shared.b){const m=new T.Mesh(g,bm);m.castShadow=true;b.add(m)}
  const cm=skin(paint(),`
    float side=vM.y+.052,base=.060-vM.x; // 横の窓
    float s1=max(max(side,base),max(vP.z-.62+(vP.y-.86)*1.02,-(vP.z+1.22)-(vP.y-.95)*.9));
    float pil=abs(vP.z+.40)-.022;s1=max(s1,-pil);
    float top=.055-vM.y;float w1=max(top,max(.06-vP.z,vP.z-.845)),w2=max(top+.02,max(vP.z+.80,-1.78-vP.z));
    float w=min(s1,min(w1,w2));gl=aas(w);dk=max(dk,(1.-gl)*aas(w-.024));
    float rf=max(vP.z-.10,-.82-vP.z);dk=max(dk,(1.-gl)*aas(max(rf,.02-vM.y))*.0);
  `);
  const cab=new T.Mesh(shared.c,cm);cab.castShadow=true;b.add(cab);
  const blk=new T.MeshStandardMaterial({color:'#0c0d0f',roughness:.42,metalness:.2}),mat=new T.MeshStandardMaterial({color:'#08090a',roughness:.9}),chr=new T.MeshStandardMaterial({color:'#9aa0a6',roughness:.22,metalness:1});
  const add=(g,m,p=[0,0,0],r=[0,0,0],s=[1,1,1],par=b)=>{const q=new T.Mesh(g,m);q.position.set(...p);q.rotation.set(...r);q.scale.set(...s);q.castShadow=true;par.add(q);return q};
  // 床・タイヤハウス
  add(new T.BoxGeometry(1.5,.05,3.9),mat,[0,.15,0]);for(const z of[ZF,ZR])for(const s of[1,-1]){add(new T.CylinderGeometry(.42,.42,.36,28,1,true,s>0?-.45:2.69-3.1416+.45-.45,4.04).rotateY(0),new T.MeshStandardMaterial({color:'#050506',roughness:1,side:T.BackSide}),[s*.77,.345,z],[0,0,1.5708]);add(new T.CircleGeometry(.42,28),mat,[s*.60,.345,z],[0,s*1.5708,0])}
  // ウイング
  const wg=curve([[-.15,0],[-.13,.022],[-.04,.034],[.08,.022],[.15,0],[.06,-.004],[-.06,-.002],[-.15,0]],26),wsh=new T.Shape(wg.map(p=>new T.Vector2(p[0],p[1])));const we=new T.ExtrudeGeometry(wsh,{depth:1.62,bevelEnabled:false,curveSegments:1});we.translate(0,0,-.81);we.rotateY(1.5708);const wing=add(we,blk,[0,1.225,-2.06],[0,0,0]);wing.rotation.x=-.10;for(const s of[1,-1]){add(new T.BoxGeometry(.018,.17,.36),blk,[s*.815,1.215,-2.06]);add(new T.BoxGeometry(.022,.32,.13),blk,[s*.42,1.08,-2.02],[.22,0,0])}
  // うしろ下（ディフューザー・マフラー・ナンバー）
  for(const x of[-.5,-.3,-.1,.1,.3,.5])add(new T.BoxGeometry(.014,.10,.34),blk,[x,.215,-2.10],[-.22,0,0]);
  for(const s of[1,-1]){add(new T.CylinderGeometry(.052,.052,.16,24,1,true),new T.MeshStandardMaterial({color:'#b9bec4',roughness:.18,metalness:1,side:T.DoubleSide}),[s*.42,.375,-2.27],[1.5708,0,0]);add(new T.CircleGeometry(.050,20),mat,[s*.42,.375,-2.25],[0,3.1416,0])}
  {const c=document.createElement('canvas');c.width=352;c.height=112;const g=c.getContext('2d');g.fillStyle='#f3f4f1';g.fillRect(0,0,352,112);g.fillStyle='#14532d';g.textAlign='center';g.textBaseline='middle';g.font='700 66px "Barlow Condensed","Arial Narrow",sans-serif';g.fillText('練習中',176,60);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;add(new T.PlaneGeometry(.42,.133),new T.MeshStandardMaterial({map:t,roughness:.5}),[0,.585,-2.318],[0,3.1416,0]).castShadow=false}
  // ミラー
  for(const s of[1,-1]){add(new T.SphereGeometry(1,20,14),bm.clone&&new T.MeshPhysicalMaterial({color,metalness:.32,roughness:.38,clearcoat:1,clearcoatRoughness:.03}),[s*.955,.945,.50],[0,s*-.15,0],[.105,.062,.07]);add(new T.BoxGeometry(.12,.022,.045),blk,[s*.85,.905,.52],[0,0,s*.35])}
  // 前のはね・横のはね
  add(new T.BoxGeometry(1.52,.018,.32),blk,[0,.118,2.08]);for(const s of[1,-1])add(new T.BoxGeometry(.10,.02,1.75),blk,[s*.905,.135,.05]);
  // 車輪
  const pr=[[.215,-.125],[.262,-.142],[.305,-.146],[.327,-.132],[.335,-.105],[.336,0],[.335,.105],[.327,.132],[.305,.146],[.262,.142],[.215,.125]].map(p=>new T.Vector2(p[0],p[1])),ty=new T.LatheGeometry(pr,48),tm=new T.MeshStandardMaterial({color:'#17181a',roughness:.88}),rm=new T.MeshStandardMaterial({color:'#6d7278',roughness:.28,metalness:.95});
  const rl=new T.LatheGeometry([[.232,-.13],[.238,-.10],[.205,-.07],[.198,.06],[.226,.095],[.236,.125],[.226,.13]].map(p=>new T.Vector2(p[0],p[1])),40);
  const W=[];for(const [x,z,f] of[[.80,ZF,1],[-.80,ZF,1],[.80,ZR,0],[-.80,ZR,0]]){const st=new T.Group();st.position.set(x,WR,z);G.add(st);const sp_=new T.Group();st.add(sp_);const sd=Math.sign(x);const H=new T.Group();H.rotation.z=-sd*1.5708;sp_.add(H);const A=(g,m,p,r)=>{const q=new T.Mesh(g,m);p&&q.position.set(...p);r&&q.rotation.set(...r);H.add(q);return q};A(ty,tm).castShadow=true;const rr=A(rl,rm);rr.material=rm;
    for(let i=0;i<5;i++)for(const o of[-.13,.13]){const a=i/5*6.2832+o;const s=A(new T.BoxGeometry(.182,.026,.026),rm,[Math.cos(a)*.125,.088-.004,-Math.sin(a)*.125],[0,a+(o>0?-.16:.16),-.06])}A(new T.CylinderGeometry(.048,.056,.04,20),rm,[0,.092,0]);A(new T.CylinderGeometry(.02,.02,.05,12),chr,[0,.10,0]);
    A(new T.CylinderGeometry(.178,.178,.022,40),chr,[0,.02,0]);const cal=new T.Mesh(new T.BoxGeometry(.06,.20,.075),new T.MeshStandardMaterial({color:'#c8a200',roughness:.4}));cal.position.set(sd*.045,.02,(f?-1:1)*.145);st.add(cal);W.push({st,sp:sp_,f})}
  // 足もとの影
  {const c=document.createElement('canvas');c.width=128;c.height=256;const g=c.getContext('2d');g.filter='blur(13px)';g.fillStyle='#000';g.fillRect(25,30,78,196);const t=new T.CanvasTexture(c);const m=new T.Mesh(new T.PlaneGeometry(2.75,5.5).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:t,transparent:true,opacity:.78,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6}));m.position.y=.02;m.renderOrder=1;G.add(m);G.userData.sh=m}
  Object.assign(G.userData,{body:b,cab,W,bm,cm,hide:[cab,wing]});return G}
export function poseCar(G,c,dt){const U=G.userData,q=c.q,sx=Math.sin(c.yaw),cz=Math.cos(c.yaw);const pt=-Math.atan(q.slope*(sx*q.tx+cz*q.tz)-(Math.abs(q.d)<9?q.bank:0)*(sx*q.tz-cz*q.tx)),rl=-Math.atan(q.slope*(cz*q.tx-sx*q.tz)-(Math.abs(q.d)<9?q.bank:0)*(cz*q.tz+sx*q.tx));
  let sh=0;if(c.surf>1)sh=.016*Math.min(1,c.speed/14);G.position.set(c.x,c.y+(sh?(Math.random()-.4)*sh:0),c.z);G.rotation.set(pt,c.yaw,-rl,'YXZ');U.body.rotation.set(-c.pitch,0,c.rollA);U.body.position.y=(sh?(Math.random()-.5)*sh*1.6:0);
  for(const w of U.W){if(w.f)w.st.rotation.y=c.delta;w.sp.rotation.x=c.wheel}U.bm.userData.u.uBr.value+=((c.br>.05?1:0)-U.bm.userData.u.uBr.value)*Math.min(1,dt*18)}
