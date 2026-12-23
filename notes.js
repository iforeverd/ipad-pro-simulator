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
// Each entry: [viewBox, [x, y, w, h] visual bounds incl. stroke, ...parts]; a string part is filled, [strokeWidth, d] is stroked.
const glyphs={
 back:[512,[160,88,192,336],[48,"M328 112 184 256l144 144"]],
 undo:[256,[20,28,216,184],"M236,144a68.07,68.07,0,0,1-68,68H80a12,12,0,0,1,0-24h88a44,44,0,0,0,0-88H61l27.52,27.51a12,12,0,0,1-17,17l-48-48a12,12,0,0,1,0-17l48-48a12,12,0,1,1,17,17L61,76H168A68.08,68.08,0,0,1,236,144Z"],
 share:[512,[80,32,352,448],[32,"M336 192h40a40 40 0 0 1 40 40v192a40 40 0 0 1-40 40H136a40 40 0 0 1-40-40V232a40 40 0 0 1 40-40h40M336 128l-80-80-80 80M256 321V48"]],
 more:[512,[48,208,416,96],"M208 256a48 48 0 1 0 96 0a48 48 0 1 0 -96 0Z","M368 256a48 48 0 1 0 96 0a48 48 0 1 0 -96 0Z","M48 256a48 48 0 1 0 96 0a48 48 0 1 0 -96 0Z"],
 moreCircle:[512,[48,48,416,416],"M230 256a26 26 0 1 0 52 0a26 26 0 1 0 -52 0Z","M320 256a26 26 0 1 0 52 0a26 26 0 1 0 -52 0Z","M140 256a26 26 0 1 0 52 0a26 26 0 1 0 -52 0Z",[32,"M448 256c0-106-86-192-192-192S64 150 64 256s86 192 192 192 192-86 192-192Z"]],
 checklist:[30,[0,0,30,27],"M0 5.7a5.7 5.7 0 1 0 11.4 0a5.7 5.7 0 1 0 -11.4 0 M2.5 6l1-1 1.7 1.6 2.7-4 1.2.9-3.7 5.6Z",[2,"M1 21.3a4.7 4.7 0 1 0 9.4 0a4.7 4.7 0 1 0 -9.4 0M15.5 5.7H29M15.5 21.3H29"]],
 paperclip:[256,[28,24,188.1,212],"M212.48,136.49l-82.06,82a60,60,0,0,1-84.85-84.88l98.16-97.89a40,40,0,0,1,56.56,56.59l-.17.16-95.8,92.22a12,12,0,1,1-16.64-17.3l95.71-92.12a16,16,0,0,0-22.7-22.56L62.53,150.57a36,36,0,0,0,50.93,50.91l82.06-82a12,12,0,0,1,17,17Z"],
 markup:[27,[0,0,27,27],[2.2,"M1.1 13.5a12.4 12.4 0 1 0 24.8 0a12.4 12.4 0 1 0 -24.8 0"],[1.8,"M8 24L10.5 15H16.5L19 24"],"M10 15L12.5 7.7Q13.5 6 14.5 7.7L17 15Z"],
 compose:[26,[0,0,26,26],[2.2,"M22 8.5V19.8Q22 24.9 16.9 24.9H6.2Q1.1 24.9 1.1 19.8V9Q1.1 3.9 6.2 3.9H17"],"M8.7 17.4L10.1 14.1L22 2.2L23.9 4.1L12 16Z M22.8 1.4L23.9 .3Q24.5 -.3 25.1 .3L25.7 .9Q26.3 1.5 25.7 2.1L24.7 3.2Z"],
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
  else{c.lineWidth=p[0];c.stroke(new Path2D(p[1]))}
 }
 c.restore()
}
export function status(ctx){
 if(!note.showStatus)return
 ctx.save();ctx.translate(1485,27);ctx.lineJoin=ctx.lineCap='round'
 ctx.strokeStyle=ctx.fillStyle='#fff'
 if(note.snowIcon){
  ctx.save();ctx.lineWidth=1.85
  const spoke=new Path2D('M0 0V-9.6M-3.1 -7.4L0 -4.5 3.1 -7.4M0 -3.4L2.95 -1.7')
  for(let i=0;i<6;i++){ctx.stroke(spoke);ctx.rotate(Math.PI/3)}
  ctx.restore()
 }
 // Three solid fan segments; the innermost one closes at the tip.
 ctx.translate(27,0)
 ctx.fill(new Path2D('M-12 -4.2Q0 -14.6 12 -4.2Q12.7 -3.6 12 -2.9L10 -0.9Q9.5 -.4 8.9 -.9Q0 -8.5 -8.9 -.9Q-9.5 -.4 -10 -.9L-12 -2.9Q-12.7 -3.6 -12 -4.2Z M-7.7 0Q0 -6.6 7.7 0Q8.3 .6 7.7 1.2L5.7 3.3Q5.2 3.8 4.6 3.3Q0 -.5 -4.6 3.3Q-5.2 3.8 -5.7 3.3L-7.7 1.2Q-8.3 .6 -7.7 0Z M-3.6 4.6Q0 1.6 3.6 4.6Q4.1 5.1 3.5 5.7L.7 8.6Q0 9.2 -.7 8.6L-3.5 5.7Q-4.1 5.1 -3.6 4.6Z'))
 ctx.translate(19,-10.5)
 ctx.beginPath();ctx.roundRect(0,0,41,21,6.2)
 ctx.fillStyle='#ffffff4d';ctx.fill()
 ctx.save();ctx.clip();ctx.fillStyle=note.charge?'#39cf5a':'#fff'
 ctx.fillRect(0,0,30.34,21);ctx.restore()
 ctx.fillStyle='#ffffff88';ctx.fill(new Path2D('M42.7 7Q47.5 10.5 42.7 14Z'))
 ctx.fillStyle=note.charge?'white':'#111'
 ctx.font='700 17px Arial';ctx.textAlign='center';ctx.fillText('74',note.charge?14.7:18,16.6)
 if(note.charge){
  const bolt=new Path2D('M35.8 -.6L27.3 11.7H32L30.2 21.7 39 8.7H34.1Z')
  ctx.strokeStyle='#212322';ctx.lineWidth=2.25;ctx.stroke(bolt);ctx.fill(bolt)
 }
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
const note={caption:true,showStatus:true,snowIcon:true,charge:true,quick:true,body:sample,blocks:[],scroll:0,maxScroll:0,scrolling:false,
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
 if(note.caption)text(now.toTimeString().slice(0,5)+'   '+now.toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'short'}),30,34,17,600,'left')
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
 if(note.caption)text('备忘录',30,37,24,650,'left')
 c.save();localWindow()
 const dx=note.w/note.unit-604,dy=note.h/note.unit-764

 ;['#ff8277','#ffce66','#b4d965'].forEach((color,i)=>rect(39.5+11*i,43.5,7,7,3.5,color))

 glyph('back',126.5,32.5,13,23)
 c.save();c.translate(dx,0)
 if(canUndo)glyph('undo',341,31.2,30,25.5)
 glyph('share',470,29,24,30)
 glyph('more',545,41,26,6)

 c.restore();c.save();c.translate(0,dy)
 glyph('checklist',36,708.5,30,27)
 glyph('paperclip',112.5,708,25,28)
 glyph('markup',185.5,708.5,27,27)
 c.translate(dx,0)
 glyph('compose',549,708.5,26,26)
 c.restore();c.restore()
 }
 c.restore();status(c)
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
