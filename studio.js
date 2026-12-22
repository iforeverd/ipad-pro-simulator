import {makeTrace} from './trace.js'
import core from './liquid/core.glsl'
import composite from './liquid/composite.glsl'
import note,{status,darkScene} from './notes.js'
import {landscape,loadPhoto} from './scenes.js'
let notes=true
import {environment,residue} from './environment.js'
import {makeCameraPass} from './optics.js'
import finish from './finish.glsl'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
const $=id=>document.getElementById(id)
for(let [id,d] of Object.entries({
 settings:'M4 6h3m4 0h9M4 12h10m4 0h2M4 18h5m4 0h7M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M13 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',camera:'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',light:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',rotate:'M6 8H2V4 M2 8a10 7 0 1 1 0 8 M12 2v20',
 move:'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3',
 flip:'M12 2v20M8 5L2 7v10l6 2zM16 5l6 2v10l-6 2z',
 view:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M3 8h18M7 12h10M7 16h7',power:'M12 2v10M6 5a9 9 0 1 0 12 0',reset:'M3 10a9 9 0 1 1 2 8M3 4v6h6',full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 minus:'M5 12h14',plus:'M5 12h14M12 5v14'
})) $(id).insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24"><path d="'+d+'"/></svg>')
const W=1600,H=1200,pi=Math.PI,clamp=T.MathUtils.clamp
function surface(scale=1){
 const a=document.createElement('canvas');a.width=W*scale;a.height=H*scale
 const ctx=a.getContext('2d');ctx.scale(scale,scale);return ctx
}
const bg=surface(2),fog=surface(),c=surface(),tex=new T.CanvasTexture(c.canvas)
tex.anisotropy=8
c.imageSmoothingQuality='high'
function gradient(g,colors){colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
// Layered curved light sheets with narrow luminous edges.
bg.fillStyle=gradient(bg.createLinearGradient(0,0,800,700),['#151a38','#050613','#020208']);bg.fillRect(0,0,W,H)
function sheet(x,y,angle,w,h,colors){
 bg.save();bg.translate(x,y);bg.rotate(angle);bg.scale(w,h)
 // Feather the actual light boundary in texture space before generating mipmaps.
 const feather=1.25/h
 let g=bg.createRadialGradient(.04,.13,0,0,0,1+feather)
 ;[0,.54,.79,.92,.976,.996,1-feather].forEach((t,i)=>g.addColorStop(t/(1+feather),colors[i]))
 g.addColorStop(1,colors[6]+'00')
 bg.fillStyle=g;bg.fillRect(-1.01,-1.01,2.02,2.02);bg.restore()
}
const ice=['#02030c','#080a1a','#0b1740','#1b4fbc','#589aff','#a7e8ff','#e5ffff']
const violet=['#030311','#0a091f','#1b0f4b','#4a24a7','#885afa','#ceb5ff','#fff4ff']
const rose=['#07030c','#1e091e','#550e38','#c62864','#fc5e59','#ffb17e','#fff7c5']
sheet(20,-40,.83,1050,415,ice)
sheet(1460,140,-.92,1050,475,violet)
sheet(270,1030,.54,1120,492,ice)
sheet(165,1100,.54,1130,507,violet)
sheet(1470,1130,-.65,1240,548,rose)
sheet(1510,1260,-.65,1250,590,violet)
sheet(640,1600,-.42,1290,480,ice)
let shade=bg.createRadialGradient(800,225,30,800,225,480)
shade.addColorStop(0,'#040615aa');shade.addColorStop(1,'#05061300')
bg.fillStyle=shade;bg.fillRect(0,0,W,H)
fog.filter='blur(25px) saturate(150%)';fog.drawImage(bg.canvas,0,0,W,H)
let px=480,py=706,song=0,playing=false,elapsed=0,ac,timer
const tracks=['Midnight Drift','First Light','Blue Hour']
function sound(){
 if(!ac)ac=new AudioContext()
 ac.resume();clearInterval(timer)
 if(!playing)return
 function note(){
 let o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime
 o.frequency.value=220*2**(([0,7,12,14,16,12,7,4][Math.floor(elapsed*2)%8]+song*3)/12)
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.06,t+.04);g.gain.exponentialRampToValueAtTime(.0001,t+1.5)
 o.connect(g).connect(ac.destination);o.start();o.stop(t+1.6)
 }
 note();timer=setInterval(note,500)
}
function box(x,y,w,h,r,color){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill()}
function label(s,x,y,size,weight=500,align='center',color='white'){
 c.fillStyle=color;c.textAlign=align;c.font=weight+' '+size+'px "Segoe UI",Arial,"Microsoft YaHei",sans-serif';c.fillText(s,x,y)
}
function draw(){
 c.drawImage(bg.canvas,0,0,W,H)
 let d=new Date()
 c.shadowColor="#0e123f55";c.shadowBlur=24;label(d.toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'long'}),800,166,37)
 label(d.toTimeString().slice(0,5),800,365,234,600,'center','#e8ecff')
 c.shadowBlur=0;status(c)
 box(650,1174,300,9,5,'#fffffff0')
 c.save();c.translate(px,py)
 c.shadowColor='#0006';c.shadowBlur=40;c.shadowOffsetY=15;box(0,0,640,280,54,'#1114');c.shadowColor='transparent'
 c.save();c.clip()
 for(let i=0;i<=16;i++){
 let k=1+.052*(1-Math.sqrt(i/16))
 c.beginPath();c.roundRect(i,i,640-i*2,280-i*2,54-i);c.clip()
 c.drawImage(i<4?bg.canvas:fog.canvas,320-(px+320)*k,140-(py+140)*k,W*k,H*k)
 }
 c.restore()
 box(0,0,640,280,54,gradient(c.createLinearGradient(0,0,120,280),['#cbd7ff42','#17183462','#080f285e']))
 c.strokeStyle=gradient(c.createLinearGradient(0,0,70,280),['#ffffffd0','#ffffff35','#ffffff11','#ffffff80']);c.lineWidth=2.5;c.stroke()
 c.save();box(36,30,94,94,17,'black');c.clip();c.filter='hue-rotate('+(song*75-45)+'deg)';c.drawImage(bg.canvas,1000,600,2000,1800,36,30,94,94);c.restore()
 label(tracks[song],151,72,33,600,'left');label('Studio Sessions',151,108,26,400,'left','#fffc')
 for(let i=0;i<7;i++){let h=10+26*Math.abs(Math.sin(i*2+elapsed*6));box(548+i*8,78-h/2,5,h,3,'white')}
 box(38,151,564,7,4,'#ffffff50');box(38,151,Math.max(7,564*elapsed/120),7,4,'white')
 function time(t){return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')}
 label(time(elapsed),38,188,21,500,'left','#fffd');label('−'+time(120-elapsed),602,188,21,500,'right','#fffd')
 function triangle(x,y,s){c.beginPath();c.moveTo(x,y-s/2);c.lineTo(x+s*.82,y);c.lineTo(x,y+s/2);c.fillStyle='white';c.fill()}
 if(playing){for(let x of [300,326])box(x,194,14,48,4,'white')}else triangle(304,218,50)
 for(let sign of [-1,1]){c.save();c.translate(320+sign*123,218);c.scale(sign,1);triangle(-24,0,33);triangle(0,0,33);c.restore()}
 c.restore();tex.needsUpdate=true
}
const canvas=document.querySelector('canvas'),renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:true})
const scene=new T.Scene(),cam=new T.PerspectiveCamera(28,1,.85,120),pad=new T.Group()
cam.position.z=18;scene.add(pad)
function add(geo,mat,x=0,y=0,z=0,parent=pad){
 let m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m
}
function plate(w,h,r,d,b=0){
 let s=new T.Shape(),x=w/2-r,y=h/2-r
 for(let i=0;i<4;i++)s.absarc(i===0||i===3?x:-x,i<2?y:-y,r,i*pi/2,(i+1)*pi/2,false)
 s.closePath()
 let g=d?new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:!!b,bevelSize:b,bevelThickness:b,bevelSegments:5,curveSegments:14}):new T.ShapeGeometry(s,18)
 g.translate(0,0,-d/2)
 let uv=g.attributes.uv,p=g.attributes.position
 for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/w+.5,p.getY(i)/h+.5)
 return g
}
const phase={value:-1},azimuth={value:0},night={value:0},ambient={value:new T.Vector3()},tone={value:0}
const capture=makeCameraPass(renderer,cam,tone)
const power={value:1}
// The background is static, so cache its Gaussian blur once per scene.
function sceneTextures(image){
 const soft=surface()
 blurWall(soft,image)
 return [new T.CanvasTexture(image),new T.CanvasTexture(soft.canvas)]
}
function blurWall(soft,image){
 const radius=+$('frost').value
 soft.clearRect(0,0,W,H);soft.filter=radius?'blur('+radius+'px)':'none'
 soft.drawImage(image,0,0,W,H)
}
const backdrops=[]
const liquid={windowSize:{value:new T.Vector2()},uiScale:{value:1},transmission:{value:.68},photoMode:{value:false},quick:{value:false},origin:{value:new T.Vector2()},keyDir:{value:new T.Vector2()},strength:{value:1},
 showNote:{value:true},backdrop:{value:null},frosted:{value:null}}
function material(mode,color=0xffffff){
 return new T.ShaderMaterial({uniforms:{...liquid,phase,azimuth,albedo:{value:new T.Color(color)},night,ambient,envMap:{value:environment},wear:{value:residue},power,wall:{value:tex}},vertexShader:`
 centroid varying vec3 localPos;centroid varying vec3 n,v;centroid varying vec2 st;
 void main(){localPos=position;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;st=uv;gl_Position=projectionMatrix*p;}`,
 fragmentShader:`
 centroid varying vec3 n,v;centroid varying vec2 st;uniform sampler2D wall;
 uniform float power;
#if MODE == 2
${core}
${composite}
#endif
${finish}
 }`,defines:{MODE:mode}})
}
const metal=material(0),glass=material(1),dark=material(3,0x090a0c)
// 13-inch M5, Wi-Fi. Landscape with the USB-C port on the right.
// Scale 264.16 mm (4/5 of 13 inches) to eight world units.
const mm=8/264.16,A=281.6*mm,B=215.5*mm,D=5.1*mm,Z=D/2
const basic=color=>{const m=material(3,color);m.side=T.DoubleSide;return m}
const graphite=basic(0x292a2d),silver=basic(0x878688)
add(plate(A-.028,B-.028,.382,D-.044,.014),metal,0,0,-.008)
add(plate(A-.063,B-.063,.364,.012,.006),glass,0,0,Z-.012)
const screen=add(plate(8,6,.198,0),material(2),0,0,Z+.0004)
function disk(x,y,z,r,mat,depth=.004,parent=pad){
 let m=add(new T.CylinderGeometry(r,r,depth,64),mat,x,y,z,parent);m.rotation.x=pi/2;return m
}
const blue=basic(0x18213a)
disk(0,3.126,Z,.051,dark)
disk(0,3.126,Z+.004,.032,blue)
disk(.007,3.135,Z+.007,.009,basic(0x475378))
for(let x of [-.28,-.14,.21])disk(x,3.126,Z,.022,dark)
// Camera island defined in portrait coordinates as seen from the back.
const rear=new T.Group()
rear.rotation.order='YXZ';rear.rotation.y=pi;rear.rotation.z=-pi/2
rear.position.z=-Z;pad.add(rear)
const cx=-B/2+.666,cy=A/2-.666
add(plate(.89,.89,.232,.037,.012),metal,cx,cy,.017,rear)
add(plate(.877,.877,.227,.004,.003),graphite,cx,cy,.043,rear)
function lens(dx,dy,layers){
 for(const [r,z,m,depth] of layers)disk(cx+dx,cy+dy,z,r,m,depth,rear)
}
lens(-.114,.127,[[.253,.06,metal,.028],[.242,.075,dark],[.229,.078,glass],[.173,.081,dark],[.132,.084,graphite],[.123,.087,dark],[.096,.09,glass],[.072,.093,blue],[.054,.096,dark]])
lens(-.14,.151,[[.021,.099,blue],[.009,.102,basic(0x565786)]])
lens(.206,-.208,[[.149,.05,dark],[.133,.053,glass],[.094,.056,basic(0x111117)]])
lens(.272,.236,[[.089,.05,dark],[.078,.053,silver],[.07,.056,basic(0xe2dcca)],[.048,.059,basic(0xf3ead5)]])
lens(.27,.03,[[.021,.05,dark]])
for(let i=-1;i<2;i++){
 disk(i*.205,-A/2+.34,.002,.055,dark,.005,rear)
 disk(i*.205,-A/2+.34,.006,.044,silver,.005,rear)
}
for(let u of [-2.83,-3.27])add(new RoundedBoxGeometry(.364,.039,.081,4,.018),metal,u,B/2+.009,-.008)
add(new RoundedBoxGeometry(.043,.446,.092,4,.018),metal,-A/2-.01,2.41,-.008)
function edge(x,y,w,h,m){
 let part=add(plate(w,h,Math.min(w,h)*.49,0),m,x,y,-.008)
 part.rotation.y=Math.sign(x)*pi/2
}
for(let sign of [-1,1]){
 for(let side of [-1,1])for(let i=0;i<13;i++)edge(sign*(A/2+.001),side*(1.32+i*.104),.045,.045,dark)
}
edge(A/2+.001,0,.099,.291,graphite)
edge(A/2+.002,0,.086,.272,dark)
edge(A/2+.003,0,.019,.195,silver)
let rail=add(plate(1.88,.093,.045,0),graphite,0,B/2+.001,-.008)
rail.rotation.x=-pi/2
for(let u of [-1.4,1.4]){let mic=add(plate(.026,.026,.013,0),dark,u,B/2+.001,-.008);mic.rotation.x=-pi/2}

// Rear emblem
const ink=material(1);ink.side=T.DoubleSide
const logo=new T.ShapePath()
logo.moveTo(0,.22);logo.bezierCurveTo(-.38,.41,-.6,.03,-.32,-.39);logo.bezierCurveTo(-.16,-.64,-.13,-.4,.09,-.49);logo.bezierCurveTo(.25,-.55,.34,-.38,.4,-.24);logo.bezierCurveTo(.21,-.15,.22,.08,.37,.17);logo.bezierCurveTo(.25,.34,.14,.28,0,.22)
let emblem=add(new T.ShapeGeometry(logo.toShapes(false)),ink,0,0,.003,rear)
let leaf=disk(.1,.392,.004,.144,ink,.004,rear);leaf.scale.z=.43;leaf.rotation.order='ZXY';leaf.rotation.z=.91
const ray=new T.Raycaster(),pointers=new Map()
let mode='rotate',yaw=-.13,pitch=-.035,roll=.083,x=0,y=0,zoom=1,fit,vx=0,vy=0,action='',last,dist,dirty=true,goal=null
function resize(){
 const quality=+$('quality').value,mm=+$('focal').value,stop=+$('aperture').value,offset=+$('focus').value,ev=+$('ev').value

 cam.far=4000
 cam.fov=2*Math.atan(12.465/mm)*180/Math.PI
 $('mmVal').textContent=mm+' mm'
 $('fVal').textContent='ƒ/'+stop
 $('focusVal').textContent=offset===0?'0 mm':(offset<0?'向前 ':'向后 ')+Math.abs(offset)+' mm'
 $('evVal').textContent=(ev>0?'+':'')+ev+' EV'
 const pixels=innerWidth*innerHeight
 const baseQuality=Math.min(quality,3)
 const ratio=Math.min(Math.max(baseQuality,quality?devicePixelRatio:1),Math.sqrt([8300000,4200000,6800000,9600000][baseQuality]/pixels))
 passCount=quality===5?16:quality===4?4:1
 const mobileLens=$('preset').value!=='custom'
 const samples=capture.configure(quality,mm,stop*(mobileLens?4:1),offset,ev,Math.floor(innerWidth*ratio),Math.floor(innerHeight*ratio))
 $('actual').textContent=Math.floor(innerWidth*ratio)+' × '+Math.floor(innerHeight*ratio)+'  ·  '+(samples?samples+'× MSAA':'无 MSAA')+'  ·  '+ratio.toFixed(2)+'×'

 previousState=null;
 cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
 const outputRatio=Math.min(devicePixelRatio,ratio)
 if(renderer.getPixelRatio()!==outputRatio||canvas.style.width!==innerWidth+'px'||canvas.style.height!==innerHeight+'px'){renderer.setPixelRatio(outputRatio);renderer.setSize(innerWidth,innerHeight)}
 fit=Math.min(innerWidth*.88/8.85,(innerHeight-(innerHeight<510?104:218))/7.37)
 fit=Math.max(10,fit)
}
let previousState,passCount,pass=0;resize();window.onresize=resize
function cast(e){
 const ndc=new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2)
 ray.setFromCamera(ndc.multiplyScalar(1+.00225*ndc.lengthSq()),cam)
}
function hit(e){
 cast(e)
 let uv=ray.intersectObject(screen)[0]?.uv
 if(uv)return [uv.x*W,(1-uv.y)*H]
}
function scale(s){zoom=clamp(s,.45,2.5);document.querySelector('output').value=Math.round(zoom*100)+'%'}
function choose(m){mode=m;for(let k of ['rotate','move'])$(k).classList.toggle('on',m===k)}
$('rotate').onclick=()=>choose('rotate');$('move').onclick=()=>choose('move')
$('plus').onclick=()=>scale(zoom+.1);$('minus').onclick=()=>scale(zoom-.1)
$('flip').onclick=()=>{goal=[Math.round(yaw/pi)*pi+pi,-.09,.04];vx=vy=0}
function reset(){aim(false);note.x=90;note.y=174;sizeNote(note.w,note.h);x=y=vx=vy=0;scale(1);goal=[-.13+Math.round(yaw/(2*pi))*2*pi,-.035,.083];px=480;py=706;dirty=true;choose('rotate')}
$('reset').onclick=reset
$('power').onclick=()=>{power.value=1-power.value;$('power').classList.toggle('on',!power.value);previousState=null}
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
canvas.onwheel=e=>{e.preventDefault();scale(zoom*Math.exp(-e.deltaY*.001))}
canvas.ondblclick=e=>{if(e.altKey||aiming)return;if(onNote(hit(e)))editNote();else if(!inside(hit(e)))reset()}
function onNote(p){return notes&&power.value&&p&&p[0]>=note.x&&p[0]<=note.x+note.w&&p[1]>=note.y&&p[1]<=note.y+note.h}
function inside(p){if(notes)return onNote(p);return power.value&&p&&p[0]>=px&&p[0]<=px+640&&p[1]>=py&&p[1]<=py+280}
const mmPerUnit=33.02
let aiming=false,tracked=null,focusDistance=600,locked=600,reticleTimer
function aim(active){
 aiming=active
 canvas.classList.toggle('aim',active)
 $('pickFocus').classList.toggle('on',active)
 $('pickFocus').textContent=active?'点击平板选焦 · 再按取消':'在平板上选取焦点'
}
function pick(e){
 cast(e)
 const hit=ray.intersectObject(pad,true)[0]
 if(!hit)return
 tracked=pad.worldToLocal(hit.point.clone())
 $('focusMode').value='track'
 $('focus').value=0
 $('focusVal').textContent='0 mm'
 aim(false)
 const marker=$('reticle')
 marker.style.left=e.clientX+'px';marker.style.top=e.clientY+'px';marker.hidden=false
 clearTimeout(reticleTimer);reticleTimer=setTimeout(()=>marker.hidden=true,1100)
 previousState=null
}
$('pickFocus').onclick=()=>{aim(!aiming);if(aiming)closePanel()}
$('focusMode').onchange=()=>{
 const mode=$('focusMode').value
 locked=focusDistance
 aim(mode==='track')
 if(aiming)closePanel()
 if(mode!=='manual'){$('focus').value=0;$('focusVal').textContent='0 mm'}
 previousState=null
}
window.addEventListener('keydown',e=>{if(e.key==='Escape')aim(false)})
function distance(){let [a,b]=pointers.values();return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)}
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e);goal=null;vx=vy=0
 if(pointers.size>1){dist=distance();action='pinch';return}
 if(aiming||e.altKey){pick(e);action='';return}
 let p=hit(e);last=e;action=e.shiftKey?'move':mode
 if(onNote(p)){
  let a=p[0]-note.x,b=p[1]-note.y
  if(a>note.w-48&&b>note.h-48){action='resize';last=[note.w-a,note.h-b];return}
  if(note.photo){action='note';last=[a,b];return}
  const u=note.unit
  a/=u;b/=u
  const baseW=note.quick?724:604,baseH=note.quick?788:764
  a-=clamp(a-baseW/2,0,Math.max(0,note.w/u-baseW))
  b-=clamp(b-baseH/2,0,Math.max(0,note.h/u-baseH))
  if(note.quick&&a<120&&b<90){$('view').click();action=''}
  else if(note.quick&&b<90&&a>484&&a<561){$('styleSelect').value='glass';styleNote();action=''}
  else if(note.quick&&b<90&&a>=561&&a<634){openTab('camera');action=''}
  else if(note.quick&&(a>634&&b<90||a>623&&b>685)||!note.quick&&a>510&&b>672){action='';editNote()}else if(!note.quick&&a<201&&b<91){$('view').click();action=''}
  else if(!note.quick&&a>330&&a<403&&b<90&&historyNotes.length){
   Object.assign(note,historyNotes.pop());storeNote();dirty=true;action=''
  }else{action='note';last=[p[0]-note.x,p[1]-note.y]}
  return
 }
 if(inside(p)){
 let u=p[0]-px,v=p[1]-py
 if(v>188&&Math.abs(u-320)<183){
 if(Math.abs(u-320)<65)playing=!playing
 else{song=(song+(u<320?2:1))%3;elapsed=0;playing=true}
 sound();action='';dirty=true
 }else if(Math.abs(v-155)<19){action='seek';elapsed=120*clamp((u-38)/564,0,1);dirty=true}
 else{action='card';last=[u,v]}
 }
}
canvas.onpointermove=e=>{
 if(!pointers.has(e.pointerId))return
 pointers.set(e.pointerId,e)
 if(pointers.size>1){let d=distance();scale(zoom*d/Math.max(1,dist));dist=d;return}
 if(!action||action==='pinch')return
 if(action==='resize'){
  const p=hit(e);if(p)sizeNote(Math.min(W-note.x-6,p[0]-note.x+last[0]),Math.min(H-note.y-6,p[1]-note.y+last[1]))
  return
 }
 if(action==='note'){
  let p=hit(e);if(!p)return
  note.x=clamp(p[0]-last[0],6,W-note.w-6);note.y=clamp(p[1]-last[1],55,H-note.h-6)
  dirty=true;return
 }
 if(action==='card'||action==='seek'){
 let p=hit(e);if(!p)return
 if(action==='card'){px=clamp(p[0]-last[0],8,952);py=clamp(p[1]-last[1],8,912)}
 else elapsed=120*clamp((p[0]-px-38)/564,0,1)
 dirty=true;return
 }
 let dx=e.clientX-last.clientX,dy=e.clientY-last.clientY,dt=Math.max(8,e.timeStamp-last.timeStamp);last=e
 if(action==='move'){x+=dx;y+=dy}
 else{yaw+=dx*.007;pitch+=dy*.006;vx=clamp(dx*7/dt,-4,4);vy=clamp(dy*6/dt,-3,3)}
}
canvas.onpointerup=canvas.onpointercancel=e=>{
 pointers.delete(e.pointerId);if(!pointers.size){action='';if(e.timeStamp-last?.timeStamp>60)vx=vy=0}
}
const historyNotes=[]
function content(){
 return {body:note.body,recipient:note.recipient,wish:note.wish}
}
const sampleNote=content()
note.body='冬日未眠 祝我们好在来年 ovo'
note.recipient='';note.wish=''
const quickSample=content()
Object.assign(note,sampleNote)
const fields={body:'bodyText',recipient:'to',wish:'wish'}
function storeNote(){
 try{localStorage.setItem('ipad.note.v1',JSON.stringify(content()))}catch{}
}
try{
 const saved=JSON.parse(localStorage.getItem('ipad.note.v1'))
 if(saved&&Object.keys(fields).every(k=>typeof saved[k]==='string'))
  for(const k of Object.keys(fields))note[k]=saved[k]
}catch{}
let original
function populate(values){
 for(const [key,id] of Object.entries(fields))$(id).value=values[key]
 $('warning').textContent=''
}
function editNote(){
 if(note.photo){$('photoFile').click();return}
 original=content();populate(original)
 $('editor').returnValue='';$('editor').showModal();$('bodyText').focus()
}
function updateDraft(){
 const count=note.lines($('bodyText').value).length
 $('warning').textContent=count>14?'排版后共 '+count+' 行，便签最多容纳 14 行。请缩短正文。':''
 if(count>14)return false
 for(const [key,id] of Object.entries(fields))note[key]=$(id).value
 dirty=true;return true
}
$('editor').oninput=updateDraft
$('editor').querySelector('form').onsubmit=e=>{
 if(e.submitter?.value==='save'&&!updateDraft())e.preventDefault()
}
$('restore').onclick=()=>{populate(note.quick?quickSample:sampleNote);updateDraft()}
$('editor').onclose=()=>{
 if($('editor').returnValue==='save'){historyNotes.push(original);storeNote()}
 else Object.assign(note,original)
 dirty=true
}
$('envAngle').oninput=()=>{azimuth.value=Number($('envAngle').value)/360;$('angleVal').textContent=$('envAngle').value+'°';previousState=null}
let outerPhoto,wallPhoto,outerURL
function outsideChanged(){
 const kind=$('outside').value
 const source=kind==='plain'?null:kind==='custom'?outerPhoto:landscape(kind)
 if(kind==='city'){
  const lens=surface()
  lens.filter='blur(6px) brightness(68%)'
  lens.drawImage(source,-22,-22,W+44,H+44)
  lens.globalCompositeOperation='screen';lens.filter='blur(20px) brightness(90%)'
  lens.drawImage(source,-22,-22,W+44,H+44)
  outerURL=lens.canvas.toDataURL('image/jpeg',.96)
 }else outerURL=source?.toDataURL('image/jpeg',.94)
 lightChanged()
}
$('outside').onchange=outsideChanged
const profiles=[[48,4000,0],[100,6500,0],[105,8200,0],[0,6500,0]]
const sliders=['int','temp','tint']
function lightChanged(){
 const values=sliders.map(id=>Number($(id).value))
 const [intensity,kelvin,tint]=values
 const linked=$('follow').checked
 const lightColor=(n)=>'rgb('+[1+(6500-kelvin)/13500,1,1+(kelvin-5700)/8000].map(k=>Math.round(n*k*intensity/100)).join(',')+')'
 document.body.style.background=linked?'radial-gradient(ellipse at 48% 38%,'+lightColor(62)+','+lightColor(18)+' 65%,#000)':'#000'
 $('bgHint').textContent=linked?'机身外的背景随环境亮度和光源色温变化。':'已固定为纯黑，调整灯光不会改变机身外的背景。'
 if(outerURL){
  const shade=linked?clamp(1-intensity/110,0,1):0
  const tint=linked?(kelvin<6500?'#ff974320':'#839cff19'):'#0000'
  const dim='rgba(0,0,0,'+shade+')'
  document.body.style.background='linear-gradient('+dim+','+dim+'),linear-gradient('+tint+','+tint+'),url("'+outerURL+'") center / cover no-repeat #000'
  $('bgHint').textContent='外景仅作取景背景，反射仍使用 HDR 全景。'
 }
 const offset=(6500-kelvin)/3200
 ambient.value.set(2**(.46*offset),2**(-.16*offset),2**(-1.05*offset)).multiplyScalar(intensity/100)
 tone.value=tint/100
 $('intVal').textContent=intensity+'%'
 $('tempVal').textContent=kelvin+' K'
 $('tintVal').textContent=tint===0?'中性':(tint>0?'偏暖 ':'偏冷 ')+Math.abs(tint)
 document.querySelectorAll('[data-light]').forEach((el,i)=>el.classList.toggle('on',profiles[i].every((n,j)=>n===values[j])))
 previousState=null
}
function applyLight(i){
 sliders.forEach((id,j)=>$(id).value=profiles[i][j]);lightChanged()
}
document.querySelectorAll('[data-light]').forEach((el,i)=>el.onclick=()=>applyLight(i))
for(const id of sliders)$(id).oninput=lightChanged
function sizeNote(w,h){
 note.w=clamp(Math.round(w),300,W-12);note.h=clamp(Math.round(h),240,H-61)
 note.x=Math.min(note.x,W-note.w-6);note.y=Math.min(note.y,H-note.h-6)
 note.unit=note.photo?Math.min(1,note.w/380,note.h/380):Math.min(1,note.w/(note.quick?724:604),note.h/(note.quick?788:764))
 liquid.windowSize.value.set(note.w,note.h);liquid.uiScale.value=note.unit
 $('readW').textContent=$('paperW').value=note.w
 $('readH').textContent=$('paperH').value=note.h
 dirty=true
}
function contentMode(){
 note.photo=$('contentMode').value==='photo'
 if(note.photo&&!note.image)note.image=landscape('dusk')
 note.fit=$('fit').value
 $('fitRow').hidden=!note.photo;$('styleRow').hidden=note.photo
 liquid.photoMode.value=note.photo;liquid.quick.value=!note.photo&&note.quick
 sizeNote(note.w,note.h)
 if(!notes)$('view').click()
}
$('contentMode').onchange=$('fit').onchange=contentMode
$('paperW').oninput=$('paperH').oninput=()=>sizeNote(+$('paperW').value,+$('paperH').value)
$('transmit').oninput=()=>{
 liquid.transmission.value=+$('transmit').value/100
 $('readT').textContent=$('transmit').value+'%';previousState=null
}
function styleNote(){
 const useExample=JSON.stringify(content())===JSON.stringify(note.quick?quickSample:sampleNote)
 note.quick=$('styleSelect').value==='quick';liquid.quick.value=note.quick
 if(useExample)Object.assign(note,note.quick?quickSample:sampleNote)
 sizeNote(note.quick?724:604,note.quick?788:764)
 contentMode()
}
const tabs=['appearance','camera','light']
function openTab(tab){
 $('preferences').hidden=false
 $('preferences').scrollTop=0
 $('settings').classList.add('on');$('settings').setAttribute('aria-expanded','true')
 for(const id of tabs){
  $(id+'Panel').hidden=id!==tab;$(id).classList.toggle('on',id===tab)
  $(id).setAttribute('aria-expanded',String(id===tab))
 }
}
function closePanel(){
 $('preferences').hidden=true;$('settings').classList.remove('on');$('settings').setAttribute('aria-expanded','false')
}
for(const tab of tabs)$(tab).onclick=()=>openTab(tab)
$('settings').onclick=()=>$('preferences').hidden?openTab('appearance'):closePanel()
$('closeSettings').onclick=closePanel
window.addEventListener('keydown',e=>{if(e.key==='Escape')closePanel()})
$('brand').onchange=()=>document.querySelector('header strong').hidden=!$('brand').checked
$('follow').onchange=lightChanged
for(const id of ['caption','showStatus','snowIcon','charge']){
 $(id).onchange=()=>{note[id]=$(id).checked;dirty=true}
}
$('styleSelect').onchange=styleNote
styleNote()
function presetChanged(){
 const mode=$('preset').value
 const main=mode==='24'||mode==='48'
 $('irisLabel').hidden=!main
 if(mode!=='custom'){
  $('focal').value=mode
  $('aperture').value=main?$('iris').value:mode==='13'?2.2:2.8
 }
 resize()
}
$('preset').onchange=$('iris').onchange=presetChanged
for(const id of ['focal','aperture'])$(id).oninput=()=>{$('preset').value='custom';presetChanged()}
for(const id of ['ev','quality'])$(id).oninput=resize
$('focus').oninput=()=>{$('focusMode').value='manual';aim(false);resize()}
$('defaults').onclick=()=>{
 aim(false);tracked=null;$('focusMode').value='center';$('focus').value=0;$('ev').value=0;$('quality').value=2
 $('preset').value='48';$('iris').value='2.8';presetChanged()
}

function nightChanged(){
 const on=$('night').checked
 $('warm').disabled=!on
 night.value=on?Number($('warm').value)/100:0
 $('warmVal').textContent=on?$('warm').value+'%':'已关闭'
 previousState=null
}
$('night').onchange=nightChanged
$('warm').oninput=nightChanged
nightChanged()
applyLight(0)
function winter(){
 const s=surface(1.5)
 s.fillStyle=gradient(s.createLinearGradient(0,0,1600,1200),['#0b0c13','#020309','#0e1018'])
 s.fillRect(0,0,W,H)
 let seed=812
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 for(let i=0;i<382;i++){
  let x=random()*W,y=58+random()*(H-120),r=.55+random()**2*3.1
  s.shadowColor='#e5ecff';s.shadowBlur=r*1.9;s.fillStyle='rgba(242,248,255,'+(.25+.72*random())+')'
  s.beginPath();s.ellipse(x,y,r*.82,r*1.14,.27,0,2*pi);s.fill()
 }
 return s.canvas
}
function selectBackground(i){
 $('wallChoice').value=i
 if(!backdrops[i]){
  const src=i===6?wallPhoto:i===5?landscape('dusk'):i===4?landscape('city'):i===3?surface().canvas:i===2?winter():i===1?bg.canvas:darkScene
  backdrops[i]=sceneTextures(src)
 }else{
  const [raw,soft]=backdrops[i]
  blurWall(soft.image.getContext('2d'),raw.image);soft.needsUpdate=true
 }
 ;[liquid.backdrop.value,liquid.frosted.value]=backdrops[i]
 $('darkScene').classList.toggle('on',!i);$('colorScene').classList.toggle('on',i===1);$('winter').classList.toggle('on',i===2);$('blackScene').classList.toggle('on',i===3)
 previousState=null
}
$('wallChoice').onchange=()=>{selectBackground(+$('wallChoice').value);if(!notes)$('view').click()}
let frostFrame
$('frost').oninput=()=>{
 $('readF').textContent=$('frost').value+' px'
 cancelAnimationFrame(frostFrame);frostFrame=requestAnimationFrame(()=>selectBackground(+$('wallChoice').value))
}
for(const kind of ['Outer','Wall','Photo']){
 const input=$(kind.toLowerCase()+'File')
 $('pick'+kind).onclick=()=>input.click()
 input.onchange=async()=>{
  const file=input.files[0];if(!file)return
  input.value='';$('fileError').textContent=''
  try{
   const image=await loadPhoto(file)
   if(kind==='Outer'){
    outerPhoto=image;$('outside').lastElementChild.disabled=false;$('outside').value='custom';outsideChanged()
   }else if(kind==='Wall'){
    const ctx=surface(2),k=Math.max(W/image.width,H/image.height)
    ctx.drawImage(image,(W-k*image.width)/2,(H-k*image.height)/2,k*image.width,k*image.height)
    wallPhoto=ctx.canvas
    backdrops[6]?.forEach(t=>t.dispose());delete backdrops[6]
    $('wallChoice').lastElementChild.disabled=false;$('wallChoice').value=6;$('wallChoice').onchange()
   }else{
    note.image=image;$('contentMode').value='photo';contentMode()
    const k=Math.min(950/image.width,804/image.height)
    sizeNote(image.width*k+32,image.height*k+32)
   }
  }catch{
   openTab('appearance');$('fileError').textContent='无法打开此图片，请尝试 JPG、PNG 或 WebP。'
  }
 }
}
$('winter').onclick=()=>selectBackground(2)
$('blackScene').onclick=()=>selectBackground(3)
selectBackground(5)
$('darkScene').onclick=()=>selectBackground(0)
$('colorScene').onclick=()=>selectBackground(1)
$('glassStrength').oninput=()=>{
 liquid.strength.value=Number($('glassStrength').value)/100
 $('glassVal').textContent=$('glassStrength').value+'%'
 previousState=null
}
$('glassStrength').oninput()

$('view').onclick=()=>{
 notes=!notes;dirty=true
 $('view').classList.toggle('on',notes)
 $('view').title=notes?'切换到锁屏':'打开备忘录'
 if(notes&&playing){playing=false;clearInterval(timer)}
}
let pt=null,quietSince=0,started=false,finished=0
function invalidateTrace(){
 previousState=null
 $('tracing').hidden=$('renderMode').value!=='auto'
 $('traceStatus').textContent='实时预览'
}
for(const id of ['renderMode','spp','traceScale','ptFilter','stage','bounces'])$(id).onchange=invalidateTrace
function traceFrame(){
 try{
  if(!started){
   pt??=makeTrace(renderer,pad,screen,cam,tone)
   pt.start({focus:focusDistance,focal:+$('focal').value,
    stop:+$('aperture').value*($('preset').value==='custom'?1:4),ev:+$('ev').value,
    denoise:$('ptFilter').value==='on',bounces:+$('bounces').value,stage:$('stage').value==='studio',scale:+$('traceScale').value})
   started=true
  }
  const limit=+$('spp').value
  if(finished>=limit)return
  finished=pt.step()
  const message=finished===0?'编译或计算首帧…':(finished===limit?'完成':'路径追踪')+' · '+finished+' / '+limit+' spp'
  if($('traceStatus').textContent!==message)$('traceStatus').textContent=message
 }catch(error){
  renderer.setRenderTarget(null)
  $('renderMode').value='live'
  $('traceStatus').textContent='已回退到实时渲染。'+error.message
  console.error(error);capture(scene,focusDistance,0,1)
 }
}
let then=performance.now(),minute=-1,prev=-1
function frame(now){
 let dt=Math.min(.05,(now-then)/1000);then=now
 if(playing){elapsed+=dt;if(elapsed>=120){elapsed=0;song=(song+1)%3}}
 let min=Math.floor(Date.now()/60000)
 if(notes){if(dirty||minute!==min){note.draw();minute=min;dirty=false}}else if(dirty||minute!==min||prev!==Math.floor(elapsed*12)){draw();dirty=false;minute=min;prev=Math.floor(elapsed*12)}
 if(goal){let f=1-Math.exp(-dt*8);yaw+=(goal[0]-yaw)*f;pitch+=(goal[1]-pitch)*f;roll+=(goal[2]-roll)*f}
 else if(!action){yaw+=vx*dt;pitch+=vy*dt;vx*=Math.exp(-dt*6);vy*=Math.exp(-dt*6)}
 if(goal&&Math.abs(goal[0]-yaw)+Math.abs(goal[1]-pitch)+Math.abs(goal[2]-roll)<.0002){[yaw,pitch,roll]=goal;goal=null}
 if(Math.abs(vx)+Math.abs(vy)<.0002)vx=vy=0
 pitch=clamp(pitch,-1.45,1.45)
 // The mesh stays in physical units. Move the entrance pupil on the optical axis.
 const focal=Number($('focal').value)
 const unit=1/(fit*zoom)
 cam.position.z=unit*innerHeight*focal/24.93
 cam.near=Math.max(.04,cam.position.z-6)
 cam.far=cam.position.z+6
 cam.updateProjectionMatrix()
 cam.updateMatrixWorld()

 x=clamp(x,-innerWidth*.46,innerWidth*.46);y=clamp(y,-innerHeight*.43,innerHeight*.43)
 pad.position.set(x*unit,(-y+10)*unit,0);pad.scale.setScalar(1)
 pad.rotation.set(pitch,yaw,roll,'ZXY')
 pad.updateMatrixWorld(true)
 const focusMode=$('focusMode').value
 const center=cam.position.z*mmPerUnit
 let focalPlane=center
 if(focusMode==='track'&&tracked)focalPlane-=tracked.clone().applyMatrix4(pad.matrixWorld).z*mmPerUnit
 if(focusMode==='lock')focalPlane=locked
 if(focusMode==='manual')focalPlane+=Number($('focus').value)
 focusDistance=Math.max(focal+1,focalPlane)
 const readout='机身距离 '+Math.round(center)+' mm · 对焦 '+Math.round(focusDistance)+' mm'
 if($('distanceInfo').textContent!==readout)$('distanceInfo').textContent=readout
 liquid.showNote.value=notes
 liquid.origin.value.set(note.x,note.y)
 const angle=roll-2.26+.65*Math.sin(yaw)+.42*pitch+.0006*(note.x-note.y)
 liquid.keyDir.value.set(Math.cos(angle),Math.sin(angle))
 screen.material.uniforms.wall.value=notes?note.texture:tex
 let state=[notes,note.texture.version,yaw,pitch,roll,x,y,zoom,innerWidth,innerHeight,tex.version].join(',')
 const auto=$('renderMode').value==='auto'
 const busy=pointers.size>0||playing||$('editor').open
 if(state!==previousState||busy&&started){
   quietSince=now;started=false;finished=0
   if(auto)$('traceStatus').textContent='实时预览'
   pass=0;phase.value=-1
   capture(scene,focusDistance,0,1)
   if(passCount===1)pass=1
 }else if(auto&&!busy&&now-quietSince>600){
   traceFrame()
 }else if(pass<passCount){
   phase.value=pass
   capture(scene,focusDistance,pass++,passCount)
 }
 const progress=passCount>1?'静止累积 '+pass+' / '+passCount+' 帧 · 48 点景深 · GGX 金属反射':''
 const badge=$('sampling')
 badge.hidden=!auto||busy||finished>=+$('spp').value||now-quietSince<520
 if(!badge.hidden)badge.textContent=started?$('traceStatus').textContent:'正在准备路径追踪…'
 if($('progress').textContent!==progress)$('progress').textContent=progress
 previousState=state;requestAnimationFrame(frame)
}
requestAnimationFrame(frame)


