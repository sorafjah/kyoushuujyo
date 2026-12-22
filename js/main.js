import {DriftDriver,slip} from './drift.js';
// レースゲーム教習所 全体の流れ・操作・カメラ・画面
import * as T from 'three';
import {Track,clamp,lerp,wrap,smooth} from './track.js';
import {Car,Driver} from './car.js';
import {LESSONS,Recorder,analyze,makeRef,simulate,profile,span,at,fmt,RECO,measure} from './lessons.js';
import {World,loadTex} from './world.js';
import {buildCar,poseCar} from './car3d.js';
import {audio} from './audio.js';
import {TopView,speedChart,angleChart} from './chart.js';
import {onCoach,describe,ask,lost} from './coach.js';
const $=s=>document.querySelector(s),ui=$('#ui'),hud=$('#hud'),TOUCH=matchMedia('(pointer:coarse)').matches||'ontouchstart' in window;
const KEY='racekyoshu1',S=Object.assign({les:{},help:1,cam:0,vol:.9,q:0,ped:0,cue:1,st:0,hard:0,reco:null},(()=>{try{return JSON.parse(localStorage.getItem(KEY))||{}}catch(e){return{}}})());
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};audio.vol=S.vol;
const L_=id=>LESSONS.find(l=>l.id===id),rec=id=>S.les[id]=S.les[id]||{n:0};
// ---- 描画 ----
const R=new T.WebGLRenderer({canvas:$('#view'),antialias:true,powerPreference:'high-performance'});R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.02;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;
const cam=new T.PerspectiveCamera(62,1,.12,5200);let W=1,H=1,scale=1,pr=1;
function resize(){W=innerWidth;H=innerHeight;pr=Math.min(devicePixelRatio||1,S.q===2?1:2)*scale;R.setPixelRatio(pr);R.setSize(W,H,false);cam.aspect=W/H;cam.updateProjectionMatrix()}addEventListener('resize',resize);
let ftA=16,ftT=0;function autoQ(ms){if(ms>200||S.q===1)return;ftA=lerp(ftA,ms,.04);ftT+=ms;if(ftT<2200)return;if(ftA>22&&scale>.55){scale=Math.max(.55,scale*.86);ftT=0;resize()}else if(ftA<17.4&&scale<1&&ftT>9000){scale=Math.min(1,scale*1.08);ftT=0;resize()}}
// ---- 状態 ----
const trk=new Track(),vp=profile(trk),refs={},bads={};const refOf=L=>refs[L.id]=refs[L.id]||makeRef(trk,L,vp),badOf=L=>L.bad?bads[L.id]=bads[L.id]||simulate(trk,L,L.bad,vp):null;
let world,car,model,mode='boot',run=null,time=0,last=0,paused=false,help=null,snd=null;
const K=window.__K={S,get mode(){return mode},get run(){return run},get car(){return car},get world(){return world},cam,R,trk,LESSONS,noRender:false,inp:null};
// ---- 操作 ----
const inp=K.inp={key:{},pad:0,b:0,a:0,ai:null};
addEventListener('keydown',e=>{if(e.repeat)return;inp.key[e.code]=1;audio.init();if(mode==='run'){if(e.code==='KeyR')start(run.L,run);if(e.code==='Escape'||e.code==='KeyP')paused?resume():pause();if(/Arrow|Space/.test(e.code))e.preventDefault()}});
addEventListener('keyup',e=>{inp.key[e.code]=0});addEventListener('blur',()=>{inp.key={}});
{const pad=$('#pad'),knob=$('#knob'),view=$('#view');let id=null,ox=0;const rad=()=>clamp(Math.min(W,H)*.16,48,84);
  addEventListener('pointerdown',e=>{if(mode!=='run'||paused||id!==null||e.target.closest('button,#ui>*')||e.clientX>W*.5)return;id=e.pointerId;ox=e.clientX;pad.classList.add('on')});
  addEventListener('pointermove',e=>{if(e.pointerId!==id)return;const r=rad()*stc().rad;let d=e.clientX-ox;if(Math.abs(d)>r*1.12){ox=e.clientX-Math.sign(d)*r*1.12;d=Math.sign(d)*r*1.12}const v=clamp(d/r,-1,1);inp.pad=Math.sign(v)*Math.abs(v)**1.2;knob.style.transform=`translateX(${v*pad.clientWidth*.30}px)`});
  const up=e=>{if(e.pointerId===id){id=null;inp.pad=0;knob.style.transform='';pad.classList.remove('on')}};addEventListener('pointerup',up);addEventListener('pointercancel',up);
  // ペダル: 指の高さで踏む量がかわる。親指をすべらせて踏みかえられる
  const B=[[$('#pdB'),'b'],[$('#pdA'),'a']],P=new Map();const show=()=>{for(const [el,k] of B){let v=0;for(const q of P.values())if(q.k===k)v=Math.max(v,q.v);inp[k]=v;el.classList.toggle('on',v>0);el.firstElementChild.style.height=v*100+'%'}};
  const hit=e=>{let best=null,bd=1e9;for(const [el,k] of B){const r=el.getBoundingClientRect(),d=Math.abs(e.clientX-r.x-r.width/2);if(d<bd){bd=d;const u=(r.bottom-e.clientY)/r.height;best={k,v:S.ped?1:clamp(.28+(u-.10)/.50*.72,.28,1)}}}return best};
  $('#ped').addEventListener('pointerdown',e=>{e.preventDefault();P.set(e.pointerId,hit(e));show()});addEventListener('pointermove',e=>{if(P.has(e.pointerId)){P.set(e.pointerId,hit(e));show()}});for(const n of['pointerup','pointercancel'])addEventListener(n,e=>{if(P.delete(e.pointerId))show()});
  {const d=$('#pdD'),D=new Set(),sh=()=>{inp.d=D.size>0;d.classList.toggle('on',inp.d)};d.addEventListener('pointerdown',e=>{e.preventDefault();D.add(e.pointerId);sh()});for(const n of['pointerup','pointercancel'])addEventListener(n,e=>{if(D.delete(e.pointerId))sh()});inp.relD=()=>{D.clear();sh()}}
  inp.release=()=>{inp.relD();P.clear();show();inp.key={};id=null;inp.pad=0;knob.style.transform='';pad.classList.remove('on')};
  for(const n of['touchstart','touchmove'])document.addEventListener(n,e=>{if(mode==='run'&&!paused&&e.cancelable&&!e.target.closest('button,#ui>*'))e.preventDefault()},{passive:false});
  addEventListener('contextmenu',e=>e.preventDefault());document.addEventListener('gesturestart',e=>e.preventDefault());document.addEventListener('dblclick',e=>e.preventDefault())}
addEventListener('pointerup',()=>audio.init(),true);addEventListener('touchend',()=>audio.init(),true);
// ハンドルの効き（ゆるやか/ふつう/クイック）: 曲線, いっぱいの切れ角, 切る速さ, なぞる長さ
const STEER=[{p:1.55,max:.76,rate:.6,rad:1.3},{p:1.25,max:.88,rate:.8,rad:1.12},{p:1,max:1,rate:1,rad:1}],stc=()=>STEER[S.st]||STEER[0];
let gpT=0;function read(){const k=inp.key;let s=inp.pad,a=inp.a,b=inp.b;if(k.ArrowLeft||k.KeyA)s=-.92;if(k.ArrowRight||k.KeyD)s=(k.ArrowLeft||k.KeyA)?0:.92;if(k.ArrowUp||k.KeyW)a=1;if(k.ArrowDown||k.KeyS||k.Space)b=1;
  const g=navigator.getGamepads?[...navigator.getGamepads()].find(p=>p&&p.connected&&p.mapping==='standard'):null;if(g){const x=g.axes[0]||0;if(Math.abs(x)>.10)s=Math.sign(x)*((Math.abs(x)-.10)/.90)**1.25;if(g.buttons[14]?.pressed)s=-.92;if(g.buttons[15]?.pressed)s=.92;a=Math.max(a,g.buttons[7]?.value||0,g.buttons[0]?.pressed?1:0);b=Math.max(b,g.buttons[6]?.value||0,g.buttons[1]?.pressed||g.buttons[2]?.pressed?1:0);if(time-gpT>.5&&mode==='run'){if(g.buttons[9]?.pressed){gpT=time;paused?resume():pause()}else if(g.buttons[3]?.pressed){gpT=time;start(run.L,run)}}}
  if(b>.1)a=0;const q=stc();return{st:-Math.sign(s)*Math.abs(s)**q.p*q.max,th:a,br:b,rate:q.rate,drift:!!(inp.d||k.ShiftLeft||k.ShiftRight||g?.buttons[5]?.pressed)}}
// ---- 音 ----
function soundOn(){soundOff();if(!audio.ctx)return;const e=audio.engine();if(!e)return;snd={e};for(const k of['squeal','gravel','curb','wind','scrape'])snd[k]=audio.loop(k)}
function soundOff(){if(!snd)return;for(const k in snd)snd[k]?.stop();snd=null}
function sound(){if(!snd){if(audio.ctx&&mode==='run'&&run.st==='run')soundOn();return}const c=car,v=c.speed,sl=Math.max(c.slipF,c.slipR,c.lock*.8),off=c.surf>1,q=run.st==='run'?1:.25;snd.e.set(c.rpm,clamp(c.th*(c.shiftT>0?.1:1),0,1),(.22+.2*c.rpm)*q);snd.squeal?.set(off?0:clamp(sl*1.1,0,1)*clamp(v/12,0,1)*.5*q,.84+v*.004);snd.gravel?.set(off?clamp(v/25,0,1)*.8*q:0,.65+v*.012);snd.curb?.set(c.surf===1?clamp(v/25,0,1)*.7*q:0,.55+v*.014);snd.wind?.set(clamp((v-14)/50,0,1)**1.5*.6*q,.8+v*.007);snd.scrape?.set(c.hit>.5?.5:0)}
// ---- カメラ ----
const cs={init:1,yaw:0,y:0,fov:62,sh:0};
function chase(c,dt){let ty=c.speed>3?Math.atan2(c.vx,c.vz):c.yaw;ty=c.yaw+clamp(wrap(ty-c.yaw),-.5,.5)*.6;const la=trk.at(c.q.s+12+c.speed*.5,0,cs.o=cs.o||{});ty+=clamp(wrap(la.yaw-ty),-.55,.55)*.24;if(cs.init){cs.yaw=ty;cs.y=c.y;cs.init=0}
  cs.yaw+=wrap(ty-cs.yaw)*(1-Math.exp(-dt*6.5));cs.y=lerp(cs.y,c.y,1-Math.exp(-dt*14));cs.sh=Math.max(0,cs.sh-dt*2.5);const hood=S.cam===2,D=hood?-.42:S.cam===1?4.9:6.3,h=hood?1.22:S.cam===1?1.55:2.05,n=cs.sh**2*.25+(c.surf>1?.035*Math.min(1,c.speed/15):0)+(c.surf===1?.012:0)+(hood?.002*Math.min(1,c.speed/50):0),r=()=>(Math.random()-.5)*2*n;
  const yw=hood?c.yaw+clamp(wrap(la.yaw-c.yaw),-.4,.4)*.16:cs.yaw,sx=Math.sin(yw),cz=Math.cos(yw),DD=D-(hood?0:clamp(c.ax*.035,-.45,.45));cam.position.set(c.x-sx*DD+r(),(hood?c.y:cs.y)+h+r(),c.z-cz*DD+r());if(!hood){const o=trk.locate(cam.position.x,cam.position.z,c.q.near,cs.l=cs.l||{}),m=trk.wallAt(o.near,o.d)-.35,e=Math.abs(o.d)-m;if(e>0){const g=Math.sign(o.d)*e;cam.position.x-=o.tz*g;cam.position.z+=o.tx*g}}cam.up.set(0,1,0);const f=hood?20:7;cam.lookAt(c.x+sx*f,(hood?c.y+.95:cs.y+(W<H?1.02:.62))+c.q.slope*f*.7,c.z+cz*f);
  const fo=(hood?66:58)+clamp(c.speed/60,0,1.1)*11;cs.fov=lerp(cs.fov,fo,1-Math.exp(-dt*5));fov(W<H?cs.fov+15:cs.fov)}
function fov(f){if(Math.abs(cam.fov-f)>.05){cam.fov=f;cam.updateProjectionMatrix()}}
// ---- 走行 ----
const cueEl=$('#cue');let cueT=0,msgT=0;function cue(t,c,s=.85){cueEl.textContent=t;cueEl.className='on '+c;cueT=s;if(msgT<9)msgT=0}function msg(t,s=2){$('#msg').textContent=t;$('#msg').classList.add('on');msgT=s}
function start(L,o={}){soundOff();ui.innerHTML='';paused=false;hud.hidden=false;const sp=span(trk,L),ref=refOf(L);mode='run';car.dm=L.drift?1:0;const mild=!S.hard,kart=mild&&!!L.drift&&!o.demo;car.rail=o.demo?0:mild?4:L.drift?((o.guide??1)?3:.8):0;run={mild,kart,press:null,rel:null,L,sp,ref,guide:o.guide??1,demo:!!o.demo,st:o.demo?'run':'ready',rc:new Recorder(),end:0,cues:[],rt:0,armed:0};
  car.reset(sp.a,trk.lineAt(sp.a),L.v0);car.rpm=.6;cs.init=1;world.clearFx();const useHelp=mild||S.help&&['lift','brake','slow'].includes(L.id);help=run.demo||useHelp?newAI(L):null;if(kart)help=new DriftDriver(trk,L,'kart');$('#pdD').hidden=!kart;$('#pdD').classList.remove('on');angEl.hidden=!L.drift;
  if(run.demo){run.rp=ref;run.rt=0}
  if(!L.drift&&(run.guide||run.demo))L.c.forEach((n,i)=>{const r=ref.m[i],b=r.sBr!==null?r.sBr:r.sLift;if(b!==null&&!run.cues.some(q=>Math.abs(q.s-b)<25&&!q.go))run.cues.push({s:b,t:r.sBr!==null?'ブレーキ':'はなす',k:0});if(r.sGo!==null&&!(L.id==='s'&&i===0)){if(r.sFull-r.sGo>9)run.cues.push({s:r.sGo,t:TOUCH&&!S.ped?'下から上へ じわっと':'じわっと踏む',go:1,k:0});run.cues.push({s:r.sFull,t:'全開',go:1,k:0})}});run.cues.sort((a,b)=>a.s-b.s);
  if(L.gates){const r=ref.m[0],c=trk.corners.find(q=>q.n===L.c[0]);world.gates([[c.s0-14,'外'],[r.sApex,'内'],[c.s1+18,'外']])}else world.gates(null);
  $('#hname').textContent=(run.demo?'お手本：':'')+L.name+(run.demo||L.free?'':run.guide?'（ガイドあり）':'（ガイドなし）');hud.classList.toggle('demo',run.demo);$('#pad').hidden=$('#ped').hidden=!TOUCH||kart;$('#ped').classList.toggle('lv',!S.ped);$('#bRe').textContent=run.demo?'自分で走る':'やりなおす';$('#delta').textContent='';cueEl.className='';$('#msg').classList.remove('on');inp.release();
  if(kart)msg(TOUCH?'ドリフトのボタンを押すと、走り出します':'Shiftキーで走り出します',99);else if(!run.demo)msg(TOUCH?'アクセルを押すと、走り出します':'↑キーかアクセルで、走り出します',99);else msg('下のペダルの動きを見てください',2.6);last=performance.now();audio.resume()}
function stepRun(dt){const r=run,c=car;
  if(r.st==='ready'){r.armed+=dt;const I=inp.ai?{th:1}:read();if(r.armed>.25&&(I.th>.05||r.kart&&I.drift)){r.st='run';msgT=.01;soundOn()}return}
  const I0=inp.ai?inp.ai(c,r):read();const slow=r.st==='end'?clamp(1-r.end*1.1,.12,1):1,n=Math.max(1,Math.ceil(dt*120-.01)),h=dt/n*slow*(r.mild?.62:1);
  for(let i=0;i<n;i++){let I=I0;if(r.demo||r.st==='end'&&!inp.ai){help=help||newAI(r.L);if(r.demo&&r.L.lift){const q=at(r.ref,c.prog);I={...help.think(c)};I.th=q.th;I.br=0}else I=help.think(c)}else if(r.kart){help.held=!!I0.drift;if(I0.drift){r.press??=c.prog;r.rel=c.prog}const a=help.think(c);I={st:clamp(a.st+I0.st*.25,-.76,.76),th:a.th,br:a.br}}else if(help&&r.mild){const a=help.think(c),p=I0.st;I={...I0,rate:1,st:clamp(a.st*(1-.6*Math.abs(p))+p*.7,-1,1)}}else if(help){const a=help.think(c),p=I0.st,sm=Math.sign(a.st)===Math.sign(p)||Math.abs(p)<.12;I={...I0,st:clamp(p+a.st*(sm?.62*(1-.55*Math.abs(p)):.12),-1,1)}}
    c.step(h,I);if(r.st==='run')r.rc.step(c,h)}
  if(r.L.drift&&r.st==='run'){if(r.guide&&!r.demo)driftCue(r,c,dt);r.spun=Math.abs(slip(c))>95&&c.speed>4||Math.abs(wrap(c.yaw-Math.atan2(c.q.tx,c.q.tz)))>2.3?(r.spun||0)+dt:0;if(r.spun>.7&&!r.demo){r.rc.done=false;finish()}}
  for(const e of c.ev){if(e==='wall'){if(r.st==='run')r.rc.wall++;audio.play('wall',{vol:.8});cs.sh=1}else if(e==='up')audio.play('shift',{vol:.3})}c.ev.length=0;
  if(r.st==='run'){
    // ガイド: 1.2秒前・0.6秒前・ちょうど、の3回で合図
    for(const q of r.cues){const t=(q.s-c.prog)/Math.max(6,c.speed);if(q.go){if(q.k===0&&t<.12){q.k=1;if(c.surf>1)continue;cue(q.t,'g',.8);S.cue&&audio.play('cueG',{vol:.5})}}else{if(q.k<1&&t<1.2){q.k=1;S.cue&&audio.play('cue',{vol:.38})}if(q.k<2&&t<.6){q.k=2;S.cue&&audio.play('cue',{vol:.38})}if(q.k<3&&t<.10){q.k=3;cue(q.t,'r',.85);S.cue&&audio.play('cueB',{vol:.5})}}}
    // 動けなくなったら、コースにもどす
    r.stuck=c.surf>1&&c.speed<3||Math.abs(wrap(c.yaw-Math.atan2(c.q.tx,c.q.tz)))>2?(r.stuck||0)+dt:0;if(r.stuck>1.6&&(r.L.lap||r.demo)){r.stuck=0;const s=c.q.s,g=c.prog;c.reset(s,trk.lineAt(s),14);c.prog=g;cs.init=1;msg('コースにもどしました',1.6)}
    if(world.gt)for(const g of world.gt.userData.l)if(!g.ok&&!g.x&&c.prog>g.s){if(Math.abs(c.q.d-trk.lineAt(g.s))<1.75){g.ok=true;g.m.material.color.set('#35e07f');audio.play('cueG',{vol:.4,rate:1.4})}else{g.x=1;g.m.material.color.set('#ff5a5a')}}
    if(c.prog>=r.sp.s1){r.rc.done=true;finish()}else if(!r.demo&&!r.L.lap&&(r.rc.t>r.ref.t*1.9+4||r.rc.offT>4.5&&c.speed<7)||r.L.lap&&r.rc.t>260){r.rc.done=false;finish()}}
  else{r.end+=dt;if(r.end>.95&&!r.shown){r.shown=1;r.demo?intro(r.L):results()}}}
function finish(){run.st='end';run.end=0;if(run.demo)return;audio.play('lap',{vol:.45})}
function pause(){if(mode!=='run'||paused||run.st==='end')return;paused=true;inp.release();audio.suspend();const s=h(`<div class="di"><div><h2 class="t" style="margin:0">ひと休み</h2><button class="bt" data-a="go">つづける</button><button class="bt w" data-a="re">やりなおす</button><button class="bt w" data-a="in">この教習の説明</button><button class="bt w" data-a="top">教習原簿へ</button></div></div>`);ui.append(s);tap(s,'go',resume);tap(s,'re',()=>{audio.resume();start(run.L,run)});tap(s,'in',()=>{audio.resume();intro(run.L)});tap(s,'top',()=>{audio.resume();top()})}
function resume(){paused=false;ui.innerHTML='';audio.resume();last=performance.now()}
$('#bMe').addEventListener('click',()=>pause());$('#bRe').addEventListener('click',()=>{audio.init();audio.play('tap');run.demo?start(run.L,{guide:defG(run.L)}):start(run.L,run)});
document.addEventListener('visibilitychange',()=>{if(document.hidden){audio.suspend();if(mode==='run'&&!paused)pause()}else if(!paused)audio.resume()});
// ドリフト: 角度の表示と、その場の合図
const angEl=document.createElement('div');angEl.id='ang';angEl.hidden=true;angEl.innerHTML='<small>ドリフト角度</small><b>0°</b><i><s></s></i>';hud.append(angEl);
const newAI=L=>L.drift?new DriftDriver(trk,L):new Driver(trk,vp,{});
function driftCue(r,c,dt){const C=trk.corners.find(q=>q.n===r.L.c[0]);if(r.kart){const p=c.prog,st=r.said=r.said||{};if(!st.go&&p>C.s0-20){st.go=1;if(r.press===null||p-r.press>30||!inp.d){cue('押す！','g',1.2);S.cue&&audio.play('cueG',{vol:.5})}}if(!st.off&&p>C.s1-14&&r.press!==null){st.off=1;cue('はなす','r',1.2);S.cue&&audio.play('cueB',{vol:.5})}return}const dir=C.a>0?1:-1,side=dir>0?'右':'左',other=dir>0?'左':'右',a=slip(c)*dir,p=c.prog,st=r.said=r.said||{},say=(k,t,col,gap=1.4)=>{if(r.rc.t-(st[k]??-9)<gap||cueT>0)return;st[k]=r.rc.t;cue(t,col,.8);S.cue&&audio.play(col==='r'?'cueB':'cueG',{vol:.45})};
  if(a>18)r.slid=(r.slid||0)+dt;
  if(p<C.s0+r.L.drv.in-18)return;if(p<C.s0+r.L.drv.in+8&&!r.slid){say('go',`${side}へ切って全開！`,'g',9);return}
  if(p>C.s1+10)return;const inner=-c.q.d*dir;
  if(r.L.id==='d3'&&p>C.s1+r.L.drv.out-8&&a>12){say('ex','ゆるめて立て直す','r',3);return}
  if(a>48)say('deep','少しゆるめる','r');
  else if(a>16&&inner>3&&c.steer*-dir>.1)say('back','ハンドルを戻す','r');
  else if(a>16&&inner<-2.5)say('in',`${side}へ切る`,'g');
  else if(a<12&&c.th<.8&&p>C.s0&&p<C.s1-25)say('gas','踏む！','g')}
const hc={};const set=(k,el,v)=>{if(hc[k]!==v){hc[k]=v;el.textContent=v}};
function hudTick(dt){const r=run,c=car;cueT-=dt;if(cueT<=0&&cueEl.className)cueEl.className='';msgT-=dt;if(msgT<=0)$('#msg').classList.remove('on');set('t',$('#time'),r.rc.t.toFixed(1));set('v',$('#kmh'),String(Math.round(c.speed*3.6)));set('g',$('#gear'),String(c.gear));$('#pB').style.height=c.br*100+'%';$('#pA').style.height=c.th*100+'%';const w=$('#wheel');w.firstElementChild.style.left=50-c.steer*47+'%';w.classList.toggle('over',c.slipF>.45);if(r.L.drift){const a=Math.abs(slip(c));set('a',angEl.children[1],Math.round(a)+'°');angEl.classList.toggle('on',a>18);angEl.lastElementChild.firstElementChild.style.width=Math.min(100,a/60*100)+'%'}
  if((hc.dt=(hc.dt||0)-dt)<0&&r.st==='run'&&!r.demo&&r.rc.t>1){hc.dt=.2;if(r.L.drift)return;const e=r.rc.t-at(r.ref,c.prog).t,d=$('#delta');d.textContent=(e>=0?'+':'−')+Math.abs(e).toFixed(1);d.className=e<.15?'f':'s'}}
// ---- ループ ----
let orbit=0;function frame(now){requestAnimationFrame(frame);const ms=now-last;last=now;if(document.hidden)return;if(!paused&&mode==='run')autoQ(ms);step(Math.min(.05,ms/1000))}
function step(dt){time+=dt;if(mode==='boot')return;const sheet=mode==='sheet';if(sheet&&!K.force)return;
  if(mode==='run'&&!paused){stepRun(dt);if(mode!=='run')return;poseCar(model,car,dt);model.userData.hide.forEach(m=>m.visible=S.cam!==2);model.userData.sh.visible=S.cam!==2;chase(car,dt);if(run.st!=='ready')world.carFx(car,dt);world.updateGuide(car,!!(!run.L.drift&&(run.guide&&!run.L.gates||run.demo)),vp);hudTick(dt);sound()}
  else if(mode==='top'){orbit+=dt*.10;const a=car.yaw+2.55+Math.sin(orbit)*.55,d=W<H?9.4:6.0;model.userData.hide.forEach(m=>m.visible=true);poseCar(model,car,dt);cam.position.set(car.x+Math.sin(a+Math.PI)*d,car.y+1.35,car.z+Math.cos(a+Math.PI)*d);cam.up.set(0,1,0);const p=W<H?0:1.75,q=a+Math.PI,rx=-Math.cos(q)*p,rz=Math.sin(q)*p;cam.lookAt(car.x-rx,car.y+(W<H?-1.75:.95),car.z-rz);fov(W<H?52:40);world.updateGuide(car,false)}
  world.tick(paused?0:dt,car,cam,H*pr/(2*Math.tan(cam.fov*.00873)));if(!K.noRender)R.render(world.scene,cam)}
K.step=step;
// ---- 画面の部品 ----
const h=s=>{const d=document.createElement('div');d.innerHTML=s.trim();return d.firstChild};
const on=(e,f,s='tap')=>e.addEventListener('click',v=>{v.stopPropagation();audio.init();audio.play(s,{vol:.5});f(v)});const tap=(p,a,f,s)=>{const e=p.querySelector(`[data-a="${a}"]`);e&&on(e,f,s)};
const defG=L=>S.les[L.id]?.a&&!S.les[L.id]?.b?0:1;
const next=()=>{if(!S.les.check?.a)return L_('check');if(S.reco&&!S.les[S.reco]?.a)return L_(S.reco);return LESSONS.find(l=>!S.les[l.id]?.a)||LESSONS.find(l=>!l.free&&!S.les[l.id]?.b)||L_('lap')};
const sheet=n=>{mode='sheet';soundOff();hud.hidden=true;paused=false;ui.innerHTML='';ui.append(n)};
// ---- 教習原簿（トップ） ----
function top(){mode='top';paused=false;car.dm=0;car.rail=0;soundOff();hud.hidden=true;run=null;world.gates(null);world.clearFx();car.reset(92,-2.7,0);car.yaw+=0;ui.innerHTML='';const nx=next(),first=!S.les.check?.a,hk='<span class="hk">良</span>';
  const n=h(`<div class="pg" id="top"><div class="l"><div><h1>レースゲーム<br>教習所</h1><p>踏みっぱなし、卒業。</p></div><div class="ac"><div class="sg md"><button data-h="0" class="${S.hard?'':'on'}">まろやか</button><button data-h="1" class="${S.hard?'on':''}">本格</button></div><button class="bt r" data-a="go">${first?'実力チェックから始める':nx.id==='lap'&&S.les.lap?.a?'卒業検定をもう一度':`つぎの教習へ<small>${nx.name}</small>`}</button><button class="bt w" data-a="tip">ゲームで使うコツ</button><button class="bt w" data-a="set">せってい</button></div></div>
   <div class="bo"><header>教習原簿<span>1回 10〜15秒</span></header><div class="li hd"><span></span><span></span><span>ガイド<br>あり</span><span>ガイド<br>なし</span></div><div class="ls">${LESSONS.map(l=>{const q=S.les[l.id]||{};return`${l.id==='d1'?'<p class="sec">ドリフト科<span>すべり止めを切った車</span></p>':''}<button class="li ${l===nx?'nx':''}" data-l="${l.id}"><u>${l.no}</u><div><b>${l.name}</b><small>${l.one}</small></div><span>${q.a?(l.free?'<span class="hk">済</span>':l.lap&&q.ra?`<span class="hk">${q.ra}</span>`:hk):''}</span><span>${l.free?'':q.b?(l.lap&&q.rb?`<span class="hk">${q.rb}</span>`:hk):''}</span></button>`}).join('')}</div></div></div>`);
  ui.append(n);n.querySelectorAll('.md button').forEach(b=>on(b,()=>{S.hard=+b.dataset.h;save();n.querySelectorAll('.md button').forEach(e=>e.classList.toggle('on',e===b))}));tap(n,'go',()=>intro(nx));tap(n,'tip',tips);tap(n,'set',settings);n.querySelectorAll('[data-l]').forEach(b=>on(b,()=>intro(L_(b.dataset.l))))}
// ---- 教習の説明 ----
function intro(L){run=null;const ref=refOf(L),bad=badOf(L),q=S.les[L.id]||{},g=defG(L);
  const n=h(`<div class="sh"><header><button data-a="x">もどる</button>${L.lap?'':L.no+'　'}${L.name}<span>${q.best?'自分のベスト '+fmt(q.best):''}</span></header><div class="bd"><div class="two"><div><canvas class="mp"></canvas><div class="lg">${bad?`<span><i style="background:#d0202a"></i>${L.badT}</span>`:''}<span><i style="background:#1f6fd6"></i>お手本</span></div></div>
   <div><h2 class="t">${L.one}</h2><ol class="td">${(L.drift&&!S.hard?['<b>「押す！」</b>が出たら、ドリフトのボタンを押す。','押したまま曲がって、<b>「はなす」</b>で指をはなす。']:L.todo).map(t=>`<li><span>${t}</span></li>`).join('')}</ol>${L.why&&!(L.drift&&!S.hard)?`<p class="wy">${L.why}</p>`:''}${!S.hard?`<p class="wy"><b>まろやかモード：</b>ゆっくり走ります。${L.drift?'ハンドルもアクセルも自動です。':'ハンドルは自動で手伝うので、ペダルだけで走れます。'}</p>`:''}${S.hard&&S.help&&['lift','brake','slow'].includes(L.id)?'<p class="wy">この教習はペダルに集中できるよう、ハンドルは少し手伝います。</p>':''}${L.drift&&S.hard?'<p class="wy">この教習の車は、すべり止めを切ってあります。ガイドありでは、合図が出て、コースの外へ飛び出しにくくなります。</p>':''}<p class="gm"><strong>ほかのゲームでは</strong>${L.game}</p></div></div></div>
   <div class="ft"><button class="bt w" data-a="demo">お手本を見る</button>${L.free?'<button class="bt r" data-a="g0">走る</button>':g?'<button class="bt w" data-a="g0">ガイドなし</button><button class="bt r" data-a="g1">ガイドありで走る</button>':'<button class="bt w" data-a="g1">ガイドあり</button><button class="bt r" data-a="g0">ガイドなしで走る</button>'}</div></div>`);
  sheet(n);tap(n,'x',top,'back');tap(n,'g1',()=>start(L,{guide:1}));tap(n,'g0',()=>start(L,{guide:0}));tap(n,'demo',()=>start(L,{demo:1}));const c=trk.corners.find(c=>c.n===L.c[0]),e=trk.corners.find(c=>c.n===L.c[L.c.length-1]);const runs=[];if(bad)runs.push({r:bad,col:'#d0202a',line:'rgba(255,120,110,.95)'});runs.push({r:ref,col:'#1f6fd6',line:'#8fc0ff'});
  const a=L.lap?62:Math.max(ref.a[0].s,c.s0-125),b=L.lap?trk.len+60:e.s1+75;new TopView(n.querySelector('.mp'),trk,runs,a,b,{lap:L.lap,rate:L.lap?4:1,up:L.lap?62:a+10})}
// ---- 結果 ----
const sg_=v=>Math.abs(v)<.05?'±0':(v>0?'+':'−')+Math.abs(v).toFixed(1);
function results(){const {L,rc,ref,guide}=run,A=analyze(trk,L,rc,ref),q=rec(L.id);q.n++;if(run.kart){const C=trk.corners.find(c=>c.n===L.c[0]),f=(id,head,why,how)=>({id,head,why,how,cn:L.c[0],s:C.s0}),p=run.press,short=A.drift.best<L.need;A.faults=A.pass?[]:[p===null?f('nopress','ドリフトのボタンを押していません','押している間だけ、車がすべります。','「押す！」が出たら、ボタンを<b>押したまま</b>にしましょう。'):short&&p>C.s0+10?f('late','押すのがおそい','カーブの中で押すと、すべる時間が足りません。','「押す！」が出たら、<b>すぐ</b>押しましょう。'):short&&run.rel<C.s1-35?f('early','はなすのが早い','はなすと、車はすぐまっすぐに戻ります。','「はなす」が出るまで、<b>押したまま</b>にしましょう。'):L.id==='d3'&&A.drift.endAng>8?f('hold','はなすのがおそい','出口でも押していると、すべったままになります。','「はなす」が出たら、<b>指をはなし</b>ましょう。'):f('again','もう少し長く押してみましょう','すべった時間が足りませんでした。','「押す！」で押して、「はなす」まで<b>そのまま</b>にします。')]}const F=A.faults[0],was=q.a&&(guide||q.b);if(A.pass){if(guide||L.free)q.a=1;else{q.a=1;q.b=1}if(L.lap){const o=['可','良','優'],k=guide?'ra':'rb';if(!q[k]||o.indexOf(A.rank)>o.indexOf(q[k]))q[k]=A.rank;if(!guide&&(!q.ra||o.indexOf(q.rb)>o.indexOf(q.ra)))q.ra=q.rb}}
  const nb=rc.done&&rc.offT<.3&&(!q.best||rc.t<q.best);if(nb)q.best=rc.t;q.last=F?.id;if(L.free){S.reco=F?RECO[F.id]||'lift':'line'}save();K.last=A;
  const df=rc.t-ref.t,to=L.free?L_(S.reco):A.pass?(guide&&!L.lap&&!q.b?null:LESSONS[LESSONS.indexOf(L)+1]):F&&RECO[F.id]&&L.lap?L_(RECO[F.id]):null;
  const fix=F?`<div class="fx"><p class="k">${L.free?'いちばん先に直す所':L.lap?`いちばん損した所（${F.cn.slice(1)}つ目のカーブ）`:A.pass?'もっとよくするなら':'次に直すのは、ここだけ'}</p><h2>${F.head}</h2><p>${F.why}</p><p class="do">${F.how}</p></div>`:`<div class="fx ok"><p class="k">直す所は見つかりませんでした</p><h2>お手本なみの走りです</h2><p>${L.free?'次は、道はばの使い方をみがきましょう。':L.lap?'卒業です。ほかのゲームでも、ためしてみてください。':'次の教習へ進みましょう。'}</p></div>`;
  const n=h(`<div class="sh"><header><button data-a="x">原簿へ</button>${L.name}<span>${L.free?'':guide?'ガイドあり':'ガイドなし'}　${q.n}回目</span></header><div class="bd"><div class="two"><div>${L.lap?'<div class="chips"></div>':''}<canvas class="mp"></canvas><div class="lg"><span><i style="background:#12a150"></i>踏んだ</span><span><i style="background:#d0202a"></i>ブレーキ</span><span><i style="background:#e9d77a"></i>どちらもなし</span><span><i style="background:#8fc0ff"></i>お手本</span></div><canvas class="ch"></canvas></div>
   <div><div class="rs">${A.pass&&!L.free?`<div class="hk big">${L.lap?A.rank:'良'}</div>`:''}<div><p class="df">${L.drift?A.line:rc.done&&rc.offT>.3&&!L.lap?`コースアウト <b>${rc.offT.toFixed(1)}</b>秒`:rc.done?`${fmt(rc.t)}　お手本との差 <b>${sg_(df)}</b>秒${nb&&q.n>1?'　ベスト更新':''}`:'さいごまで走れませんでした'}</p><ul class="gl">${A.goals.map(g=>`<li class="${g[1]?'y':'n'}"><em>${g[1]?'○':'×'}</em>${g[0]}</li>`).join('')}</ul></div></div>${A.good?`<p class="gd">よかった所：${A.good}</p>`:''}${fix}<p class="gm"><strong>ほかのゲームでは</strong>${L.game}</p><div class="co" hidden><textarea rows="2" maxlength="200" placeholder="例：なぜ外へふくらむの？" aria-label="Claudeコーチへの質問"></textarea><button class="bt" data-a="ask">Claudeコーチに聞く</button><div class="an" hidden></div></div></div></div></div>
   <div class="ft"><button class="bt w" data-a="demo">お手本を見る</button>${to?`<button class="bt w" data-a="re">もう一回</button><button class="bt r" data-a="nx">${L.free||L.lap&&!A.pass?'おすすめ：':'次へ：'}${to.name}</button>`:A.pass&&guide&&!L.free&&!L.lap?'<button class="bt w" data-a="re">もう一回</button><button class="bt r" data-a="ng">ガイドなしに挑戦</button>':'<button class="bt r" data-a="re">もう一回</button>'}</div></div>`);
  const me=run;sheet(n);run=me;if(A.pass&&!L.free)setTimeout(()=>audio.play('stamp',{vol:.9}),180);else audio.play('ok',{vol:.4});
  tap(n,'x',top,'back');tap(n,'re',()=>start(L,{guide}));tap(n,'ng',()=>start(L,{guide:0}));tap(n,'demo',()=>start(L,{demo:1}));tap(n,'nx',()=>intro(to));
  let tv=null;const mp=n.querySelector('.mp'),ch=n.querySelector('.ch');const view=(i,f)=>{const c0=trk.corners.find(c=>c.n===(i==null?L.c[0]:L.c[i])),c1=i==null?trk.corners.find(c=>c.n===L.c[L.c.length-1]):c0,a=Math.max(rc.a[0]?.s??0,c0.s0-(L.lap?130:125)),b=c1.s1+75;const o=mp.cloneNode();n.querySelector('.mp').replaceWith(o);new TopView(o,trk,[{r:ref,col:'#1f6fd6',line:'#8fc0ff'},{r:rc,col:'#e8590c',pedal:1}],a,b,{up:a+10,marks:f&&f.s?[{s:f.s,d:at(rc,f.s).d}]:[]});const dr=()=>L.drift?angleChart(ch,rc,ref,a,b,c0.a>0?1:-1,f?.s):speedChart(ch,rc,ref,a,b,f?.s);dr();addEventListener('resize',dr)};
  if(rc.a.length>5){if(L.lap){const cp=n.querySelector('.chips');L.c.forEach((c,i)=>{const b=h(`<button>カーブ${i+1}<b>${A.loss[i]==null?'-':sg_(A.loss[i])}</b></button>`);on(b,()=>{cp.querySelectorAll('button').forEach(e=>e.classList.toggle('on',e===b));view(i,A.faults.find(f=>f.cn===c))});cp.append(b)});const i=F?L.c.indexOf(F.cn):0;cp.children[i].classList.add('on');view(i,F)}else view(null,F)}
  onCoach(()=>{const co=n.querySelector('.co'),an=n.querySelector('.an'),bt=n.querySelector('[data-a=ask]'),tx=n.querySelector('textarea');co.hidden=false;if(co.dataset.k)return;co.dataset.k=1;on(bt,async()=>{bt.disabled=true;an.hidden=false;an.textContent='走りを見ています…';try{const r=await ask(tx.value.trim(),describe(L,A,S),t=>an.textContent=t);if(r)an.textContent=r}catch(e){const c=e&&e.code;if(c==='not_granted'){co.hidden=true;lost()}else an.textContent=c==='rate_limited'?'いまは混み合っています。少し時間をおいて、もう一度おしてください。':'返事を受けとれませんでした。もう一度おしてください。'}bt.disabled=false})})}
// ---- コツ・せってい ----
function tips(){const n=h(`<div class="sh"><header><button data-a="x">もどる</button>ゲームで使うコツ</header><div class="bd"><div class="tx">
  <div><h3>1. ひとりで、同じコースを走る</h3><p>レース本番では、あせって踏みっぱなしに戻りがちです。まずはタイムアタックや練習走行で、同じコースを5周。覚えるコースは1つで十分です。</p></div>
  <div><h3>ドリフトがあるゲームで</h3><p>ドリフトは、曲がりはじめる少し手前で始めます。角度を深くしすぎると遅くなるので、出口が見えたら早めに終わらせます。</p></div>
  <div><h3>2. 直すカーブは、1つだけ</h3><p>いちばん長い直線の、手前のカーブから直します。出口の速さが、直線の終わりまで続くからです。</p></div>
  <div><h3>3. ブレーキの目印を決める</h3><p>看板、路面の色の変わり目、影のはし。「ここで踏む」と決めて、うまくいったら少しだけ奥へずらします。</p></div>
  <div><h3>4. 目は、車ではなく先を見る</h3><p>入口では内がわの縁石、縁石に近づいたら出口。見た方へ、手が動きます。</p></div>
  <div><h3>5. 手助けの設定は、使ってよい</h3><p>ABS（ブレーキの手助け）は入れたまま。トラクションコントロール（空転どめ）は中くらい。走行ラインの表示は、なれたら「ブレーキの所だけ」に減らすと、自分の目が育ちます。変速は自動で大丈夫です。</p></div>
  <div><h3>6. カートゲームのとき</h3><p>「手前で準備、内がわにつく、出口で加速」は同じです。ちがうのは、ブレーキの代わりにドリフトを使う所。カーブの少し手前で始めると、内がわにつけます。</p></div>
  <div><h3>この教習所の操作</h3><p>${TOUCH?'左がわを横になぞるとハンドル。右の2つがペダルで、指の位置が高いほど強く踏みます。':'←→でハンドル、↑でアクセル、↓かスペースでブレーキ。Rでやりなおし。'}ゲームのコントローラーをつなぐと、左スティック・右トリガー（アクセル）・左トリガー（ブレーキ）で、本番に近い練習ができます。</p></div></div></div></div>`);sheet(n);tap(n,'x',top,'back')}
function settings(){const sg=(k,o)=>`<div class="sg" data-k="${k}">${o.map(([v,t])=>`<button data-v="${v}" class="${S[k]===v?'on':''}">${t}</button>`).join('')}</div>`;const n=h(`<div class="sh"><header><button data-a="x">もどる</button>せってい</header><div class="bd"><div class="op"><b>むずかしさ</b>${sg('hard',[[0,'まろやか'],[1,'本格']])}<p>まろやかは、ゆっくり走り、ハンドルを自動で手伝います。ドリフトはボタン1つです。下の「ハンドルの手伝い」は本格のときの設定です。</p><b>カメラ</b>${sg('cam',[[0,'うしろ'],[1,'近め'],[2,'車の中']])}<b>ハンドルの効き</b>${sg('st',[[0,'ゆるやか'],[1,'ふつう'],[2,'クイック']])}<p>ゆるやかは、同じだけ指を動かしても小さく曲がります。ヘアピンは大きくなぞれば曲がれます。</p><b>ハンドルの手伝い</b>${sg('help',[[1,'あり'],[0,'なし']])}<p>教習1〜3だけ、ペダルに集中できるように手伝います。</p>${TOUCH?`<b>ペダル</b>${sg('ped',[[0,'高さで加減'],[1,'押すと全開']])}`:''}<b>合図の音</b>${sg('cue',[[1,'あり'],[0,'なし']])}<p>ガイドありのとき、「ピッ・ピッ・ピー」でブレーキの場所を知らせます。</p><b>音の大きさ</b><input type="range" min="0" max="1" step=".05" value="${S.vol}" aria-label="音の大きさ"><b>画質</b>${sg('q',[[0,'自動'],[1,'きれい'],[2,'軽い']])}<b>教習の記録</b><button class="bt w" data-a="del">記録を消す</button></div></div></div>`);sheet(n);tap(n,'x',top,'back');
  n.querySelectorAll('.sg button').forEach(b=>on(b,()=>{S[b.parentNode.dataset.k]=+b.dataset.v;b.parentNode.querySelectorAll('button').forEach(e=>e.classList.toggle('on',e===b));save();if(b.parentNode.dataset.k==='q'){scale=1;resize()}}));n.querySelector('input').addEventListener('input',e=>{S.vol=+e.target.value;audio.setVol(S.vol);save()});
  tap(n,'del',()=>{const d=h('<div class="di"><div><h2 class="t" style="margin:0">記録を全部消しますか？</h2><p>はんこと自己ベストが消えます。元に戻せません。</p><button class="bt r" data-a="y">消す</button><button class="bt w" data-a="n">やめる</button></div></div>');ui.append(d);tap(d,'n',()=>d.remove());tap(d,'y',()=>{S.les={};S.reco=null;save();top()})})}
Object.assign(K,{start,top,intro,results,settings,tips,L_,refOf,badOf,simulate,vp,Driver,DriftDriver});
// ---- 起動 ----
(async()=>{resize();const bar=$('#bar');bar.style.width='10%';const [tx]=await Promise.all([loadTex(p=>bar.style.width=10+p*50+'%'),Promise.race([Promise.all(['700 40px "BIZ UDPGothic"','400 16px "BIZ UDPGothic"','700 40px "Barlow Condensed"'].map(f=>document.fonts.load(f,'レースゲーム教習所0123456789まっすぐ止まる外内目は出口へ入でがんかせ練中→'))),new Promise(r=>setTimeout(r,3500))]).catch(()=>{})]);
  await new Promise(r=>setTimeout(r,30));world=new World(trk,tx,R,{shadow:TOUCH?1024:2048,low:TOUCH});bar.style.width='80%';await new Promise(r=>setTimeout(r,30));car=new Car(trk);model=buildCar();world.scene.add(model);top();R.compile(world.scene,cam);step(.016);bar.style.width='100%';last=performance.now();requestAnimationFrame(frame);setTimeout(()=>$('#boot').classList.add('off'),120)})().catch(e=>{console.error(e);const p=$('#boot p');p.className='er';p.textContent='読みこめませんでした。ページを開きなおしてみてください。'});
R.domElement.addEventListener('webglcontextrestored',()=>location.reload());
