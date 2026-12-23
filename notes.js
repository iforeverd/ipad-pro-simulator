import * as T from 'three'
import {panelWidth,panelHeight,panelScale,layoutWidth,layoutHeight} from './display.js'
const paper=document.createElement('canvas')
paper.width=panelWidth;paper.height=panelHeight
const c=paper.getContext('2d')
c.scale(panelScale,panelScale)
const texture=new T.CanvasTexture(paper)
texture.anisotropy=8;texture.premultiplyAlpha=true
const white='#ffffff'
function rect(x,y,w,h,r,fill){
 c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill()
}
function text(str,x,y,size,weight=500,align='center',color=white,max=600){
 c.fillStyle=color;c.textAlign=align
 c.font=weight+' '+size+'px -apple-system,"Segoe UI","Microsoft YaHei","Segoe UI Symbol",sans-serif'
 c.fillText(str,x,y,max)
}
function path(d,width=3,color=white){
 const p=new Path2D(d)
 if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke(p)}
 else{c.fillStyle=color;c.fill(p)}
}
// Toolbar glyphs: Ionicons v8.1.1 (MIT, © 2015-present Ionic) and Phosphor Icons v2.1.1 Bold (MIT, © 2023 Phosphor Icons).
// checklist, paperclip, markup and compose are vectorized from the iOS Notes reference screenshot (SF Symbols are proprietary and not embedded).
// Each entry: [viewBox, [x, y, w, h] visual bounds incl. stroke, ...parts]; a string part is filled, [strokeWidth, d] is stroked, [0, d] is even-odd filled.
const glyphs={
 back:[512,[160,88,192,336],[48,"M328 112 184 256l144 144"]],
 undo:[256,[20,28,216,184],"M236,144a68.07,68.07,0,0,1-68,68H80a12,12,0,0,1,0-24h88a44,44,0,0,0,0-88H61l27.52,27.51a12,12,0,0,1-17,17l-48-48a12,12,0,0,1,0-17l48-48a12,12,0,1,1,17,17L61,76H168A68.08,68.08,0,0,1,236,144Z"],
 share:[512,[80,32,352,448],[32,"M336 192h40a40 40 0 0 1 40 40v192a40 40 0 0 1-40 40H136a40 40 0 0 1-40-40V232a40 40 0 0 1 40-40h40M336 128l-80-80-80 80M256 321V48"]],
 more:[512,[48,208,416,96],"M208 256a48 48 0 1 0 96 0a48 48 0 1 0 -96 0Z","M368 256a48 48 0 1 0 96 0a48 48 0 1 0 -96 0Z","M48 256a48 48 0 1 0 96 0a48 48 0 1 0 -96 0Z"],
 moreCircle:[512,[48,48,416,416],"M230 256a26 26 0 1 0 52 0a26 26 0 1 0 -52 0Z","M320 256a26 26 0 1 0 52 0a26 26 0 1 0 -52 0Z","M140 256a26 26 0 1 0 52 0a26 26 0 1 0 -52 0Z",[32,"M448 256c0-106-86-192-192-192S64 150 64 256s86 192 192 192 192-86 192-192Z"]],
 checklist:[512,[0,0,512,456],[0,"M0 98.2a98.2 98.2 0 1 0 196.4 0a98.2 98.2 0 1 0 -196.4 0ZM36 109.9L88.6 171.2L168.1 59.9A12.6 12.6 0 0 0 147.6 45.3L86.8 130.4L55.1 93.5A12.6 12.6 0 0 1 36 109.9Z"],[38.6,"M275.3 94.7H489.2"],[38.6,"M18.7 357.7a78.9 78.9 0 1 0 157.8 0a78.9 78.9 0 1 0 -157.8 0Z"],[38.6,"M275.3 357.7H489.2"]],
 paperclip:[448,[0,0,400,448],[31.8,"M247.9 151.8 L106.0 293.7 L99.7 302.3 L96.4 312.5 L96.4 323.2 L99.7 333.4 L106.0 342.0 L114.6 348.3 L124.8 351.6 L135.5 351.6 L145.7 348.3 L154.3 342.0 L364.6 131.7 L377.2 114.4 L383.8 94.1 L383.8 72.7 L377.2 52.4 L364.6 35.1 L347.3 22.5 L327.0 15.9 L305.6 15.9 L285.2 22.5 L267.9 35.1 L44.7 258.3 L25.8 284.3 L15.9 314.8 L15.9 346.9 L25.8 377.4 L44.7 403.3 L70.6 422.2 L101.1 432.1 L133.2 432.1 L163.7 422.2 L189.7 403.3 L351.4 241.6"]],
 markup:[448,[0,0,448,448],[37.3,"M18.7 224a205.3 205.3 0 1 0 410.6 0a205.3 205.3 0 1 0 -410.6 0Z"],[0,"M224 119L148 249L122 414H326L300 249ZM176 266H272L295 380H153Z"]],
 compose:[512,[0,2,505,497],[41,"M315 77.8H110.3A89.8 89.8 0 0 0 20.5 167.6V388.1A89.8 89.8 0 0 0 110.3 477.9H330.7A89.8 89.8 0 0 0 420.5 388.1V144"],"M173.3 317.2L252.7 285.2L441.2 96.6A33.5 33.5 0 0 0 393.8 49.2L205.3 237.8Z",[39,"M468 38L485 21"]],
 grid:[512,[32,32,448,448],[32,"M68 48H204A20 20 0 0 1 224 68V204A20 20 0 0 1 204 224H68A20 20 0 0 1 48 204V68A20 20 0 0 1 68 48Z"],[32,"M308 48H444A20 20 0 0 1 464 68V204A20 20 0 0 1 444 224H308A20 20 0 0 1 288 204V68A20 20 0 0 1 308 48Z"],[32,"M68 288H204A20 20 0 0 1 224 308V444A20 20 0 0 1 204 464H68A20 20 0 0 1 48 444V308A20 20 0 0 1 68 288Z"],[32,"M308 288H444A20 20 0 0 1 464 308V444A20 20 0 0 1 444 464H308A20 20 0 0 1 288 444V308A20 20 0 0 1 308 288Z"]]
}
// Fit the glyph's visual bounds into the box (x, y, w, h), preserving aspect ratio and centering.
function glyph(name,x,y,w,h,color=white){
 const [vb,[bx,by,bw,bh],...parts]=glyphs[name]
 const k=Math.min(w/bw,h/bh)
 c.save();c.translate(x+(w-bw*k)/2-bx*k,y+(h-bh*k)/2-by*k);c.scale(k,k)
 c.fillStyle=c.strokeStyle=color;c.lineCap=c.lineJoin='round'
 for(const p of parts){
  if(typeof p==='string')c.fill(new Path2D(p))
  else if(p[0]===0)c.fill(new Path2D(p[1]),'evenodd')
  else{c.lineWidth=p[0];c.stroke(new Path2D(p[1]))}
 }
 c.restore()
}
const statusFont='600 17px -apple-system,"SF Pro Text","Segoe UI","Microsoft YaHei",sans-serif'
const percentFont='400 18px -apple-system,"SF Pro Text","Segoe UI",sans-serif'
const battery={w:27.5,h:15,capW:3.2,capH:6.4,gap:1.2,stroke:1.45,r:4.5,inset:1.9}
function clockParts(now){
 let hours,minutes,day
 if(note.statusFollow){
  hours=now.getHours();minutes=now.getMinutes();day=now
 }else{
  const [h,m]=(note.statusClock||'09:41').split(':')
  hours=Number(h)||0;minutes=Number(m)||0
  const [y,mo,d]=(note.statusDay||'2025-04-01').split('-').map(Number)
  day=new Date(y,mo-1,d)
 }
 return {
  time:String(hours).padStart(2,'0')+':'+String(minutes).padStart(2,'0'),
  date:(day.getMonth()+1)+'月'+day.getDate()+'日周'+'日一二三四五六'[day.getDay()],
 }
}
// iPadOS status bar glyphs, drawn from geometry to match the system icons (SF Symbols are proprietary and not embedded).
function wifiGlyph(ctx,xRight,cy){
 const cx=xRight-8.45,base=cy+4.65
 ctx.save();ctx.lineWidth=1.75;ctx.lineCap=ctx.lineJoin='round'
 for(const r of [10.05,6.7,3.3]){ctx.beginPath();ctx.arc(cx,base,r,Math.PI*1.261,Math.PI*1.739);ctx.stroke()}
 ctx.beginPath();ctx.arc(cx,base-1.15,1.4,0,Math.PI*2);ctx.fill()
 ctx.restore()
}
function batteryGlyph(ctx,xRight,cy){
 const {w,h,capW,capH,gap,stroke,r,inset}=battery
 const x=xRight-w-capW-gap,y=cy-h/2
 ctx.save()
 // cap
 ctx.fillStyle='#ffffff6e';ctx.beginPath();ctx.roundRect(x+w+gap,cy-capH/2,capW,capH,1.5);ctx.fill()
 // outline
 ctx.strokeStyle='#ffffff80';ctx.lineWidth=stroke
 ctx.beginPath();ctx.roundRect(x+stroke/2,y+stroke/2,w-stroke,h-stroke,r-stroke/2);ctx.stroke()
 // fill
 const level=Math.min(100,Math.max(0,+note.batteryLevel||0))/100
 if(level>0){
  const ix=x+inset,iy=y+inset,iw=w-inset*2,ih=h-inset*2,fw=iw*level
  ctx.fillStyle=note.charge?'#34c759':'#ffffff'
  ctx.beginPath();ctx.roundRect(ix,iy,fw,ih,Math.min(3,ih/2,fw/2));ctx.fill()
 }
 // charging bolt
 if(note.charge){
  ctx.save();ctx.translate(x+w/2,cy);ctx.fillStyle='#fff'
  ctx.fill(new Path2D('M1.8 -5.3 -2.7 .4H-.4L-1.4 5.3 3 -.9H.6Z'))
  ctx.restore()
 }
 ctx.restore()
}
function snowGlyph(ctx,x,cy){
 ctx.save();ctx.translate(x,cy);ctx.lineWidth=1.85
 const spoke=new Path2D('M0 0V-9.6M-3.1 -7.4L0 -4.5 3.1 -7.4M0 -3.4L2.95 -1.7')
 for(let i=0;i<6;i++){ctx.stroke(spoke);ctx.rotate(Math.PI/3)}
 ctx.restore()
}
export function status(ctx,now=new Date(),{left=true}={}){
 if(!note.showStatus)return
 ctx.save();ctx.strokeStyle='#fff';ctx.fillStyle='#fff';ctx.lineJoin='round';ctx.lineCap='round'
 const baseline=24.5,cy=18.3
 if(left&&(note.statusTime||note.statusDate||note.caption)){
  const {time,date}=clockParts(now)
  ctx.textAlign='left';ctx.textBaseline='alphabetic';ctx.font=statusFont
  let x=29.5
  if(note.statusTime){ctx.fillText(time,x,baseline);x+=ctx.measureText(time).width+14}
  if(note.statusDate){ctx.fillText(date,x,baseline);x+=ctx.measureText(date).width}
  if(note.caption&&!note.quick){
   ctx.font='500 15px -apple-system,"SF Pro Text","Segoe UI","Microsoft YaHei",sans-serif'
   ctx.fillText('备忘录',x+12,baseline-0.5)
  }
 }
 let x=layoutWidth-31.5
 if(note.batteryIcon){batteryGlyph(ctx,x,cy);x-=battery.w+battery.capW+battery.gap+4}
 if(note.batteryPercent){
  ctx.textAlign='right';ctx.textBaseline='alphabetic';ctx.font=percentFont
  const pct=Math.round(Math.min(100,Math.max(0,+note.batteryLevel||0)))+'%'
  ctx.fillText(pct,x,baseline);x-=ctx.measureText(pct).width+5
 }
 if(note.wifiIcon){wifiGlyph(ctx,x,cy);x-=17+10}
 if(note.snowIcon)snowGlyph(ctx,x-9.7,cy)
 ctx.restore()
}

const sample=['ovo','^ω^  •ᴗ<','(∪ω∪)(≧∀≦)','๑•ᴗ<๑ ≧▽≦๑>ᴗ•๑','( •̀ᴗ•́ ) (〃•ᴗ•〃) (๑˘ᵕ˘๑)','>ω<  ≫∪≪  ʕ•ᴗ•ʔ  >ω<  ʚ♡ɞ','(=^–ω–^=)  (〃>ω<〃)  (= >ω< =)','Merry','Christmas','toyou'].join('\n')
function lines(body){
 c.save();c.font='600 22px "Segoe UI","Microsoft YaHei","Segoe UI Symbol",sans-serif'
 const wrapped=[]
 for(const row of body.split('\n')){
   let line=''
   for(const ch of row){
    if(c.measureText(line+ch).width>534){wrapped.push(line);line=''}
    line+=ch
   }
   wrapped.push(line)
 }
 c.restore();return wrapped
}
const note={caption:false,showStatus:true,statusTime:true,statusDate:true,statusFollow:true,statusClock:'09:41',statusDay:'2025-04-01',wifiIcon:true,batteryPercent:true,batteryIcon:true,batteryLevel:100,snowIcon:false,charge:false,quick:true,body:sample,lines,x:90,y:174,w:724,h:788,texture,recipient:'署名 and 署名',wish:'圣诞愉快 (≧▽≦)',draw}
export default note
function background(){
 c.save();c.lineCap=c.lineJoin='round'
 c.fillStyle='#010102';c.fillRect(0,0,layoutWidth,layoutHeight)
 const lines=['float glow = mix(light, 1.0, fade);','    vec3 pos = position.xyz;','  float angle = time * 0.08;','  vec2 uv = vUv - 0.5;','    float depth = length(uv);','  return smoothstep(0.2, 0.0, depth);','vec3 color = vec3(0.95, 0.87, 0.62);']
 c.save();c.font='14px Consolas,monospace'
 for(let j=0;j<53;j++)for(let i=0;i<2;i++){
  c.fillStyle=j%8===0?'#89684660':'#9497ab48'
  c.globalAlpha=(.44+.52*Math.sin(j*.24+i)**2)*(1-i*.56)
  c.fillText(lines[(j*3+i)%lines.length],-35+i*442+12*(j%5),110+j*20)
 }
 c.restore()
 c.restore()
 const source=document.createElement('canvas')
 source.width=paper.width;source.height=paper.height
 source.getContext('2d').drawImage(paper,0,0)
 return source
}
export const darkScene=background()
function localWindow(){
 c.translate(note.x,note.y);c.scale(note.unit,note.unit)
}
function quickNote(now){
 rect(665,1176,270,8,4,'#fffc')
 localWindow()
 const dx=note.w/note.unit-724,dy=note.h/note.unit-788
 rect(337+dx/2,14,50,6,3,'#ffffff61')
 text('完成',25,67,26,600,'left')
 c.save();c.translate(dx,0)
 glyph('grid',509.5,40,32.5,32.5)
 glyph('moreCircle',577.5,39.5,35,35)
 glyph('compose',652,40,33,33)
 c.translate(0,dy)
 rect(642,705,54,54,27,'#ffffff26')
 glyph('markup',652,715,34,34)
 c.restore();c.translate(dx/2,dy/2)
 const tree=note.body===sample
 if(tree){
 c.save();c.translate(60,67);drawTree();c.restore()
 }else{
 const rows=note.lines(note.body)
 rows.forEach((row,i)=>text(row,26,i===0?137:144+i*34,i===0?32:23,i===0?700:450,'left',white,672))
 const signature=Math.min(637,205+rows.length*34)
 if(note.recipient)text('To:  '+note.recipient,635,signature,23,550,'right',white,600)
 text(note.wish,635,signature+39,23,450,'right',white,650)
 }
}
function photo(){
 const {image,w,h,unit}=note
 const inset=16*unit,radius=36*unit
 c.save();c.translate(note.x,note.y)
 c.beginPath();c.roundRect(inset,inset,w-2*inset,h-2*inset,radius);c.clip()
 const k=(note.fit==='cover'?Math.max:Math.min)((w-2*inset)/image.width,(h-2*inset)/image.height)
 const pw=image.width*k,ph=image.height*k
 c.beginPath();c.roundRect((w-pw)/2,(h-ph)/2,pw,ph,radius);c.clip()
 c.imageSmoothingQuality='high';c.drawImage(image,(w-pw)/2,(h-ph)/2,pw,ph)
 c.restore()
}
function draw(now=new Date(),canUndo=false){
 c.clearRect(0,0,layoutWidth,layoutHeight)
 c.save();c.lineCap=c.lineJoin='round'
 if(note.photo)photo()
 else if(note.quick)quickNote(now)
 else{
 localWindow()
 const dx=note.w/note.unit-604,dy=note.h/note.unit-764

 ;['#ff8277','#ffce66','#b4d965'].forEach((color,i)=>rect(41+16*i,47,11,11,6,color))

 glyph('back',148,39,15,26)
 c.save();c.translate(dx,0)
 if(canUndo)glyph('undo',352,35,35,30)
 glyph('share',442,34,29,36)
 glyph('more',533,47.5,37,9)

 // Positions/sizes follow the reference toolbar: icon centers at capsule thirds (17..275, h 66) and 43% of capsule height.
 c.restore();c.save();c.translate(0,dy)
 glyph('checklist',45,701.9,31.7,28.2)
 glyph('paperclip',135.2,701,26.8,30)
 glyph('markup',219.7,701.7,28.6,28.6)
 c.translate(dx,0)
 glyph('compose',541,701.7,27.3,26.5)
 c.restore();c.translate(dx/2,dy/2);drawTree()
 }
 c.restore();status(c,now)
 c.save();c.translate(note.x+note.w,note.y+note.h);c.scale(note.unit,note.unit)
 c.lineCap='round';path('M-34 -8C-21 -11 -11 -21 -8 -34',5,'#fffffff0')
 c.restore();texture.needsUpdate=true
}
function drawTree(){
 c.save();c.translate(302,137)
 c.shadowColor='#ffc65599';c.shadowBlur=9
 path('M0 -16L5 -6 16 -5 8 3 10 14 0 9 -10 14 -8 3 -16 -5 -5 -6Z',0,'#ffda70')
 c.shadowBlur=0
 path('M-36 -2L-31 0M-27 -11L-24 -8M-24 9L-21 7M35 -2L31 0M28 -11L25 -8M24 9L21 7',1.6)
 c.restore()
 const rows=note.lines(note.body)
 const lineStep=Math.min(37,356/Math.max(1,rows.length-1))
 const fontSize=Math.min(27,lineStep*.92)
 rows.forEach((s,i)=>text(s,302,182+i*lineStep,fontSize,600,'center',white,536))
 if(note.recipient)text('To:  '+note.recipient,34,574,25,550,'left',white,536)
 text(note.wish,83,612,25,550,'left',white,490)
}
