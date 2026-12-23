import {makeTrace} from './trace.js'
import core from './liquid/core.glsl'
import composite from './liquid/composite.glsl'
import noteLayer,{status,darkScene} from './notes.js'
import {sheetRadius,GLASS_COMPOSE_INSET,GLASS_COMPOSE_RADIUS,GLASS_NOTE_WIDTH,GLASS_NOTE_HEIGHT} from './note-geometry.js'
import {landscape,loadPhoto} from './scenes.js'
import {makeGalaxyWallpaper} from './galaxy-wallpaper/wallpaper.js'
import {handheldMotion} from './handheld.js'
import {createVideoExport} from './video-export.js'
import {makeCameraProcessing} from './camera-processing.js'
import {videoCrop,videoPan} from './video-framing.js'
import {createNoteEditor} from './note-editor.js'
import {readLocal,writeLocal,serializeBlocks,loadBlocks} from './note-storage.js'
import {readParameters,validateParameters,encodeImage,decodeImage} from './parameter-snapshot.js'
import {GLASS_PARAMS,glassControlsHTML} from './liquid-params.js'
let notes=true
const maxWindows=16 // Matches noteRects in the shared screen shader.
let note={...geometry(noteLayer),id:'sample',body:noteLayer.body,recipient:noteLayer.recipient,
 wish:noteLayer.wish,blocks:noteLayer.blocks,maxScroll:0,scrolling:false}
import {environment,residue} from './environment.js'
import {makeCameraPass} from './optics.js'
import finish from './finish.glsl'
import {panelWidth,panelHeight,panelScale,layoutWidth as W,layoutHeight as H,activeWidthMm,activeHeightMm} from './display.js'
import * as T from 'three'
const $=id=>document.getElementById(id)
$('glassControls').innerHTML=glassControlsHTML()
for(let [id,d] of Object.entries({
 settings:'M4 6h3m4 0h9M4 12h10m4 0h2M4 18h5m4 0h7M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M13 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',camera:'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',light:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',rotate:'M6 8H2V4 M2 8a10 7 0 1 1 0 8 M12 2v20',
 move:'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3',
 flip:'M12 2v20M8 5L2 7v10l6 2zM16 5l6 2v10l-6 2z',
 view:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M3 8h18M7 12h10M7 16h7',power:'M12 2v10M6 5a9 9 0 1 0 12 0',reset:'M3 10a9 9 0 1 1 2 8M3 4v6h6',screenshot:'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',screenshotScreen:'M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM3 8h18M12 18v3M8 21h8',full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 minus:'M5 12h14',plus:'M5 12h14M12 5v14'
})) $(id).insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24"><path d="'+d+'"/></svg>')
const pi=Math.PI,clamp=T.MathUtils.clamp
function surface(scale=1){
 const a=document.createElement('canvas');a.width=W*scale;a.height=H*scale
 const ctx=a.getContext('2d');ctx.scale(scale,scale);return ctx
}
const bg=surface(2),fog=surface(),c=surface(panelScale),tex=new T.CanvasTexture(c.canvas)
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
function draw(date=new Date()){
 c.drawImage(bg.canvas,0,0,W,H)
 const d=date
 c.shadowColor="#0e123f55";c.shadowBlur=24;label(d.toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'long'}),800,166,37)
 label(d.toTimeString().slice(0,5),800,365,234,600,'center','#e8ecff')
 c.shadowBlur=0;status(c,date,{left:false})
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
const canvas=document.querySelector('canvas'),renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:true,preserveDrawingBuffer:true})
const scene=new T.Scene(),cam=new T.PerspectiveCamera(28,1,.85,120),pad=new T.Group()
cam.position.z=18;scene.add(pad)
function add(geo,mat,x=0,y=0,z=0,parent=pad){
 let m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m
}
function plate(w,h,r,d,b=0,bevelDepth=b){
 const s=typeof r==='number'?new T.Shape():r
 if(typeof r==='number'){
  const x=w/2-r,y=h/2-r
  for(let i=0;i<4;i++)s.absarc(i===0||i===3?x:-x,i<2?y:-y,r,i*pi/2,(i+1)*pi/2,false)
  s.closePath()
 }
 let g=d?new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:!!b,bevelSize:b,bevelThickness:bevelDepth,bevelSegments:5,curveSegments:14}):new T.ShapeGeometry(s,18)
 g.translate(0,0,-d/2)
 let uv=g.attributes.uv,p=g.attributes.position
 for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/w+.5,p.getY(i)/h+.5)
 return g
}
const phase={value:-1},azimuth={value:0},night={value:0},ambient={value:new T.Vector3()},tone={value:0}
const sensor=makeCameraProcessing(renderer)
const capture=makeCameraPass(renderer,cam,tone,sensor)
const power={value:1},screenBrightness={value:1.25}
let previousProjection=null
// The background is static, so cache its Gaussian blur once per scene.
function sceneTextures(image){
 const raw=surface(panelScale),soft=surface()
 raw.imageSmoothingQuality='high';raw.drawImage(image,0,0,W,H)
 blurWall(soft,image)
 return [new T.CanvasTexture(raw.canvas),new T.CanvasTexture(soft.canvas)]
}
function blurWall(soft,image){
 const radius=+$('frost').value
 soft.clearRect(0,0,W,H);soft.filter=radius?'blur('+radius+'px)':'none'
 soft.drawImage(image,0,0,W,H)
}
const backdrops=[]
const glassInput=id=>document.getElementById(id)
const glassRaw=p=>{const el=glassInput(p.id);return el.type==='checkbox'?el.checked:el.type==='color'?el.value:+el.value}
const glassUniformValue=p=>{
 const v=glassRaw(p)
 if(p.id==='glareAngle')return v*Math.PI/180
 return p.scale?v*p.scale:v
}
// Liquid Glass Studio uniforms for the button glass (names, defaults and
// scalings follow upstream src/App.tsx).
const glassUniforms={}
for(const p of GLASS_PARAMS){
 if(!p.uniform)continue
 glassUniforms[p.uniform]={value:p.uniform==='u_blurEdge'?(p.value?1:0):glassUniformValue(p)}
}
const liquid={noteCount:{value:1},noteRects:{value:Array.from({length:maxWindows},()=>new T.Vector4())},
 keyDir:{value:new T.Vector2()},transmission:{value:.06},strength:{value:.68},
 showNote:{value:true},backdrop:{value:null},frosted:{value:null},u_noteContent:{value:noteLayer.contentTexture},u_inkSize:{value:new T.Vector2(panelWidth,panelHeight)},
 u_tint:{value:new T.Vector4(1,1,1,0)},u_shadowPosition:{value:new T.Vector2(0,10)},...glassUniforms}
function syncGlassColor(){
 const hex=glassInput('tintColor').value
 liquid.u_tint.value.set(parseInt(hex.slice(1,3),16)/255,parseInt(hex.slice(3,5),16)/255,parseInt(hex.slice(5,7),16)/255,+glassInput('tintAlpha').value/100)
}
function syncGlassShadow(){
 liquid.u_shadowPosition.value.set(+glassInput('shadowPosX').value,-+glassInput('shadowPosY').value)
}
for(const p of GLASS_PARAMS){
 const el=glassInput(p.id)
 const format=()=>{const out=glassInput(p.out||p.id+'Out');if(out)out.textContent=glassRaw(p)+p.unit}
 el.oninput=()=>{
  if(p.uniform){
   const v=glassUniformValue(p)
   liquid[p.uniform].value=p.uniform==='u_blurEdge'?(v?1:0):v
  }
  if(p.id==='tintColor'||p.id==='tintAlpha')syncGlassColor()
  if(p.id==='shadowPosX'||p.id==='shadowPosY')syncGlassShadow()
  format();previousState=null
 }
 format()
}
syncGlassColor();syncGlassShadow()
function material(mode,color=0xffffff){
 return new T.ShaderMaterial({uniforms:{...liquid,phase,azimuth,albedo:{value:new T.Color(color)},night,ambient,envMap:{value:environment},wear:{value:residue},power,screenBrightness,wall:{value:tex}},vertexShader:`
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
// Apple drawing, sheets 1–2 and 4–5. Landscape with USB-C on the right.
// Keep the world unit used by the camera and saved camera positions.
const mmPerUnit=33.02,mm=1/mmPerUnit,A=281.58*mm,B=215.53*mm,D=5.125*mm,Z=D/2
const basic=color=>{const m=material(3,color);m.side=T.DoubleSide;return m}
const graphite=basic(0x292a2d),silver=basic(0x878688)
const bodyBevel=.014,bodyOffset=-.008
function housingOutline(w,h){
 // Interpolate the corner profile control locations in drawing detail Z.
 const points=[[0,14.62],[0,12.05],[.55,9.58],[1.66,7.54],
  [3.04,4.98],[4.98,3.04],[7.54,1.66],[9.58,.55],[12.05,0],[14.62,0]]
 const scale=(14.62*mm-bodyBevel)/14.62
 const shape=new T.Shape()
 const corners=[[-1,1],[1,1],[1,-1],[-1,-1]]
 corners.forEach(([sx,sy],index)=>{
  const curve=index%2?[...points].reverse():points
  const point=([x,y])=>[sx*(w/2-x*scale),sy*(h/2-y*scale)]
  if(index)shape.lineTo(...point(curve[0]));else shape.moveTo(...point(curve[0]))
  for(let i=1;i<curve.length;i+=3)shape.bezierCurveTo(...point(curve[i]),...point(curve[i+1]),...point(curve[i+2]))
 })
 shape.closePath()
 return shape
}
const bodyWidth=A-2*bodyBevel,bodyHeight=B-2*bodyBevel
const housing=plate(bodyWidth,bodyHeight,housingOutline(bodyWidth,bodyHeight),D-.044,bodyBevel)
// Replace the straight end-wall faces with panels that have actual openings.
const positions=housing.attributes.position,solidFaces=[]
let wallMinY=Infinity,wallMaxY=-Infinity,wallMinZ=Infinity,wallMaxZ=-Infinity
for(let i=0;i<positions.count;i+=3){
 const x=positions.getX(i)
 if(Math.abs(Math.abs(x)-A/2)<1e-6&&Math.abs(positions.getX(i+1)-x)<1e-6&&Math.abs(positions.getX(i+2)-x)<1e-6){
  for(let v=i;v<i+3;v++){
   wallMinY=Math.min(wallMinY,positions.getY(v));wallMaxY=Math.max(wallMaxY,positions.getY(v))
   wallMinZ=Math.min(wallMinZ,positions.getZ(v));wallMaxZ=Math.max(wallMaxZ,positions.getZ(v))
  }
 }else solidFaces.push(i,i+1,i+2)
}
housing.setIndex(solidFaces)
housing.clearGroups()
add(housing,metal,0,0,bodyOffset)
add(plate(A-.063,B-.063,.364,.012,.006),glass,0,0,Z-.012)
const screen=add(plate(activeWidthMm*mm,activeHeightMm*mm,.198,0),material(2),0,0,Z+.0004)
function disk(x,y,z,r,mat,depth=.004,parent=pad){
 let m=add(new T.CylinderGeometry(r,r,depth,64),mat,x,y,z,parent);m.rotation.x=pi/2;return m
}
function endWall(sign){
 const panel=new T.Shape()
 panel.moveTo(wallMinY,wallMinZ);panel.lineTo(wallMaxY,wallMinZ)
 panel.lineTo(wallMaxY,wallMaxZ);panel.lineTo(wallMinY,wallMaxZ);panel.closePath()
 const depth=Z-2.54*mm-bodyOffset
 function opening(y,r){
  const hole=new T.Path()
  hole.absarc(y,depth,r,0,2*pi,true);panel.holes.push(hole)
 }
 for(const direction of [-1,1])for(let i=0;i<14;i++){
  opening(direction*(B/2-(35.07+2.34*i)*mm),.80*mm)
 }
 if(sign<0)opening(0,.40*mm)
 const axes=new T.Matrix4().makeBasis(new T.Vector3(0,sign,0),new T.Vector3(0,0,1),new T.Vector3(sign,0,0))
 add(new T.ShapeGeometry(panel,16).applyMatrix4(axes),metal,sign*A/2,0,bodyOffset)
 const backing=new T.PlaneGeometry(wallMaxY-wallMinY,wallMaxZ-wallMinZ).applyMatrix4(axes)
 add(backing,dark,sign*(A/2-.48*mm),0,bodyOffset+(wallMaxZ+wallMinZ)/2)
}
endWall(-1);endWall(1)
const blue=basic(0x18213a)
const sensorY=B/2-4.71*mm,sensorZ=Z+.0006
const fromTop=distance=>-A/2+distance*mm
add(plate(8.80*mm,3.50*mm,1.75*mm,0),dark,fromTop((119.79+126.84)/2),sensorY,sensorZ)
const cameraX=fromTop(132.14)
disk(cameraX,sensorY,sensorZ,1.34*mm,dark,.001)
disk(cameraX,sensorY,sensorZ+.0007,.91*mm,blue,.001)
disk(cameraX-.20*mm,sensorY+.20*mm,sensorZ+.0014,.23*mm,basic(0x475378),.001)
for(const [position,radius] of [[140.79,1.25],[149.44,.40],[156.24,1.75]]){
 disk(fromTop(position),sensorY,sensorZ,radius*mm,dark,.001)
}
disk(fromTop(4.71),0,sensorZ,1.25*mm,dark,.001)
// Camera island defined in portrait coordinates as seen from the back.
const rear=new T.Group()
rear.rotation.order='YXZ';rear.rotation.y=pi;rear.rotation.z=-pi/2
rear.position.z=-Z;pad.add(rear)
const rearX=distance=>-B/2+distance*mm,rearY=distance=>A/2-distance*mm
const platformHeight=1.78,platformCenter=(7.55+33.44)/2
const platformOuterCenter=(4.32+35.76)/2,platformShift=(platformCenter-platformOuterCenter)*mm
function cameraPlatform(){
 const outer=(35.76-4.32)/2,face=(33.44-7.55)/2
  const shiftRate=platformShift/((outer-face)*mm)
 const edgeInset=outer-face-.12,edgeRise=platformHeight-.13
 const shoulder=new T.CubicBezierCurve(new T.Vector2(0,-.035),new T.Vector2(1.83,-.035),
  new T.Vector2(edgeInset,.69),new T.Vector2(edgeInset,edgeRise))
 const lip=new T.CubicBezierCurve(shoulder.v3,new T.Vector2(edgeInset,platformHeight-.052),
  new T.Vector2(outer-face-.052,platformHeight),new T.Vector2(outer-face,platformHeight))
 const profile=[...shoulder.getPoints(24),...lip.getPoints(6).slice(1)]
 const vertices=[],normals=[],triangles=[]
 const cornerSegments=16,ringSize=4*(cornerSegments+1)
 // Keep the near-vertical shoulder and small face fillet distinct in profile.
 for(let ring=0;ring<profile.length;ring++){
  const {x:inset,y:rise}=profile[ring]
  const half=outer-inset,radius=7.0+outer-face-inset,corner=half-radius
  const outerMix=Math.max(0,1-inset/(outer-face))
  const shiftX=-platformShift*outerMix,shiftY=platformShift*outerMix
  const before=profile[Math.max(0,ring-1)],after=profile[Math.min(profile.length-1,ring+1)]
  const slope=after.clone().sub(before).normalize()
  for(let quadrant=0;quadrant<4;quadrant++){
   const cx=quadrant===0||quadrant===3?corner:-corner,cy=quadrant<2?corner:-corner
   for(let j=0;j<=cornerSegments;j++){
    const angle=(quadrant+j/cornerSegments)*pi/2
    const sin=Math.sin(angle),cos=Math.cos(angle)
    vertices.push((cx+radius*cos)*mm+shiftX,(cy+radius*sin)*mm+shiftY,rise*mm)
    if(ring===profile.length-1)normals.push(0,0,1)
    else normals.push(slope.y*cos,slope.y*sin,slope.x+shiftRate*(sin-cos))
   }
  }
  if(ring===0)continue
  for(let i=0;i<ringSize;i++){
   const a=(ring-1)*ringSize+i,b=(ring-1)*ringSize+(i+1)%ringSize
   triangles.push(a,b,a+ringSize,b,b+ringSize,a+ringSize)
  }
 }
 const center=vertices.length/3,top=(profile.length-1)*ringSize
 vertices.push(0,0,platformHeight*mm)
 normals.push(0,0,1)
 for(let i=0;i<ringSize;i++)triangles.push(top+i,top+(i+1)%ringSize,center)
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 geometry.setIndex(triangles)
 return geometry
}
add(cameraPlatform(),metal,rearX(platformCenter),rearY(platformCenter),0,rear)
function lens(x,y,layers){
 for(const [diameter,z,m,depth] of layers)disk(rearX(x),rearY(y),z*mm,diameter*mm/2,m,depth*mm,rear)
}
lens(14.03,14.03,[[10.83,1.95,graphite,.46],[10.46,2.124,dark,.08],
 [9.80,2.142,basic(0x090a0e),.07],[3.65,2.166,basic(0x12151d),.04],
 [1.75,2.176,blue,.02],[.82,2.183,basic(0x475378),.012]])
lens(14.03,26.05,[[8.41,platformHeight+.015,basic(0x101013),.05]])
lens(26.82,11.93,[[3.60,platformHeight+.015,dark,.05],[2.65,platformHeight+.036,basic(0x15161c),.02]])
lens(26.82,20.04,[[6.70,platformHeight+.018,basic(0x85878d),.055],[5.82,platformHeight+.041,basic(0xc5c9ce),.035],
 [4.02,platformHeight+.054,basic(0xb0b0b2),.025],[2.05,platformHeight+.060,basic(0xd3d0c9),.02]])
lens(26.82,27.98,[[1.72,platformHeight+.014,dark,.045]])
for(let i=-1;i<2;i++){
 disk(i*5.27*mm,-A/2+12*mm,.002,2.13*mm,dark,.003,rear)
 disk(i*5.27*mm,-A/2+12*mm,.004,1.70*mm,silver,.003,rear)
}
const buttonSink=.16,volumeProjection=.28,powerProjection=.38
function buttonCap(width,height,projection){
 const bevel=.12,bevelDepth=.08
 return plate((width-2*bevel)*mm,(height-2*bevel)*mm,(Math.min(width,height)/2-bevel)*mm,
  (projection+buttonSink-2*bevelDepth)*mm,bevel*mm,bevelDepth*mm)
}
const volumeCap=buttonCap(10.06,2.26,volumeProjection)
for(const start of [19.33,31.39]){
 const button=add(volumeCap,metal,fromTop(start+5.03),B/2+(volumeProjection-buttonSink)*mm/2,Z-2.59*mm)
 button.rotation.x=-pi/2
}
const powerButton=add(buttonCap(2.28,12.06,powerProjection),metal,
 -A/2-(powerProjection-buttonSink)*mm/2,B/2-(13.98+6.03)*mm,Z-2.59*mm)
powerButton.rotation.y=-pi/2
function edge(x,y,w,h,m){
 let part=add(plate(w,h,Math.min(w,h)*.49,0),m,x,y,-.008)
 part.rotation.y=Math.sign(x)*pi/2
}
edge(A/2+.001,0,.099,.291,graphite)
edge(A/2+.002,0,.086,.272,dark)
edge(A/2+.003,0,.019,.195,silver)
let rail=add(plate((153.55-128.02)*mm,2.99*mm,.045,0),graphite,A/2-(153.55+128.02)*mm/2,B/2+.001,Z-2.59*mm)
rail.rotation.x=-pi/2
let sideMic=add(plate(.80*mm,.80*mm,.40*mm,0),dark,A/2-24.38*mm,B/2+.001,Z-2.55*mm)
sideMic.rotation.x=-pi/2

// The exposed strip follows the corner, then turns out across the sidewall.
const antenna=basic(0x36363b)
const seamHalfWidth=.91*mm,seamEnd=rearY(15.35),backEdge=B/2-bodyBevel
const inset=2.65*mm,turnRadius=1.25*mm,cornerRadius=13.45*mm
const turnX=-B/2+inset-turnRadius,turnY=seamEnd+turnRadius
const cornerX=-B/2+cornerRadius,cornerY=A/2-cornerRadius
const seam=new T.Path()
seam.moveTo(-backEdge,seamEnd)
seam.lineTo(turnX,seamEnd)
seam.absarc(turnX,turnY,turnRadius,-pi/2,0)
seam.lineTo(-B/2+inset,cornerY)
seam.absarc(cornerX,cornerY,cornerRadius-inset,pi,pi/2,true)
seam.lineTo(-cornerX,A/2-inset)
seam.absarc(-cornerX,cornerY,cornerRadius-inset,pi/2,0,true)
seam.lineTo(B/2-inset,turnY)
seam.absarc(-turnX,turnY,turnRadius,pi,3*pi/2)
seam.lineTo(backEdge,seamEnd)
const seamPoints=seam.getPoints(18),seamVertices=[],seamIndices=[]
for(let i=0;i<seamPoints.length;i++){
 const point=seamPoints[i]
 const tangent=seamPoints[Math.min(i+1,seamPoints.length-1)].clone().sub(seamPoints[Math.max(i-1,0)]).normalize()
 const dx=-tangent.y*seamHalfWidth,dy=tangent.x*seamHalfWidth
 seamVertices.push(point.x-dx,point.y-dy,0,point.x+dx,point.y+dy,0)
 if(i){const j=2*i;seamIndices.push(j-2,j,j-1,j-1,j,j+1)}
}
const seamFace=new T.BufferGeometry()
seamFace.setAttribute('position',new T.Float32BufferAttribute(seamVertices,3))
seamFace.setIndex(seamIndices);seamFace.computeVertexNormals()
for(const sign of [-1,1])add(seamFace,antenna,0,0,.0005,rear).scale.y=sign
function wrapSeam(xSign,ySign){
 const vertices=[],indices=[]
 function pair(x,z){
  vertices.push(xSign*x,ySign*seamEnd-seamHalfWidth,z,xSign*x,ySign*seamEnd+seamHalfWidth,z)
  const i=vertices.length/3-2
  if(i>0)indices.push(i-2,i-1,i,i,i-1,i+1)
 }
 const radius=bodyBevel+.0005
 for(let i=0;i<=5;i++){
  const angle=i*pi/10
  pair(backEdge+radius*Math.sin(angle),radius*Math.cos(angle)-bodyBevel)
 }
 for(let i=0;i<=5;i++){
  const angle=i*pi/10
  pair(backEdge+radius*Math.cos(angle),-D+.030-radius*Math.sin(angle))
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geometry.setIndex(indices);geometry.computeVertexNormals()
 add(geometry,antenna,0,0,0,rear)
}
for(const xSign of [-1,1])for(const ySign of [-1,1])wrapSeam(xSign,ySign)

// Rear emblem
const ink=material(1);ink.side=T.DoubleSide
const logo=new T.ShapePath()
logo.moveTo(0,.22);logo.bezierCurveTo(-.38,.41,-.6,.03,-.32,-.39);logo.bezierCurveTo(-.16,-.64,-.13,-.4,.09,-.49);logo.bezierCurveTo(.25,-.55,.34,-.38,.4,-.24);logo.bezierCurveTo(.21,-.15,.22,.08,.37,.17);logo.bezierCurveTo(.25,.34,.14,.28,0,.22)
let emblem=add(new T.ShapeGeometry(logo.toShapes(false)),ink,0,0,.003,rear)
let leaf=disk(.1,.392,.004,.144,ink,.004,rear);leaf.scale.z=.43;leaf.rotation.order='ZXY';leaf.rotation.z=.91
const ray=new T.Raycaster(),pointers=new Map()
const sensorHeight=24.93, referenceFocal=48
function initialDistance(){
 const fit=Math.max(10,Math.min(innerWidth*.88/8.85,(innerHeight-(innerHeight<510?104:218))/7.37))
 return mmPerUnit*innerHeight*referenceFocal/(sensorHeight*fit)
}
let referenceDistance=initialDistance(),cameraDistance=referenceDistance
let referenceFraming=false,exporting=false
const cliRender=new URLSearchParams(location.search).get('render-cli')==='1'&&location.protocol==='file:'
let videoX=0,videoY=0
let mode='rotate',yaw=-.13,pitch=-.035,roll=.083,x=0,y=0,vx=0,vy=0,action='',last,dist,dirty=true,goal=null
function resize(){
 previousProjection=null
 const quality=+$('quality').value,mm=+$('focal').value,stop=+$('aperture').value,offset=+$('focus').value,ev=+$('ev').value

 cam.far=4000
 cam.fov=2*Math.atan(sensorHeight/2/mm)*180/Math.PI
 $('mmVal').textContent=mm+' mm'
 $('fVal').textContent='ƒ/'+stop
 $('focusVal').textContent=offset===0?'0 mm':(offset<0?'向前 ':'向后 ')+Math.abs(offset)+' mm'
 $('evVal').textContent=(ev>0?'+':'')+ev+' EV'
 const pixels=innerWidth*innerHeight
 const baseQuality=Math.min(quality,3)
 const ratio=Math.min(Math.max(baseQuality,quality?devicePixelRatio:1),Math.sqrt([8300000,4200000,6800000,9600000][baseQuality]/pixels))
 passCount=quality===5?16:quality===4?4:1
 const samples=capture.configure(quality,mm,stop,offset,ev,Math.floor(innerWidth*ratio),Math.floor(innerHeight*ratio))
 $('actual').textContent=Math.floor(innerWidth*ratio)+' × '+Math.floor(innerHeight*ratio)+'  ·  '+(samples?samples+'× MSAA':'无 MSAA')+'  ·  '+ratio.toFixed(2)+'×'

 previousState=null;
 cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
 const outputRatio=Math.min(devicePixelRatio,ratio)
 const size=renderer.getSize(new T.Vector2())
 if(renderer.getPixelRatio()!==outputRatio||size.x!==innerWidth||size.y!==innerHeight){
  renderer.setPixelRatio(outputRatio);renderer.setSize(innerWidth,innerHeight)
 }
}
let previousState,passCount,pass=0;resize()
window.onresize=()=>{if(!exporting)resize()}
function cast(e){
 const ndc=new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2)
 ray.setFromCamera(ndc.multiplyScalar(1+.00225*ndc.lengthSq()),cam)
}
function hit(e){
 cast(e)
 let uv=ray.intersectObject(screen)[0]?.uv
 if(uv)return [uv.x*W,(1-uv.y)*H]
}
function dolly(distanceMm){
 referenceFraming=false
 cameraDistance=clamp(distanceMm,referenceDistance/2.5,referenceDistance/.45)
}
function worldUnitsPerPixel(){
 return 2*cameraDistance/mmPerUnit*Math.tan(T.MathUtils.degToRad(cam.fov/2))/innerHeight
}
function choose(m){mode=m;for(let k of ['rotate','move'])$(k).classList.toggle('on',m===k)}
$('rotate').onclick=()=>choose('rotate');$('move').onclick=()=>choose('move')
$('plus').onclick=()=>dolly(cameraDistance/1.1)
$('minus').onclick=()=>dolly(cameraDistance*1.1)
$('flip').onclick=()=>{goal=[Math.round(yaw/pi)*pi+pi,-.09,.04];vx=vy=0}
function reset(){aim(false);note.x=90;note.y=174;sizeNote(note.w,note.h);rememberWindows();x=y=vx=vy=0;referenceDistance=initialDistance();dolly(referenceDistance);goal=[-.13+Math.round(yaw/(2*pi))*2*pi,-.035,.083];px=480;py=706;dirty=true;choose('rotate')}
$('reset').onclick=reset
$('power').onclick=()=>{power.value=1-power.value;$('power').classList.toggle('on',!power.value);previousState=null}
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
canvas.onwheel=e=>{
 e.preventDefault()
 const target=windowAt(hit(e))
 if(!e.ctrlKey&&target?.maxScroll>0){
  if(editorBusy)return
  if(target!==note)focusWindow(target)
  scrollNote(e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?note.h:1))
  return
 }
 dolly(cameraDistance*Math.exp(e.deltaY*.001))
}
function scrollNote(delta){
 const position=clamp(note.scroll+delta,0,note.maxScroll)
 if(position!==note.scroll){note.scroll=position;dirty=true}
 if(note.maxScroll){
  note.scrolling=true;dirty=true
  const win=note
  clearTimeout(win.scrollHide);win.scrollHide=setTimeout(()=>{win.scrolling=false;dirty=true;rememberWindows()},700)
 }
}
canvas.ondblclick=e=>{
 if(e.altKey)return
 if(windowAt(hit(e))){if(!editor.open)editNote()}
 else pick(e)
}
function windowAt(p){
 if(!notes||!power.value||!p)return
 return windows.findLast(win=>{
  const r=sheetRadius(win.quick)*win.unit
  const dx=Math.max(0,Math.abs(p[0]-win.x-win.w/2)-win.w/2+r)
  const dy=Math.max(0,Math.abs(p[1]-win.y-win.h/2)-win.h/2+r)
  return dx*dx+dy*dy<=r*r
 })
}
function onNote(p){return !!windowAt(p)}
function inside(p){if(notes)return onNote(p);return power.value&&p&&p[0]>=px&&p[0]<=px+640&&p[1]>=py&&p[1]<=py+280}
let aiming=false,tracked=null,focusDistance=cameraDistance,locked=cameraDistance,reticleTimer
function updateFocus(target,mode,dt){
 if(mode==='lock'||mode==='manual'||Math.abs(target-focusDistance)<.4){
  focusDistance=target
  return
 }
 // Lens travel follows optical power: a given distance change near
 // the camera requires more travel than the same change farther away.
 const currentPower=1000/focusDistance
 const targetPower=1000/target
 const response=targetPower>currentPower?.08:.11
 const travel=(targetPower-currentPower)*-Math.expm1(-dt/response)
 focusDistance=1000/(currentPower+travel)
}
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
 sensor.resetMeter()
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
 sensor.resetMeter()
 if(mode==='lock')locked=focusDistance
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
 const target=windowAt(p)
 selected=!!target
 if(target){
  if(editorBusy){action='';return}
  if(target!==note)focusWindow(target)
  let a=p[0]-note.x,b=p[1]-note.y
  const rx=note.w-a,ry=note.h-b
  // Controls keep a fixed layout-point size at every window size. The right
  // and bottom groups follow the opposite edge, as in notes.js/composite.glsl.
  const baseW=note.quick?724:GLASS_NOTE_WIDTH,baseH=note.quick?788:GLASS_NOTE_HEIGHT
  const cornerHit=note.quick
   ?rx<48&&ry<48
   :rx<sheetRadius(false)+4&&ry<sheetRadius(false)+4&&Math.hypot(rx-GLASS_COMPOSE_INSET,ry-GLASS_COMPOSE_INSET)>GLASS_COMPOSE_RADIUS
  if(cornerHit){action='resize';last=[note.w-a,note.h-b];return}
  const ar=a-(note.w-baseW),br=b-(note.h-baseH)
  const top=b<90,bottom=br>baseH-79
  if(top&&(note.quick?a<120:a<201)){closeWindow();action=''}
  else if(top&&(note.quick?ar>484&&ar<561:ar>445)){setNotePanelOpen(true);action=''}
  else if(top&&note.quick&&ar>=561&&ar<634){openTab('camera');action=''}
  else if((top&&note.quick&&ar>634)||(bottom&&!note.quick&&ar>510)){editNote();action=''}
  else if(top&&!note.quick&&ar>366&&ar<436){void undoNote();action=''}
  else if(!top&&!bottom&&e.pointerType==='touch'&&note.maxScroll>0){action='noteScroll';last=p}
  else if(bottom&&(note.quick?ar>623:a>88&&a<162)){
   editNote()
   if(!note.quick&&editor.open)$('photoFile').click()
   action=''
  }
  else{action='note';last=[p[0]-note.x,p[1]-note.y]}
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
 if(pointers.size>1){const d=distance();dolly(cameraDistance*Math.max(1,dist)/Math.max(1,d));dist=d;return}
 if(!action||action==='pinch')return
 if(action==='resize'){
  const p=hit(e);if(p)sizeNote(Math.min(W-note.x-6,p[0]-note.x+last[0]),Math.min(H-note.y-6,p[1]-note.y+last[1]))
  return
 }
 if(action==='noteScroll'){
  const p=hit(e)
  if(p){scrollNote((last[1]-p[1])/note.unit);last=p}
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
 if(action==='move'){
  const unit=worldUnitsPerPixel()
  x=clamp(x+dx*unit,-innerWidth*.46*unit,innerWidth*.46*unit)
  y=clamp(y+dy*unit,-innerHeight*.43*unit,innerHeight*.43*unit)
 }
 else{yaw+=dx*.007;pitch+=dy*.006;vx=clamp(dx*7/dt,-4,4);vy=clamp(dy*6/dt,-3,3)}
}
canvas.onpointerup=canvas.onpointercancel=e=>{
 if(action==='note'||action==='resize')rememberWindows()
 pointers.delete(e.pointerId);if(!pointers.size){action='';if(e.timeStamp-last?.timeStamp>60)vx=vy=0}
}
const histories=new Map()
function history(id){
 if(!histories.has(id))histories.set(id,[])
 return histories.get(id)
}
let windows=[note]
function geometry({id,x,y,w,h,quick,scroll}){
 return {id,x,y,w,h,quick,scroll}
}
function noteMinWidth(quick){return quick?360:432}
function layoutWindow(doc,box){
 const quick=!!box.quick
 const w=clamp(box.w,noteMinWidth(quick),W-12),h=clamp(box.h,240,H-61)
 return {...doc,w,h,quick,x:clamp(box.x,6,W-w-6),y:clamp(box.y,55,H-h-6),
  unit:1,scroll:box.scroll??0,maxScroll:0,scrolling:false}
}
function rememberWindows(){
 if(cliRender||!noteReady)return
 try{localStorage.setItem('ipad.windows.v1',JSON.stringify(windows.map(geometry)))}
 catch{$('noteStatus').textContent='无法保存窗口布局。'}
}
function restoreWindows(){
 let saved
 try{saved=JSON.parse(localStorage.getItem('ipad.windows.v1'))}catch{return}
 if(!Array.isArray(saved)||!saved.length||saved.length>maxWindows)return
 const restored=[]
 for(const box of saved){
  const doc=documents.find(d=>d.id===box?.id)
  if(!doc||restored.some(win=>win.id===doc.id)||!['x','y','w','h','scroll'].every(k=>Number.isFinite(box[k])))return
  restored.push(layoutWindow(doc,box))
 }
 windows=restored
 focusWindow(windows.at(-1))
}
function focusWindow(win){
 windows.splice(windows.indexOf(win),1)
 windows.push(win)
 note=win;activeNote=win.id;selected=true
 $('styleSelect').value=win.quick?'quick':'glass'
 sizeNote(win.w,win.h)
 refreshDocuments()
 rememberWindows()
}
function newWindow(doc){
 const step=windows.length
 const box=geometry(note)
 if(step)box.x=step===1?(note.x<W/2?W-note.w-90:90):90+(step*137)%Math.max(1,W-note.w-96)
 if(step)box.y=step===1?note.y+92:75+(step*89)%Math.max(1,H-note.h-81)
 box.scroll=doc.scroll??0
 return layoutWindow(doc,box)
}
function openWindow(doc){
 let win=windows.find(item=>item.id===doc.id)
 if(!win){
  win=newWindow(doc)
  windows.push(win)
 }
 focusWindow(win)
 setNotesVisible(true)
}
function closeWindow(){
 if(editorBusy||!windows.length)return
 if(windows.length===1){setNotesVisible(false);return}
 windows.pop()
 focusWindow(windows.at(-1))
}
function drawWindows(date){
 let visible=windows
 if(editor.open&&draftPreview){
  visible=draftId===activeNote?[...windows.slice(0,-1),draftPreview]:[...windows,draftPreview]
 }
 liquid.noteCount.value=visible.length
 visible.forEach((win,i)=>{
  win.canUndo=!!histories.get(win.id)?.length
  liquid.noteRects.value[i].set(win.x,win.y,win.quick?-win.w:win.w,win.h)
 })
 noteLayer.draw(date,visible)
}

const fields=['body','recipient','wish']
function content(){
 const {body,bodyStyle,recipient,wish,blocks}=note
 return {body,bodyStyle,recipient,wish,blocks}
}
const sampleNote=content()
const quickSample={body:'冬日未眠 祝我们好在来年 ovo',recipient:'',wish:'',blocks:[]}
const emptyNote={body:'',bodyStyle:{kind:'body',align:'left'},recipient:'',wish:'',blocks:[]}
let documents=[{id:'sample',...sampleNote}],activeNote='sample',draftId
let editorBusy=false,draftPreview,noteReady=false
const editor=$('editor')
const noteTitle=document=>[document.body,...document.blocks.map(block=>block.text)]
 .find(text=>text?.trim())?.trim().split('\n')[0].slice(0,42)??'无标题便签'

function refreshDocuments(){
 $('noteDocuments').replaceChildren(...documents.map(doc=>new Option(noteTitle(doc),doc.id)))
 $('noteDocuments').value=activeNote??''
 $('windowCount').textContent=windows.length+' 个窗口'
 $('windowCount').title='已打开 '+windows.length+' 个窗口，最多可打开 '+maxWindows+' 个'
 $('closeWindow').textContent=windows.length>1?'关闭当前':'隐藏窗口'
 for(const id of ['editText','closeWindow','deleteNote','showNoteWindow','noteDocuments'])$(id).disabled=!activeNote||!noteReady
 $('undoNote').disabled=!activeNote||!history(activeNote).length
 $('newNote').disabled=!noteReady||windows.length>=maxWindows
}
function showDocument(doc){
 activeNote=note.id=doc.id
 const {body,bodyStyle,recipient,wish,blocks}=doc
 Object.assign(note,{body,bodyStyle,recipient,wish,blocks,scroll:doc.scroll??0})
 refreshDocuments()
 dirty=true
}
function saveDocuments(next=documents,active=activeNote){
 return writeLocal('notes',{active,documents:next.map(doc=>({...doc,blocks:serializeBlocks(doc.blocks)}))})
}
async function restoreDocuments(){
 try{
  const saved=await readLocal('notes')
  if(saved?.documents?.length===0){documents=[];clearWindows()}
  else if(saved?.documents?.length){
   documents=await Promise.all(saved.documents.map(async doc=>({...doc,blocks:await loadBlocks(doc.blocks)})))
   showDocument(documents.find(doc=>doc.id===saved.active)??documents[0])
  }else{
   const legacy=JSON.parse(localStorage.getItem('ipad.note.v1'))
   if(legacy&&fields.every(key=>typeof legacy[key]==='string')){
    documents=[{...documents[0],...legacy,blocks:[]}]
    showDocument(documents[0])
   }
  }
 }catch{$('noteStatus').textContent='无法载入本机便签。'}
 noteReady=true
}
refreshDocuments()
$('noteDocuments').onfocus=()=>{selected=!!activeNote}
$('noteDocuments').onchange=()=>{
 if(!noteReady||editorBusy){$('noteDocuments').value=activeNote;return}
 const doc=documents.find(doc=>doc.id===$('noteDocuments').value)
 if(windows.length>=maxWindows&&!windows.some(win=>win.id===doc.id)){
  $('noteStatus').textContent='已打开 16 个窗口，请先关闭一个。'
  refreshDocuments();return
 }
 openWindow(doc)
}
$('closeWindow').onclick=closeWindow
$('undoNote').onclick=undoNote
let selected=false,lastDeleted,noticeTimer
function clearWindows(){
 windows=[]
 activeNote=null
 note=layoutWindow({id:null,...emptyNote},geometry(note))
 setNotesVisible(false)
 refreshDocuments()
}
async function deleteCurrent(){
 if(!noteReady||editorBusy||editor.open||!activeNote||exporting)return
 const index=documents.findIndex(doc=>doc.id===activeNote)
 if(index<0)return
 const doc=documents[index],remaining=documents.filter(item=>item!==doc)
 const next=windows.at(-2)??remaining[Math.min(index,remaining.length-1)]
 editorBusy=true
 try{
  await saveDocuments(remaining,next?.id??null)
  lastDeleted={doc,index,win:note,history:history(doc.id)}
  histories.delete(doc.id)
  documents=remaining
  windows.pop()
  if(windows.length)focusWindow(windows.at(-1))
  else if(next)openWindow(next)
  else clearWindows()
  selected=false
  rememberWindows()
  const notice=$('deleteNotice')
  notice.querySelector('span').textContent='已删除「'+noteTitle(doc)+'」'
  notice.hidden=false
  clearTimeout(noticeTimer)
  noticeTimer=setTimeout(()=>{notice.hidden=true;lastDeleted=null},15000)
 }catch{$('noteStatus').textContent='删除失败，请重试。';setNotePanelOpen(true)}
 finally{editorBusy=false}
}
$('restoreDeleted').onclick=async()=>{
 if(!lastDeleted||editorBusy||editor.open)return
 const {doc,index,win,history:stack}=lastDeleted
 const restored=documents.slice()
 restored.splice(index,0,doc)
 editorBusy=true
 try{
  await saveDocuments(restored,doc.id)
  documents=restored
  histories.set(doc.id,stack)
  if(windows.length>=maxWindows)windows.shift()
  windows.push(win);focusWindow(win);setNotesVisible(true)
  clearTimeout(noticeTimer);lastDeleted=null;$('deleteNotice').hidden=true
 }catch{$('noteStatus').textContent='撤销删除失败，请重试。';setNotePanelOpen(true)}
 finally{editorBusy=false}
}
$('deleteNote').onclick=deleteCurrent
window.addEventListener('keydown',e=>{
 if(e.key!=='Delete'||e.repeat||e.isComposing||e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return
 if(!selected||!notes||!power.value||!$('preferences').hidden||document.querySelector('dialog[open]'))return
 if(e.target.isContentEditable||e.target.closest('input,textarea,select:not(#noteDocuments)'))return
 e.preventDefault();void deleteCurrent()
})

const richEditor=createNoteEditor({
 busy:()=>editorBusy,
 setBusy:value=>{editorBusy=value},
 onChange:doc=>{
  draftPreview=draftId===activeNote?{...note,...doc,scroll:0,scrolling:false}:newWindow({id:draftId,...doc})
  dirty=true
 }
})
editor.onclose=()=>{draftPreview=null;dirty=true}
editor.onkeydown=e=>{
 if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!e.isComposing){
  e.preventDefault()
  if(!editorBusy)editor.querySelector('button[value=save]').click()
 }
}
function editNote(create=false){
 if(!noteReady||editor.open||editorBusy)return
 if(create&&windows.length>=maxWindows){setNotePanelOpen(true);$('noteStatus').textContent='请先关闭一个窗口。';return}
 draftId=create?crypto.randomUUID():activeNote
 $('editorTitle').textContent=create?'新建便签':'编辑便签'
 setNotePanelOpen(false)
 editor.returnValue='';editor.showModal()
 richEditor.populate(create?emptyNote:content(),note)
 richEditor.focus()
}
$('editText').onclick=()=>editNote()
$('newNote').onclick=()=>editNote(true)
$('restore').onclick=()=>{
 if(editorBusy)return
 richEditor.populate(note.quick?quickSample:sampleNote,note)
 richEditor.focus()
}
editor.querySelector('form').onsubmit=async e=>{
 if(e.submitter?.value==='cancel')return
 e.preventDefault()
 if(editorBusy)return
 const original=documents.find(doc=>doc.id===draftId)
 const doc={id:draftId,...richEditor.read()}
 const next=original?documents.map(item=>item===original?doc:item):[...documents,doc]
 editorBusy=true
 try{
  await saveDocuments(next,draftId)
  documents=next
  if(original){
   const stack=history(draftId)
   stack.push({...original,scroll:note.scroll})
   if(stack.length>30)stack.shift()
   showDocument(doc)
  }else openWindow(doc)
  setNotesVisible(true);rememberWindows()
  editor.close('save')
 }catch{$('warning').textContent='无法保存到本机，编辑内容仍可修改后重试。'}
 finally{editorBusy=false}
}
editor.oncancel=e=>{if(editorBusy)e.preventDefault()}
$('editor').querySelector('[value=cancel]').onclick=e=>{if(editorBusy)e.preventDefault()}

async function undoNote(){
 if(editorBusy)return
 const historyNotes=history(activeNote)
 const doc=historyNotes.at(-1)
 if(!doc||doc.id!==activeNote)return
 const next=documents.map(item=>item.id===doc.id?doc:item)
 editorBusy=true
 try{
  await saveDocuments(next)
  documents=next;historyNotes.pop();showDocument(doc);rememberWindows()
 }catch{$('noteStatus').textContent='无法保存撤销后的便签。';setNotePanelOpen(true)}
 finally{editorBusy=false}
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
 $('sceneBackdrop').style.background=linked?'radial-gradient(ellipse at 48% 38%,'+lightColor(62)+','+lightColor(18)+' 65%,#000)':'#000'
 $('bgHint').textContent=linked?'机身外的背景随环境亮度和光源色温变化。':'已固定为纯黑，调整灯光不会改变机身外的背景。'
 if(outerURL){
  const shade=linked?clamp(1-intensity/110,0,1):0
  const tint=linked?(kelvin<6500?'#ff974320':'#839cff19'):'#0000'
  const dim='rgba(0,0,0,'+shade+')'
  $('sceneBackdrop').style.background='linear-gradient('+dim+','+dim+'),linear-gradient('+tint+','+tint+'),url("'+outerURL+'") center / cover no-repeat #000'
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
 sensor.resetMeter()
}
function applyLight(i){
 sliders.forEach((id,j)=>$(id).value=profiles[i][j]);lightChanged()
}
document.querySelectorAll('[data-light]').forEach((el,i)=>el.onclick=()=>applyLight(i))
for(const id of sliders)$(id).oninput=lightChanged
function sizeNote(w,h){
 const minW=noteMinWidth(note.quick)
 note.w=clamp(Math.round(w),minW,W-12);note.h=clamp(Math.round(h),240,H-61)
 note.x=Math.min(note.x,W-note.w-6);note.y=Math.min(note.y,H-note.h-6)
 // Resizing changes only the visible area: text, glyphs and glass buttons
 // keep their layout-point size instead of scaling with the sheet.
 note.unit=1
 $('paperW').min=minW
 $('readW').textContent=$('paperW').value=note.w
 $('readH').textContent=$('paperH').value=note.h
 dirty=true
}
$('paperW').oninput=$('paperH').oninput=()=>sizeNote(+$('paperW').value,+$('paperH').value)
function styleNote(){
 note.quick=$('styleSelect').value==='quick'
 sizeNote(note.quick?724:GLASS_NOTE_WIDTH,note.quick?788:GLASS_NOTE_HEIGHT)
}
const tabs=['appearance','camera','light','render','video','snapshot']
function openTab(tab){
 setNotePanelOpen(false)
 $('preferences').hidden=false
 $('preferences').scrollTop=0
 $('settings').classList.add('on');$('settings').setAttribute('aria-expanded','true')
 for(const id of tabs){
  $(id+'Panel').hidden=id!==tab;$(id).classList.toggle('on',id===tab)
  $(id).setAttribute('aria-expanded',String(id===tab))
 }
 $('videoCropGuide').hidden=tab!=='video'
 if(tab==='video')updateVideoRenderSummary()
 previousState=null
}
function closePanel(){
 $('preferences').hidden=true;$('settings').classList.remove('on');$('settings').setAttribute('aria-expanded','false')
 $('videoCropGuide').hidden=true
 previousState=null
}
function setNotePanelOpen(open){
 if(open)closePanel()
 $('notePanel').hidden=!open
 $('view').classList.toggle('on',open)
 $('view').setAttribute('aria-expanded',String(open))
 if(open)$('notePanel').scrollTop=0
}
for(const tab of tabs)$(tab).onclick=()=>openTab(tab)
$('settings').onclick=()=>$('preferences').hidden?openTab('appearance'):closePanel()
$('closeSettings').onclick=closePanel
window.addEventListener('keydown',e=>{
 if(e.key!=='Escape')return
 if(!$('notePanel').hidden){setNotePanelOpen(false);$('view').focus()}
 closePanel()
})
$('brand').onchange=()=>document.querySelector('header strong').hidden=!$('brand').checked
$('follow').onchange=lightChanged
const statusSwitches=['caption','showStatus','statusTime','statusDate','statusFollow','wifiIcon','batteryPercent','batteryIcon','charge','snowIcon']
function syncClockInputs(){
 const follow=$('statusFollow').checked
 $('statusClock').disabled=$('statusDay').disabled=follow
 $('clockFields').classList.toggle('disabled',follow)
}
for(const id of statusSwitches){
 noteLayer[id]=$(id).checked
 $(id).onchange=()=>{noteLayer[id]=$(id).checked;syncClockInputs();dirty=true}
}
syncClockInputs()
function clockInputChanged(){
 if(!$('statusClock').value)$('statusClock').value='09:41'
 if(!$('statusDay').value)$('statusDay').value='2025-04-01'
 noteLayer.statusClock=$('statusClock').value;noteLayer.statusDay=$('statusDay').value;dirty=true
}
$('statusClock').onchange=$('statusDay').onchange=clockInputChanged
noteLayer.statusClock=$('statusClock').value;noteLayer.statusDay=$('statusDay').value
$('batteryLevel').oninput=()=>{noteLayer.batteryLevel=+$('batteryLevel').value;$('batteryValue').textContent=noteLayer.batteryLevel+'%';dirty=true}
noteLayer.batteryLevel=+$('batteryLevel').value
$('styleSelect').onchange=()=>{styleNote();setNotesVisible(true);rememberWindows()}
$('paperW').onchange=$('paperH').onchange=rememberWindows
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
 $('renderMode').value='live';$('bounces').value='5';$('spp').value='32';$('traceScale').value='1'
 $('ptFilter').value='on';$('stage').value='empty';invalidateTrace()
 $('handheld').checked=false;$('shakeStrength').value='100';updateShakeControls()
 $('videoRatio').value='3:4';$('videoSize').value='720';$('videoDuration').value='2.6';$('videoFPS').value='24'
 videoX=videoY=0
 updateVideoSpec()
 $('videoRenderer').value='live';$('videoRenderer').onchange();$('videoSamples').value='16';$('videoCodec').value='auto';$('videoContainer').value='webm'
 $('videoStatus').textContent=''
 $('autoExposure').checked=true;$('autoWhite').checked=true;$('autoScreen').checked=false
 $('screenOutput').value='125';$('lensGlow').value=$('lensGlow').defaultValue;$('shutter').value='60';photoSettings()
 reset()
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
const galaxyBackground=7
let galaxyWallpaper
function selectBackground(i){
 $('wallChoice').value=i
 if(i===galaxyBackground){
  galaxyWallpaper??=makeGalaxyWallpaper(renderer)
  galaxyWallpaper.update(performance.now(),+$('frost').value,false)
  backdrops[i]=galaxyWallpaper.textures
 }else if(!backdrops[i]){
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
$('wallChoice').onchange=()=>{selectBackground(+$('wallChoice').value);setNotesVisible(true)}
let frostFrame
$('frost').oninput=()=>{
 liquid.u_blurRadius.value=+$('frost').value
 $('readF').textContent=$('frost').value+' px'
 previousState=null
 cancelAnimationFrame(frostFrame);frostFrame=requestAnimationFrame(()=>selectBackground(+$('wallChoice').value))
}
$('readF').textContent=$('frost').value+' px'
for(const kind of ['Outer','Wall']){
 const input=$(kind.toLowerCase()+'File')
 const error=$('fileError')
 $('pick'+kind).onclick=()=>input.click()
 input.onchange=async()=>{
  const file=input.files[0];if(!file)return
  input.value='';error.hidden=true
  try{
   const image=await loadPhoto(file)
   if(kind==='Outer'){
    outerPhoto=image;$('outside').lastElementChild.disabled=false;$('outside').value='custom';outsideChanged()
   }else{
    const ctx=surface(2),k=Math.max(W/image.width,H/image.height)
    ctx.drawImage(image,(W-k*image.width)/2,(H-k*image.height)/2,k*image.width,k*image.height)
    wallPhoto=ctx.canvas
    backdrops[6]?.forEach(t=>t.dispose());delete backdrops[6]
    $('wallChoice').querySelector('[value="6"]').disabled=false;$('wallChoice').value=6;$('wallChoice').onchange()
   }
  }catch{
   openTab('appearance')
   error.textContent='无法打开此图片，请尝试 JPG、PNG 或 WebP。'
   error.hidden=false
  }
 }
}
$('winter').onclick=()=>selectBackground(2)
$('blackScene').onclick=()=>selectBackground(3)
selectBackground(galaxyBackground)
$('darkScene').onclick=()=>selectBackground(0)
$('colorScene').onclick=()=>selectBackground(1)
function setNotesVisible(visible){
 visible=visible&&windows.length>0
 $('showNoteWindow').checked=visible
 if(notes===visible)return
 notes=visible;dirty=true
 if(notes&&playing){playing=false;clearInterval(timer)}
}
$('view').onclick=()=>setNotePanelOpen($('notePanel').hidden)
$('closeNotePanel').onclick=()=>{setNotePanelOpen(false);$('view').focus()}
$('showNoteWindow').onchange=()=>setNotesVisible($('showNoteWindow').checked)
let pt=null,quietSince=0,started=false,finished=0,tracePresented=false
function invalidateTrace(){
 previousState=null
 $('tracing').hidden=$('renderMode').value!=='auto'
 $('traceStatus').textContent='实时预览'
}
for(const id of ['renderMode','spp','traceScale','ptFilter','stage','bounces'])$(id).onchange=invalidateTrace
function startTrace(scale){
 pt??=makeTrace(renderer,pad,screen,cam,tone,sensor)
 pt.start({focus:focusDistance,focal:+$('focal').value,stop:+$('aperture').value,
  ev:+$('ev').value,denoise:$('ptFilter').value==='on',bounces:+$('bounces').value,
  stage:$('stage').value==='studio',scale,preview:capture.preview})
}
function traceFrame(){
 try{
  if(!started){
   startTrace(+$('traceScale').value)
   started=true
  }
  const limit=+$('spp').value
  if(finished>=limit&&tracePresented)return
  const result=pt.step(limit)
  finished=result.count
  tracePresented=result.presented
  const complete=finished>=limit&&tracePresented
  const message=finished===0?'编译或计算首帧…':(complete?'完成':'路径追踪')+' · '+finished+' / '+limit+' spp'
  if($('traceStatus').textContent!==message)$('traceStatus').textContent=message
 }catch(error){
  renderer.setRenderTarget(null)
  $('renderMode').value='live'
  $('traceStatus').textContent='已回退到实时渲染。'+error.message
  console.error(error);capture(scene,focusDistance,0,1)
 }
}
function photoSettings(){
 sensor.configure({autoExposure:$('autoExposure').checked,autoWhite:$('autoWhite').checked,
  glow:+$('lensGlow').value/100,shutter:+$('shutter').value})
 $('screenOutputValue').textContent=$('screenOutput').value+'%'
 $('lensGlowValue').textContent=$('lensGlow').value+'%'
 previousState=null
}
for(const id of ['autoExposure','autoWhite','autoScreen','screenOutput','lensGlow','shutter'])$(id).oninput=photoSettings
photoSettings()

const projected=(x,y)=>new T.Vector3(x,y,0).applyMatrix4(screen.matrixWorld).project(cam).multiplyScalar(.5).addScalar(.5)
function updateShutter(dt){
 const origin=projected(-4,-3),right=projected(4,-3).sub(origin),top=projected(-4,3).sub(origin)
 const transform=new T.Matrix3().set(right.x,top.x,origin.x,right.y,top.y,origin.y,0,0,1)
 const strength=sensor.shutter&&dt>0?Math.min(3,1/(sensor.shutter*Math.max(.005,dt))):0
 sensor.motionStrength.value=0
 if(previousProjection&&strength&&Math.abs(transform.determinant())>.001){
  const mapping=previousProjection.multiply(transform.clone().invert()).elements
  const delta=sensor.motion.value.elements
  for(let i=0;i<9;i++)delta[i]=(i%4===0?1:0)-mapping[i]
  if(delta.some(value=>Math.abs(value)>.000015))sensor.motionStrength.value=strength
 }
 previousProjection=transform
}

let then=performance.now(),minute=-1,prev=-1,previousSceneState=null
function frame(now,videoFrame){
 const dt=videoFrame?.dt??Math.min(.05,(now-then)/1000);then=now
 if(playing){elapsed+=dt;if(elapsed>=120){elapsed=0;song=(song+1)%3}}
 const date=videoFrame?.date??new Date()
 let min=Math.floor(date.getTime()/60000)
 if(notes){
  if(dirty||minute!==min){
   drawWindows(date);minute=min;dirty=false
  }
 }else if(dirty||minute!==min||prev!==Math.floor(elapsed*12)){draw(date);dirty=false;minute=min;prev=Math.floor(elapsed*12)}
 if(goal){let f=1-Math.exp(-dt*8);yaw+=(goal[0]-yaw)*f;pitch+=(goal[1]-pitch)*f;roll+=(goal[2]-roll)*f}
 else if(!action){yaw+=vx*dt;pitch+=vy*dt;vx*=Math.exp(-dt*6);vy*=Math.exp(-dt*6)}
 if(goal&&Math.abs(goal[0]-yaw)+Math.abs(goal[1]-pitch)+Math.abs(goal[2]-roll)<.0002){[yaw,pitch,roll]=goal;goal=null}
 if(Math.abs(vx)+Math.abs(vy)<.0002)vx=vy=0
 pitch=clamp(pitch,-1.45,1.45)
 // Dolly on the optical axis while the model keeps its world transform.
 const focal=Number($('focal').value)
 const showVideoPreview=!videoFrame&&!$('preferences').hidden&&!$('videoPanel').hidden
 const framing=videoFrame?.framing??(showVideoPreview?currentVideoCrop():null)
 if(referenceFraming)cameraDistance=mmPerUnit*focal*8.84/(sensorHeight*Math.min(1.08,cam.aspect*1.06))
 const shake=handheldMotion(videoFrame?.time??now/1000,$('handheld').checked?+$('shakeStrength').value/100:0)
 cam.position.set(shake.horizontal,shake.vertical,cameraDistance/mmPerUnit+shake.depth)
 cam.rotation.set(shake.pitch,shake.yaw,shake.roll,'YXZ')
 cam.near=Math.max(.04,cam.position.z-6)
 cam.far=cam.position.z+6
 cam.updateProjectionMatrix()
 cam.updateMatrixWorld()

 const pan=framing?videoPan(framing,worldUnitsPerPixel()*innerHeight):{x:0,y:0}
 pad.position.set(x+pan.x,-y+.16+pan.y,0)
 pad.rotation.set(pitch,yaw,roll,'ZXY')
 pad.updateMatrixWorld(true)
 updateShutter(dt)
 const brightness=+$('screenOutput').value/100
 const autoBrightness=$('autoScreen').checked?T.MathUtils.lerp(.63,1.09,clamp(ambient.value.y,0,1)):1
 const brightnessTarget=brightness*autoBrightness
 const brightnessDelta=brightnessTarget-screenBrightness.value
 screenBrightness.value=Math.abs(brightnessDelta)<.006?brightnessTarget:
  screenBrightness.value+brightnessDelta*-Math.expm1(-dt*3.6)
 if(!videoFrame)sensor.adapt(dt)
 const ae=sensor.uniforms.autoGain.value
 const backdropGain='brightness('+2**((ae+(+$('ev').value))/2.2)+')'
 if($('sceneBackdrop').style.filter!==backdropGain)$('sceneBackdrop').style.filter=backdropGain
 const gainText=(ae>=0?'+':'')+ae.toFixed(2)+' EV'
 if($('autoGainValue').textContent!==gainText)$('autoGainValue').textContent=gainText
 const focusMode=$('focusMode').value
 const center=cam.position.distanceTo(pad.position)*mmPerUnit
 const meterPosition=(tracked&&(focusMode==='track'||focusMode==='lock'))
  ?tracked.clone() :new T.Vector3(0,0,screen.position.z)
 meterPosition.applyMatrix4(pad.matrixWorld).project(cam)
 sensor.meterAt(.5+.5*meterPosition.x,.5+.5*meterPosition.y)
 let focalPlane=-pad.position.clone().applyMatrix4(cam.matrixWorldInverse).z*mmPerUnit
 if(focusMode==='track'&&tracked)focalPlane=-tracked.clone().applyMatrix4(pad.matrixWorld).applyMatrix4(cam.matrixWorldInverse).z*mmPerUnit
 if(focusMode==='lock')focalPlane=locked
 if(focusMode==='manual')focalPlane+=Number($('focus').value)
 const focusTarget=Math.max(focal+1,focalPlane)
 updateFocus(focusTarget,focusMode,dt)
 const focusing=Math.abs(focusDistance-focusTarget)>.4
 const readout='机身距离 '+Math.round(center)+' mm · 对焦 '+Math.round(focusDistance)+' mm'
 if($('distanceInfo').textContent!==readout)$('distanceInfo').textContent=readout
 const focusStatus=focusMode==='lock'?'距离已锁定':focusing?'正在对焦…':''
 if($('focusStatus').textContent!==focusStatus)$('focusStatus').textContent=focusStatus
 const distanceLabel=Math.round(center)+' mm'
 if($('cameraDistance').value!==distanceLabel)$('cameraDistance').value=distanceLabel
 liquid.showNote.value=notes
 const angle=roll-2.26+.65*Math.sin(yaw)+.42*pitch+.0006*(note.x-note.y)
 liquid.keyDir.value.set(Math.cos(angle),Math.sin(angle))
 screen.material.uniforms.wall.value=notes?noteLayer.texture:tex
 const treeVisible=notes&&power.value&&+$('wallChoice').value===galaxyBackground
 if(videoFrame){
   if(treeVisible)galaxyWallpaper.update(now,+$('frost').value,true,dt)
   phase.value=-1
   // Export is an offline render: do not stall the GPU between frames with
   // synchronous exposure readbacks. Keep the exposure reached in preview.
   if(!videoFrame.trace)capture(scene,focusDistance,0,1,false,null)
   return
 }
 if(showVideoPreview){
   phase.value=-1
   capture(scene,focusDistance,0,1,false,sensor.needsMeter(now)?now:null)
   paintVideoPreview(framing,now)
   previousState=null
   return
 }
 const sceneState=[notes,noteLayer.texture.version,noteLayer.contentTexture.version,yaw,pitch,roll,x,y,cameraDistance,focusDistance,cam.position.x,cam.position.y,cam.position.z,
  innerWidth,innerHeight,tex.version].join(',')
 const state=[sceneState,sensor.motionStrength.value>0,screenBrightness.value,ae,...sensor.uniforms.whiteBalance.value].join(',')
 const auto=$('renderMode').value==='auto'
 const busy=pointers.size>0||playing||$('editor').open
 const changed=state!==previousState||(busy&&started)
 if(sceneState!==previousSceneState||busy||previousState===null)quietSince=now
 previousSceneState=sceneState
 const treeGrowing=treeVisible&&!galaxyWallpaper.introComplete
 const holdWallpaper=auto&&!busy&&!treeGrowing&&now-quietSince>600
 const shouldTrace=holdWallpaper&&!changed
 // Accumulate paths against one OLED frame. While interacting or playing
 // the intro, the same live wallpaper feeds the OLED and glass.
 const wallpaperChanged=treeVisible&&!holdWallpaper&&galaxyWallpaper.update(now,+$('frost').value,true)
 const meter=!holdWallpaper&&sensor.needsMeter(now)?now:null
 if(changed){
   started=false;finished=0;tracePresented=false
   if(auto)$('traceStatus').textContent='实时预览'
   pass=0;phase.value=-1
   capture(scene,focusDistance,0,1,auto,meter)
   if(passCount===1)pass=1
 }else if(shouldTrace){
   traceFrame()
 }else if(wallpaperChanged){
   phase.value=-1;pass=passCount
   capture(scene,focusDistance,0,1,auto,meter)
 }else if(pass<passCount){
   phase.value=pass
   capture(scene,focusDistance,pass++,passCount)
 }else if(meter!==null){
   capture.meter(now)
 }
 const progress=passCount>1?'静止累积 '+pass+' / '+passCount+' 帧 · 48 点景深 · GGX 金属反射':''
 const badge=$('sampling')
 badge.hidden=!auto||busy||treeGrowing||(finished>=+$('spp').value&&tracePresented)||now-quietSince<520
 if(!badge.hidden)badge.textContent=started?$('traceStatus').textContent:'正在准备路径追踪…'
 if($('progress').textContent!==progress)$('progress').textContent=progress
 previousState=state
}
function animate(now){
 if(cliRender)return
 if(!exporting)frame(now)
 requestAnimationFrame(animate)
}
requestAnimationFrame(animate)

function updateShakeControls(){
 $('shakeValue').textContent=$('shakeStrength').value+'%'
 $('shakeStrength').disabled=!$('handheld').checked
 previousState=null
}
$('handheld').onchange=$('shakeStrength').oninput=updateShakeControls
updateShakeControls()
$('referenceShot').onclick=()=>{
 goal=null;vx=vy=0;choose('rotate')
 yaw=-.075;pitch=-.095;roll=.112;x=-.23;y=.56
 referenceFraming=true
 $('preset').value='48';presetChanged()
 $('handheld').checked=true;updateShakeControls()
 closePanel()
}
$('videoRenderer').onchange=()=>{
 $('videoSamplesRow').hidden=$('videoRenderer').value!=='trace'
 updateVideoRenderSummary()
}
function updateVideoRenderSummary(){
 const tracing=$('videoRenderer').value==='trace'
 const text=tracing
  ?'继承渲染页的路径深度 '+$('bounces').value+'、'+($('ptFilter').value==='on'?'开启降噪':'关闭降噪')+'、'+($('stage').value==='studio'?'摄影棚':'悬浮环境')+'。每帧采样和输出尺寸在本页设置，内部追踪上限为 480 万像素。'
  :'沿用渲染页的实时抗锯齿档位。导出单帧支持 MSAA 和最高 2× 超采样，静止预览的多帧累积仅用于预览。'
 $('videoRenderSummary').textContent=text
}
$('videoRenderer').onchange()
// Export runs as fast as the GPU and encoder allow. A rAF here would cap the
// export at the display refresh rate even when frames are ready much sooner.
// A plain task keeps timer-based shader compilation and UI events responsive;
// scheduler.yield() in a tight loop can starve those lower-priority tasks.
const yieldTask=()=>new Promise(resolve=>setTimeout(resolve,0))
function videoDimensions(){
 const [horizontal,vertical]=$('videoRatio').value.split(':').map(Number)
 const scale=+$('videoSize').value/Math.min(horizontal,vertical)
 return [Math.round(horizontal*scale/2)*2,Math.round(vertical*scale/2)*2]
}
function currentVideoCrop(){
 const [width,height]=videoDimensions()
 return videoCrop(innerWidth,innerHeight,width/height,videoX,videoY)
}
const viewfinder=$('videoPreview')
const finderContext=viewfinder.getContext('2d',{alpha:false})
let framingPointer=null
let finderFrameTime=null
function paintVideoPreview(crop,now){
 const {left,top,width,height,fullWidth,fullHeight}=crop
 const guide=$('videoCropGuide').style
 guide.left=left+'px';guide.top=top+'px';guide.width=width+'px';guide.height=height+'px'
 const slot=$('videoViewfinder')
 const scale=Math.min((slot.clientWidth-2)/width,(slot.clientHeight-2)/height)
 if(scale<=0)return
 const cssWidth=Math.round(width*scale),cssHeight=Math.round(height*scale)
 const density=Math.min(devicePixelRatio||1,2)
 const rasterWidth=Math.round(cssWidth*density),rasterHeight=Math.round(cssHeight*density)
 if(viewfinder.width!==rasterWidth||viewfinder.height!==rasterHeight){
  viewfinder.width=rasterWidth;viewfinder.height=rasterHeight
  viewfinder.style.width=cssWidth+'px';viewfinder.style.height=cssHeight+'px'
 }
 finderContext.fillStyle='#000'
 finderContext.fillRect(0,0,rasterWidth,rasterHeight)
 const sx=canvas.width/fullWidth,sy=canvas.height/fullHeight
 finderContext.drawImage(canvas,left*sx,top*sy,width*sx,height*sy,0,0,rasterWidth,rasterHeight)
 finderFrameTime=now
}
function moveVideoSubject(dx,dy){
 videoX=clamp(videoX+dx,-.7,.7)
 videoY=clamp(videoY+dy,-.7,.7)
}
viewfinder.onpointerdown=event=>{
 if(event.button!==0||framingPointer)return
 viewfinder.setPointerCapture(event.pointerId)
 framingPointer=event
}
viewfinder.onpointermove=event=>{
 if(framingPointer?.pointerId!==event.pointerId)return
 const bounds=viewfinder.getBoundingClientRect()
 moveVideoSubject((event.clientX-framingPointer.clientX)/bounds.width,(event.clientY-framingPointer.clientY)/bounds.height)
 framingPointer=event
}
viewfinder.onlostpointercapture=()=>{framingPointer=null}
viewfinder.onkeydown=event=>{
 const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}
 const direction=directions[event.key]
 if(!direction)return
 event.preventDefault()
 const step=event.shiftKey?.05:.01
 moveVideoSubject(direction[0]*step,direction[1]*step)
}
$('resetVideoPosition').onclick=()=>{videoX=videoY=0}
function updateVideoSpec(){
 const [width,height]=videoDimensions()
 $('videoSpec').textContent=width+' × '+height+' · '+$('videoFPS').value+' fps'
}
for(const id of ['videoRatio','videoSize','videoFPS'])$(id).onchange=updateVideoSpec
$('videoContainer').onchange=()=>{$('videoCodec').disabled=$('videoContainer').value==='mp4'}
updateVideoSpec()

function makeSnapshot(includeNote=true){
 const [width,height]=videoDimensions(),fps=+$('videoFPS').value
 const now=performance.now()
 return {
  format:'ipad-studio-parameters',version:1,savedAt:new Date().toISOString(),
  parameters:readParameters($),
  scene:{
   camera:{yaw,pitch,roll,x,y,cameraDistance,referenceDistance,referenceFraming,focusDistance,locked,
    tracked:tracked?.toArray()??null,mode},
   note:{...(includeNote?{...content(),blocks:serializeBlocks(note.blocks),scroll:note.scroll}:emptyNote),x:note.x,y:note.y},
   ...(includeNote&&windows.length>1?{otherNotes:windows.slice(0,-1).map(win=>{
    const {id,...box}=geometry(win)
    return {...box,body:win.body,bodyStyle:win.bodyStyle,recipient:win.recipient,wish:win.wish,blocks:serializeBlocks(win.blocks)}
   })}:{}),
   screen:{powered:!!power.value,brightness:screenBrightness.value},
   player:{px,py,song,elapsed,playing},
   cameraResponse:{autoGain:sensor.uniforms.autoGain.value,whiteBalance:sensor.uniforms.whiteBalance.value.toArray()},
   animation:{wallpaperSeconds:galaxyWallpaper?.elapsed??0,handheldSeconds:(finderFrameTime??now)/1000},
  },
  output:{width,height,fps,frames:Math.round(fps*+$('videoDuration').value),framing:currentVideoCrop()},
  images:{outside:encodeImage(outerPhoto),wallpaper:encodeImage(wallPhoto),note:null},
 }
}

$('exportSnapshot').onclick=()=>{
 try{
  const snapshot=makeSnapshot()
  const url=URL.createObjectURL(new Blob([JSON.stringify(snapshot,null,2)],{type:'application/json'}))
  const link=document.createElement('a')
  link.href=url;link.download='ipad-studio-'+Date.now()+'.json';link.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
  $('snapshotStatus').textContent='快照已生成。'
 }catch(error){$('snapshotStatus').textContent='保存失败。'+error.message}
}

function downloadScreenshot(blob,filename){
 const url=URL.createObjectURL(blob)
 const link=document.createElement('a')
 link.href=url;link.download=filename;link.click()
 setTimeout(()=>URL.revokeObjectURL(url),30000)
}
async function runScreenshot(id,label,makeImage){
 const button=$(id)
 try{
  const [image,filename]=makeImage()
  const blob=await new Promise(resolve=>image.toBlob(resolve,'image/png'))
  if(!blob)throw Error('无法生成 PNG。')
  downloadScreenshot(blob,filename)
  button.title='截图已下载';button.classList.add('on')
  setTimeout(()=>{button.title=label;button.classList.remove('on')},1400)
 }catch(error){
  button.title='截图失败：'+error.message
  console.error(error)
 }
}
function sceneScreenshot(){
 const image=document.createElement('canvas')
 image.width=canvas.width;image.height=canvas.height
 const context=image.getContext('2d')
 // The WebGL canvas is transparent around the scene; composite it over a
 // dark backdrop so the downloaded PNG is opaque and opens everywhere.
 const background=context.createRadialGradient(image.width*.48,image.height*.38,0,image.width*.48,image.height*.38,Math.max(image.width,image.height)*.72)
 background.addColorStop(0,'#272932');background.addColorStop(.63,'#101116');background.addColorStop(1,'#08090c')
 context.fillStyle=background;context.fillRect(0,0,image.width,image.height)
 context.drawImage(canvas,0,0)
 return [image,'ipad-studio-'+Date.now()+'.png']
}
let screenCapture
function screenScreenshot(){
 screenCapture??=(()=>{
  // A screen capture is display-referred, like an iOS screenshot: keep the
  // screen's own UI emission and night tint, but none of the camera/lens
  // response (focus, focal length, EV, white balance, glow or reflections).
  const supersample=2,width=panelWidth*supersample,height=panelHeight*supersample
  const rawMaterial=new T.ShaderMaterial({
   uniforms:{...liquid,wall:{value:null},night,power},
   vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:`varying vec2 st;uniform sampler2D wall;uniform float night,power;
${core}
${composite}
void main(){
 vec4 layer=texture2D(wall,st);
 vec3 light=screenRadiance(layer)*exp2(night*vec3(0.,-.39,-1.08));
 gl_FragColor=vec4(clamp(power*light,0.,1.),1.);
}`,
   depthTest:false,depthWrite:false,
  })
  const resolveMaterial=new T.ShaderMaterial({
   uniforms:{source:{value:null}},
   vertexShader:rawMaterial.vertexShader,
   fragmentShader:`varying vec2 st;uniform sampler2D source;
vec3 displayResponse(vec3 color){
 // Fixed display gamma with a soft highlight shoulder, independent of the
 // photographic exposure. This is the sRGB-like look of the screen itself.
 vec3 c=max(color,0.)*1.065;
 vec3 excess=max(c-.68,0.);
 return pow(min(c,vec3(.68))+excess/(1.+excess/.32),vec3(1./2.2));
}
void main(){gl_FragColor=vec4(displayResponse(texture2D(source,st).rgb),1.);}`,
   depthTest:false,depthWrite:false,
  })
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const rawScene=new T.Scene(),resolveScene=new T.Scene()
  const rawQuad=new T.Mesh(new T.PlaneGeometry(2,2),rawMaterial),resolveQuad=new T.Mesh(new T.PlaneGeometry(2,2),resolveMaterial)
  rawQuad.frustumCulled=false;resolveQuad.frustumCulled=false;rawScene.add(rawQuad);resolveScene.add(resolveQuad)
  const floatTarget=renderer.extensions.has('EXT_color_buffer_float')
  const rawTarget=new T.WebGLRenderTarget(width,height,{depthBuffer:false,type:floatTarget?T.HalfFloatType:T.UnsignedByteType,minFilter:T.LinearFilter,magFilter:T.LinearFilter})
  resolveMaterial.uniforms.source.value=rawTarget.texture
  const target=new T.WebGLRenderTarget(panelWidth,panelHeight,{depthBuffer:false})
  return {rawMaterial,rawScene,resolveScene,camera,rawTarget,target,pixels:new Uint8Array(panelWidth*panelHeight*4)}
 })()
 const {rawMaterial,rawScene,resolveScene,camera,rawTarget,target,pixels}=screenCapture
 rawMaterial.uniforms.wall.value=notes?noteLayer.texture:tex
 const previous=renderer.getRenderTarget()
 try{
  renderer.setRenderTarget(rawTarget);renderer.render(rawScene,camera)
  renderer.setRenderTarget(target);renderer.render(resolveScene,camera)
  renderer.readRenderTargetPixels(target,0,0,panelWidth,panelHeight,pixels)
 }finally{renderer.setRenderTarget(previous)}
 const image=document.createElement('canvas')
 image.width=panelWidth;image.height=panelHeight
 const context=image.getContext('2d'),frame=context.createImageData(panelWidth,panelHeight)
 const row=panelWidth*4
 for(let y=0;y<panelHeight;y++)frame.data.set(pixels.subarray((panelHeight-1-y)*row,(panelHeight-y)*row),y*row)
 context.putImageData(frame,0,0)
 return [image,'ipad-screen-'+Date.now()+'.png']
}
$('screenshot').onclick=()=>runScreenshot('screenshot','截图：当前画面',sceneScreenshot)
$('screenshotScreen').onclick=()=>runScreenshot('screenshotScreen','截图：iPad 屏幕内容',screenScreenshot)

function validateSnapshotState(snapshot){
 const {camera,note:noteState,screen:screenState,player,cameraResponse}=snapshot.scene??{}
 const finite=(value,keys)=>keys.every(key=>Number.isFinite(value?.[key]))
 const vector=value=>Array.isArray(value)&&value.length===3&&value.every(Number.isFinite)
 if(!finite(camera,['yaw','pitch','roll','x','y','cameraDistance','referenceDistance','focusDistance','locked'])||
  ['cameraDistance','referenceDistance','focusDistance','locked'].some(id=>camera[id]<=0||camera[id]>100000)||
  typeof camera.referenceFraming!=='boolean'||!['rotate','move'].includes(camera.mode)||
  (camera.tracked!==null&&!vector(camera.tracked))||
  !finite(noteState,['x','y'])||!fields.every(key=>typeof noteState[key]==='string')||
  !finite(screenState,['brightness'])||typeof screenState.powered!=='boolean'||
  !finite(player,['px','py','song','elapsed'])||!Number.isInteger(player.song)||player.song<0||player.song>=tracks.length||
  typeof player.playing!=='boolean'||player.elapsed<0||
  !finite(snapshot.output?.framing,['x','y'])||
  !finite(cameraResponse,['autoGain'])||!vector(cameraResponse.whiteBalance)){
  throw Error('场景状态无效。')
 }
}

async function restoreSnapshot(snapshot,{keepDocument=false}={}){
 if(snapshot?.format!=='ipad-studio-parameters'||snapshot.version!==1)throw Error('快照格式或版本不受支持。')
 const values=validateParameters($,snapshot.parameters)
 validateSnapshotState(snapshot)
 const {camera,note:noteState,screen:screenState,player,cameraResponse}=snapshot.scene
 const extra=keepDocument?[]:snapshot.scene.otherNotes??[]
 if(!Array.isArray(extra)||extra.length>=maxWindows||extra.some(win=>
   !['x','y','w','h','scroll'].every(k=>Number.isFinite(win?.[k]))||typeof win.quick!=='boolean'||
   !fields.every(k=>typeof win[k]==='string')))throw Error('便签窗口数据无效。')
 const restored=await Promise.all(extra.map(async win=>{
  const doc={id:crypto.randomUUID(),body:win.body,bodyStyle:win.bodyStyle,recipient:win.recipient,wish:win.wish,blocks:await loadBlocks(win.blocks)}
  return {doc,win:layoutWindow(doc,win)}
 }))
 const legacyPhoto=snapshot.parameters.note.contentMode==='photo'?snapshot.images?.note:null
 const [outside,wallpaper,blocks]=await Promise.all([
  decodeImage(snapshot.images?.outside??null,loadPhoto),
  decodeImage(snapshot.images?.wallpaper??null,loadPhoto),
  loadBlocks(keepDocument?undefined:legacyPhoto?[{data:legacyPhoto,alt:''}]:noteState.blocks),
 ])
 if((snapshot.parameters.display.outside==='custom'&&!outside)||
  (snapshot.parameters.display.wallChoice==='6'&&!wallpaper))throw Error('快照缺少当前使用的图片。')
 if(exporting)throw Error('请等待视频导出结束。')
 if(!keepDocument){
  const doc={id:crypto.randomUUID(),bodyStyle:noteState.bodyStyle,...Object.fromEntries(fields.map(key=>[key,noteState[key]])),blocks}
  if(snapshot.parameters.note.contentMode==='photo'){
   doc.body=doc.recipient=doc.wish=''
   if(!doc.blocks.length){
    const image=landscape('dusk')
    doc.blocks=[{image,data:encodeImage(image),alt:''}]
   }
  }
  if(Number.isFinite(noteState.scroll)&&noteState.scroll>=0)doc.scroll=noteState.scroll
  const next=[...documents,...restored.map(item=>item.doc),doc]
  if(!cliRender)await saveDocuments(next,doc.id)
  documents=next
  windows=[...restored.map(item=>item.win),note]
  showDocument(doc)
  selected=false
 }
 outerPhoto=outside;wallPhoto=wallpaper
 backdrops[6]?.forEach(texture=>texture.dispose());delete backdrops[6]
 $('outside').lastElementChild.disabled=!outside
 $('wallChoice').querySelector('[value="6"]').disabled=!wallpaper
 for(const [input,value] of values){
  if(input.type==='checkbox')input.checked=value
  else input.value=value
 }
 const noteWidth=+$('paperW').value,noteHeight=+$('paperH').value
 const noteVisible=$('showNoteWindow').checked
 styleNote()
 note.x=Math.max(6,noteState.x);note.y=Math.max(55,noteState.y)
 sizeNote(noteWidth,noteHeight);setNotesVisible(noteVisible)
 if(!keepDocument)rememberWindows()
 for(const id of statusSwitches)$(id).onchange()
 $('statusClock').onchange();$('batteryLevel').oninput()
 for(const p of GLASS_PARAMS){const el=glassInput(p.id);if(el.oninput)el.oninput()}
 selectBackground(+$('wallChoice').value)
 outsideChanged();$('envAngle').oninput();nightChanged()
 power.value=Number(screenState.powered)
 $('power').classList.toggle('on',!power.value)
 screenBrightness.value=screenState.brightness
 aim(false);goal=null;vx=vy=0
 ;({yaw,pitch,roll,x,y,cameraDistance,referenceDistance,referenceFraming,focusDistance,locked}=camera)
 tracked=camera.tracked?new T.Vector3().fromArray(camera.tracked):null
 choose(camera.mode)
 clearInterval(timer)
 ;({px,py,song,elapsed}=player)
 playing=player.playing&&!notes
 if(playing&&!cliRender)sound()
 videoX=clamp(snapshot.output.framing.x,-.7,.7);videoY=clamp(snapshot.output.framing.y,-.7,.7)
 sensor.uniforms.autoGain.value=cameraResponse.autoGain
 sensor.uniforms.whiteBalance.value.fromArray(cameraResponse.whiteBalance)
 updateVideoSpec();$('videoRenderer').onchange();$('videoContainer').onchange();updateShakeControls()
 photoSettings();presetChanged();invalidateTrace()
}

$('importSnapshot').onclick=()=>$('snapshotFile').click()
$('snapshotFile').onchange=async()=>{
 const input=$('snapshotFile'),file=input.files[0]
 if(!file)return
 input.value=''
 $('importSnapshot').disabled=true
 $('snapshotStatus').textContent='正在载入快照…'
 try{
  const snapshot=JSON.parse(await file.text())
  if(!noteReady||editorBusy)throw Error('请等待便签载入或保存完成。')
  editorBusy=true
  try{await restoreSnapshot(snapshot)}
  finally{editorBusy=false}
  $('snapshotStatus').textContent='快照已载入。'
 }catch(error){$('snapshotStatus').textContent='载入失败。'+error.message}
 finally{$('importSnapshot').disabled=false}
}
let cancelVideo=false
let videoURL
$('cancelVideo').onclick=()=>{cancelVideo=true}
$('videoProgress').addEventListener('cancel',event=>{event.preventDefault();cancelVideo=true})
async function renderVideo({framing=currentVideoCrop(),handheldSeconds,wallClock=Date.now(),range=null,container=null}={}){
 if(exporting)throw Error('视频导出正在运行。')
 const duration=$('videoDuration')
 if(!duration.checkValidity())throw Error('视频时长无效。')
 const [width,height]=videoDimensions()
 const fps=+$('videoFPS').value,full=Math.round(fps*+duration.value)
 const start=range?.start??0,end=range?.end??full,total=end-start
 const format=container??$('videoContainer').value
 const trace=$('videoRenderer').value==='trace',samples=+$('videoSamples').value
 const displayStatus=$('videoProgressText')
 const progressBar=$('videoProgressBar')
 const clock=performance.now()
 const firstShakeTime=handheldSeconds??((finderFrameTime??clock)/1000)
 const originalDistance=cameraDistance
 exporting=true;cancelVideo=false;goal=null;vx=vy=0
 previousProjection=null
 closePanel()
 progressBar.max=total;progressBar.value=0
 displayStatus.textContent='正在准备编码…'
 $('videoProgress').showModal()
 let encoder
 let autoDownloaded=false
 try{
  if(trace&&!renderer.extensions.has('EXT_color_buffer_float'))throw Error('此设备不支持浮点路径追踪。')
  encoder=await createVideoExport({width,height,fps,codec:$('videoCodec').value,format})
  renderer.setPixelRatio(1);renderer.setSize(width,height,false)
  cam.setViewOffset(framing.fullWidth,framing.fullHeight,framing.left,framing.top,framing.width,framing.height)
  sensor.uniforms.sensorCrop.value.set(
   framing.left/framing.fullWidth,1-(framing.top+framing.height)/framing.fullHeight,
   framing.width/framing.fullWidth,framing.height/framing.fullHeight)
  const quality=+$('quality').value
  const supersample=Math.min(Math.max(1,quality),2,Math.sqrt(6800000/(width*height)))
  capture.configure(quality,+$('focal').value,+$('aperture').value,+$('focus').value,+$('ev').value,
   Math.floor(width*supersample),Math.floor(height*supersample))
  for(let index=0;index<total&&!cancelVideo;index++){
   await yieldTask()
   if(cancelVideo)break
   const time=(start+index)/fps
   frame(clock+time*1000,{trace,time:firstShakeTime+time,dt:index===0?0:1/fps,framing,date:new Date(wallClock+time*1000)})
   if(trace){
    startTrace(1)
    let result
    const deadline=performance.now()+120000
    do{
     result=pt.step(samples,true)
     if(result.presented||cancelVideo)break
     if(performance.now()>deadline)throw Error('路径追踪超时，请尝试较低的输出分辨率或实时渲染。')
     displayStatus.textContent='第 '+(index+1)+' / '+total+' 帧 · '+result.count+' / '+samples+' 次采样'
     await yieldTask()
    }while(!cancelVideo)
   }
   if(cancelVideo)break
   // Encode the WebGL canvas directly. The previous path copied every frame
   // into a 2D canvas before constructing the VideoFrame, adding an avoidable
   // full-frame copy. alpha:'discard' keeps the final video opaque.
   await encoder.write(canvas,index)
   progressBar.value=index+1
   displayStatus.textContent='已渲染 '+(index+1)+' / '+total+' 帧'
  }
  if(!cancelVideo){
   const video=await encoder.finish()
   if(!cancelVideo){
    if(videoURL)URL.revokeObjectURL(videoURL)
    videoURL=URL.createObjectURL(video)
    const download=$('saveVideo')
    download.href=videoURL
    download.download='ipad-handheld-'+Date.now()+(format==='mp4'?'.mp4':'.webm')
    download.hidden=false
    if(!cliRender){
     download.click()
     autoDownloaded=true
    }
   }
  }
  const codecName=encoder.codec.startsWith('vp8')?'VP8':encoder.codec.startsWith('vp09')?'VP9':encoder.codec.startsWith('avc1')?'H.264':'当前编码器'
  $('videoStatus').textContent=cancelVideo?'已取消导出。':
   '渲染完成（'+codecName+' 编码），'+(autoDownloaded?'已自动下载。':'可以保存视频。')
 }catch(error){
  $('videoStatus').textContent='导出失败。'+error.message
  throw error
 }finally{
  encoder?.close()
  $('videoProgress').close()
  cameraDistance=originalDistance
  cam.clearViewOffset()
  sensor.uniforms.sensorCrop.value.set(0,0,1,1)
  then=performance.now();exporting=false
  photoSettings()
  resize()
  openTab('video')
  $('videoStatus').scrollIntoView({block:'nearest'})
 }
 return {width,height,fps,frames:total,codec:encoder.codec,canceled:cancelVideo}
}
$('exportVideo').onclick=()=>{
 if(!$('videoDuration').reportValidity())return
 renderVideo().catch(error=>console.error(error))
}

if(!cliRender){
 const defaults=makeSnapshot(false)
 const buttons=Array.from(document.querySelectorAll('[data-save-parameters],[data-reset-parameters]'))
 function parameterStatus(message){
  for(const status of document.querySelectorAll('[data-parameter-status]'))status.textContent=message
 }
 function enableParameterButtons(enabled){
  for(const button of buttons)button.disabled=!enabled
 }
 for(const button of buttons)button.onclick=async()=>{
  enableParameterButtons(false)
  try{
   if(button.hasAttribute('data-save-parameters')){
    if(!$('videoDuration').reportValidity())throw Error('视频时长无效。')
    rememberWindows()
    await writeLocal('parameters',makeSnapshot(false))
    parameterStatus('参数已保存，下次打开时自动载入。')
   }else{
    const reset=structuredClone(defaults)
    reset.scene.camera.cameraDistance=reset.scene.camera.referenceDistance=initialDistance()
    reset.scene.camera.focusDistance=reset.scene.camera.locked=initialDistance()
    await restoreSnapshot(reset,{keepDocument:true})
    rememberWindows()
    await writeLocal('parameters')
    parameterStatus('已恢复所有默认参数。')
   }
  }catch(error){parameterStatus(error.message||'无法保存本机参数。')}
  finally{enableParameterButtons(true)}
 }
 enableParameterButtons(false)
 $('noteDocuments').disabled=$('newNote').disabled=$('editText').disabled=true
 void Promise.all([
  restoreDocuments(),
  (async()=>{
   try{
    const saved=await readLocal('parameters')
    if(saved)await restoreSnapshot(saved,{keepDocument:true})
   }catch{parameterStatus('无法载入本机参数。')}
  })(),
 ]).finally(()=>{
  restoreWindows();selected=false;refreshDocuments()
  enableParameterButtons(true)
 })
}

if(cliRender){
 window.renderStudioSnapshot=async snapshot=>{
  await restoreSnapshot(snapshot)
  const {output,scene:state}=snapshot
  const [width,height]=videoDimensions(),fps=+$('videoFPS').value
  const crop=output.framing
  if(output.width!==width||output.height!==height||output.fps!==fps||
   output.frames!==Math.round(fps*+$('videoDuration').value)||
   crop.fullWidth!==innerWidth||crop.fullHeight!==innerHeight){
   throw Error('快照中的输出规格或取景尺寸与参数不一致。')
  }
  const framing=videoCrop(crop.fullWidth,crop.fullHeight,width/height,videoX,videoY)
  if(['left','top','width','height'].some(key=>!Number.isFinite(crop[key])||Math.abs(crop[key]-framing[key])>1e-5)){
   throw Error('快照中的裁切范围无效。')
  }
  const range=output.frameRange
  if(range!==undefined&&(!Array.isArray(range)||range.length!==2||
   !range.every(Number.isInteger)||range[0]<0||range[0]>=range[1]||range[1]>output.frames)){
   throw Error('快照中的分段帧范围无效。')
  }
  const start=range?range[0]:0,end=range?range[1]:output.frames
  const container=output.container??'webm'
  if(container!=='webm'&&container!=='mp4')throw Error('快照中的输出封装格式无效。')
  const seconds=state.animation?.wallpaperSeconds
  if(+$('wallChoice').value===galaxyBackground){
   galaxyWallpaper.seek(Number.isFinite(seconds)&&seconds>=0?seconds:3.6,performance.now(),+$('frost').value)
   // Advance the stateful wallpaper animation to the segment start so split
   // renders match a single continuous render.
   if(start>0){
    const startClock=performance.now()
    for(let i=0;i<start;i++)galaxyWallpaper.update(startClock+i*1000/fps,+$('frost').value,true,1/fps)
   }
  }
  if(start>0&&playing){
   elapsed+=start/fps
   while(elapsed>=120){elapsed-=120;song=(song+1)%3}
  }
  // Restored scene state must be drawn even though the UI animation loop is disabled.
  dirty=true
  const handheldSeconds=state.animation?.handheldSeconds
  const wallClock=Date.parse(snapshot.savedAt)
  return renderVideo({framing,
   handheldSeconds:Number.isFinite(handheldSeconds)&&handheldSeconds>=0?handheldSeconds:0,
   wallClock:Number.isFinite(wallClock)?wallClock:Date.now(),
   range:{start,end},container,
  })
 }
}
