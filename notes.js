import * as T from 'three'
import {panelWidth,panelHeight,panelScale,layoutWidth,layoutHeight} from './display.js'
const paper=document.createElement('canvas')
paper.width=panelWidth;paper.height=panelHeight
const inkCtx=paper.getContext('2d')
inkCtx.scale(panelScale,panelScale)
let c=inkCtx
const texture=new T.CanvasTexture(paper)
texture.anisotropy=8;texture.premultiplyAlpha=true
// Document ink (text, photos, drawing) lives on its own layer so buttons can be
// composited above it while the toolbar chrome stays foreground.
const contentPaper=document.createElement('canvas')
contentPaper.width=panelWidth;contentPaper.height=panelHeight
const contentCtx=contentPaper.getContext('2d')
contentCtx.scale(panelScale,panelScale)
const contentTexture=new T.CanvasTexture(contentPaper)
contentTexture.anisotropy=8;contentTexture.premultiplyAlpha=true
const white='#ffffff'
function rect(x,y,w,h,r,fill){
 c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill()
}
function text(str,x,y,size,weight=500,align='center',color=white,max=600){
 c.fillStyle=color;c.textAlign=align
 c.font=font(size,weight)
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
function font(size,weight){
 return weight+' '+size+'px -apple-system,"Segoe UI","Microsoft YaHei","Segoe UI Symbol",sans-serif'
}
function* lines(body,width){
 for(const row of body.split('\n')){
  let line=''
  for(const word of row.match(/\S+[^\S\n]*|[^\S\n]+/gu)??[]){
   if(line&&c.measureText(line+word).width>width){yield line.trimEnd();line=''}
   if(c.measureText(word).width<=width){line+=word;continue}
   for(const ch of word){
    if(line&&c.measureText(line+ch).width>width){yield line;line=''}
    line+=ch
   }
  }
  yield line
 }
}
const note={caption:false,showStatus:true,statusTime:true,statusDate:true,statusFollow:true,statusClock:'09:41',statusDay:'2025-04-01',wifiIcon:true,batteryPercent:true,batteryIcon:true,batteryLevel:100,snowIcon:false,charge:false,quick:true,body:sample,blocks:[],scroll:0,maxScroll:0,scrolling:false,
 x:90,y:174,w:724,h:788,texture,contentTexture,recipient:'署名 and 署名',wish:'圣诞愉快 (≧▽≦)',draw}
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
 glyph('markup',652,715,34,34)
 c.restore()
}
const contentTop=99
function drawContent(){
 const width=note.w/note.unit,height=note.h/note.unit
 const viewport=height-contentTop-79
 // Symmetric side padding in every note size / style (5.6% of the width).
 const inset=Math.round(width*.056)
 const lineWidth=width-2*inset
 c.save()
 c.beginPath();c.roundRect(0,0,width,height,52);c.clip()
 if(note.body===sample&&!note.blocks.length){
  note.maxScroll=note.scroll=0
  c.translate((width-604)/2,Math.max(0,(height-764)/2)-(note.quick?50:0))
  drawTree()
  c.restore()
  return
 }

 const layout=contentLayout(lineWidth)
 note.maxScroll=Math.max(0,layout.height-viewport)
 note.scroll=Math.max(0,Math.min(note.scroll,note.maxScroll))
 c.translate(inset,contentTop-note.scroll)
 const top=note.scroll-contentTop,bottom=note.scroll+height-contentTop
 for(const item of layout.items){
  if(item.y+item.height<top)continue
  if(item.y>bottom)break
  if(item.image){
   c.save();c.beginPath();c.roundRect(0,item.y,item.width,item.height,12);c.clip()
   c.imageSmoothingQuality='high';c.drawImage(item.image,0,item.y,item.width,item.height)
   c.restore()
  }else text(item.line,item.right?lineWidth:0,item.y+item.size,item.size,item.weight,item.right?'right':'left',white,lineWidth)
 }
 c.restore()
 if(note.maxScroll&&note.scrolling){
  const thumb=Math.max(24,viewport*viewport/layout.height)
  rect(width-10,contentTop+note.scroll/note.maxScroll*(viewport-thumb),4,thumb,2,'#ffffff70')
 }
}
let cachedLayout
function contentLayout(width){
 const key=[width,note.body,note.blocks,note.recipient,note.wish]
 if(cachedLayout&&key.every((value,i)=>value===cachedLayout.key[i]))return cachedLayout
 const items=[]
 let y=8
 function addText(body,title=false,right=false){
  const size=title?32:26,weight=title?700:500
  c.font=font(size,weight)
  for(const line of lines(body,width)){
   items.push({line,y,size,weight,right,height:title?42:38});y+=title?42:38
  }
 }
 for(const [i,block] of [{text:note.body},...note.blocks].entries()){
  if(block.image){
   const scale=width/block.image.width
   items.push({image:block.image,y,width:block.image.width*scale,height:block.image.height*scale})
   y+=block.image.height*scale+14
  }else if(block.text){
   if(i===0){
    const [title,...rest]=block.text.split('\n')
    addText(title,true)
    if(rest.length)addText(rest.join('\n'))
   }else addText(block.text)
  }
 }
 if(note.recipient||note.wish)y+=17
 if(note.recipient)addText('To:  '+note.recipient,false,true)
 if(note.wish)addText(note.wish,false,true)
 return cachedLayout={key,items,height:y+10}
}
function draw(now=new Date(),canUndo=false){
 c=inkCtx
 c.clearRect(0,0,layoutWidth,layoutHeight)
 c.save();c.lineCap=c.lineJoin='round'
 if(note.quick)quickNote(now)
 else{
 c.save();localWindow()
 const dx=note.w/note.unit-604,dy=note.h/note.unit-764

 ;['#ff8277','#ffce66','#b4d965'].forEach((color,i)=>rect(39.5+11*i,43.5,7,7,3.5,color))

 glyph('back',126.5,32.5,13,23)
 c.save();c.translate(dx,0)
 if(canUndo)glyph('undo',341,31.2,30,25.5)
 glyph('share',470,29,24,30)
 glyph('more',545,41,26,6)

 // Keep the three tool centers at the midpoints of the capsule thirds.
 c.restore();c.save();c.translate(0,dy)
 glyph('checklist',36,708.5,30,27)
 glyph('paperclip',112.5,708,25,28)
 glyph('markup',185.5,708.5,27,27)
 c.translate(dx,0)
 glyph('compose',549,708.5,26,26)
 c.restore();c.restore()
 }
 c.restore();status(c,now)
 c.save();c.translate(note.x+note.w,note.y+note.h);c.scale(note.unit,note.unit)
 c.lineCap='round';path('M-34 -5.5C-17 -7 -7 -17 -5.5 -34',6,'#fffffff0')
 c.restore()
 c=contentCtx
 c.clearRect(0,0,layoutWidth,layoutHeight)
 c.save();c.lineCap=c.lineJoin='round';localWindow();drawContent();c.restore()
 c=inkCtx
 texture.needsUpdate=true;contentTexture.needsUpdate=true
}
function drawTree(){
 c.save();c.translate(302,137)
 c.shadowColor='#ffc65599';c.shadowBlur=9
 path('M0 -16L5 -6 16 -5 8 3 10 14 0 9 -10 14 -8 3 -16 -5 -5 -6Z',0,'#ffda70')
 c.shadowBlur=0
 path('M-36 -2L-31 0M-27 -11L-24 -8M-24 9L-21 7M35 -2L31 0M28 -11L25 -8M24 9L21 7',1.6)
 c.restore()
 const rows=sample.split('\n')
 const lineStep=Math.min(40,356/Math.max(1,rows.length-1))
 const fontSize=Math.min(29,lineStep*.9)
 rows.forEach((s,i)=>text(s,302,182+i*lineStep,fontSize,600,'center',white,536))
 if(note.recipient)text('To:  '+note.recipient,34,574,26,500,'left',white,536)
 text(note.wish,34,612,26,500,'left',white,536)
}
