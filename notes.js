import {paragraphStyle} from './note-storage.js'
import * as T from 'three'
import {panelWidth,panelHeight,panelScale,layoutWidth,layoutHeight} from './display.js'
import {
 sheetRadius,GLASS_ICON_X,GLASS_ICON_Y,GLASS_ICON_SIZE,GLASS_DOT_DIAMETER,GLASS_DOTS,
 GLASS_BACK_ICON,GLASS_UNDO_ICON,GLASS_SHARE_ICON,GLASS_MORE_ICON,
 GLASS_DOCK_CHECK_ICON,GLASS_DOCK_PAPERCLIP_ICON,GLASS_DOCK_MARKUP_ICON,
} from './note-geometry.js'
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
// Frosted buttons sample this layer's mip chain, so keep it filtered.
contentTexture.generateMipmaps=true;contentTexture.minFilter=T.LinearMipmapLinearFilter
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
 undo:[30,[0,0,30,27],[3,"M11 1.5L1.5 10.5 11 19.5M2 10.5H20C31.2 10.5 31.2 25.5 20 25.5H14"]],
 share:[512,[80,32,352,448],[32,"M336 192h40a40 40 0 0 1 40 40v192a40 40 0 0 1-40 40H136a40 40 0 0 1-40-40V232a40 40 0 0 1 40-40h40M336 128l-80-80-80 80M256 321V48"]],
 more:[512,[48,208,416,96],"M208 256a48 48 0 1 0 96 0a48 48 0 1 0 -96 0Z","M368 256a48 48 0 1 0 96 0a48 48 0 1 0 -96 0Z","M48 256a48 48 0 1 0 96 0a48 48 0 1 0 -96 0Z"],
 moreCircle:[512,[48,48,416,416],"M230 256a26 26 0 1 0 52 0a26 26 0 1 0 -52 0Z","M320 256a26 26 0 1 0 52 0a26 26 0 1 0 -52 0Z","M140 256a26 26 0 1 0 52 0a26 26 0 1 0 -52 0Z",[32,"M448 256c0-106-86-192-192-192S64 150 64 256s86 192 192 192 192-86 192-192Z"]],
 checklist:[512,[0,0,512,456],[0,"M0 98.2a98.2 98.2 0 1 0 196.4 0a98.2 98.2 0 1 0 -196.4 0ZM36 109.9L88.6 171.2L168.1 59.9A12.6 12.6 0 0 0 147.6 45.3L86.8 130.4L55.1 93.5A12.6 12.6 0 0 1 36 109.9Z"],[38.6,"M275.3 94.7H489.2"],[38.6,"M18.7 357.7a78.9 78.9 0 1 0 157.8 0a78.9 78.9 0 1 0 -157.8 0Z"],[38.6,"M275.3 357.7H489.2"]],
 paperclip:[64,[0,0,62,69],[4.8,"M55 37L30 62C15 76 -5 55 6 42L43 6C53 -4 67 10 57 20L23 54C17 60 10 52 15 47L39 23"]],
 markup:[66,[0,0,66,66],[5.5,"M2.75 33a30.25 30.25 0 1 0 60.5 0a30.25 30.25 0 1 0 -60.5 0"],[4,"M20 60L25 36H41L46 60"],"M24.5 36L31 18Q33 14 35 18L41.5 36Z"],
 compose:[64,[0,0,64,64],[5.3,"M41 9.5H16C7 9.5 2.65 14 2.65 22.5V48C2.65 57 7 61.35 16 61.35H41C50 61.35 54.35 57 54.35 48V22"],"M21.5 42.5L24.1 35.4L53.5 6L58 10.5L28.6 39.9Z M55.3 4.2L58.5 1Q60 -0.5 61.5 1L63 2.5Q64.5 4 63 5.5L59.8 8.7Z"],
 grid:[512,[32,32,448,448],[32,"M68 48H204A20 20 0 0 1 224 68V204A20 20 0 0 1 204 224H68A20 20 0 0 1 48 204V68A20 20 0 0 1 68 48Z"],[32,"M308 48H444A20 20 0 0 1 464 68V204A20 20 0 0 1 444 224H308A20 20 0 0 1 288 204V68A20 20 0 0 1 308 48Z"],[32,"M68 288H204A20 20 0 0 1 224 308V444A20 20 0 0 1 204 464H68A20 20 0 0 1 48 444V308A20 20 0 0 1 68 288Z"],[32,"M308 288H444A20 20 0 0 1 464 308V444A20 20 0 0 1 444 464H308A20 20 0 0 1 288 444V308A20 20 0 0 1 308 288Z"]]
}
// The reference's glass-note compose glyph has a heavier stroke (5.2 px at
// 48 px box, scaled with the sheet); the Ionicons path stays identical.
glyphs.composeGlass=[64,[0,0,64,64],[6.93,glyphs.compose[2][1]],glyphs.compose[3]]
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
const statusFont='600 16px -apple-system,"SF Pro Text","Segoe UI","Microsoft YaHei",sans-serif'
const percentFont='400 16px -apple-system,"SF Pro Text","Segoe UI",sans-serif'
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
 const baseline=24.1,cy=18.3
 if(left&&(note.statusTime||note.statusDate||note.caption)){
  const {time,date}=clockParts(now)
  ctx.textAlign='left';ctx.textBaseline='alphabetic';ctx.font=statusFont
  let x=29.5
  if(note.statusTime){ctx.fillText(time,x,baseline);x+=ctx.measureText(time).width+14}
  if(note.statusDate){ctx.fillText(date,x,baseline);x+=ctx.measureText(date).width}
  if(note.caption){
   ctx.font='600 16px -apple-system,"SF Pro Text","Segoe UI","Microsoft YaHei",sans-serif'
   ctx.fillText('备忘录',x+(note.statusDate?14:0),baseline)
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
export function font(size,weight){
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
const note={caption:true,showStatus:true,statusTime:true,statusDate:true,statusFollow:true,statusClock:'09:41',statusDay:'2025-04-01',wifiIcon:true,batteryPercent:true,batteryIcon:true,batteryLevel:100,snowIcon:false,charge:false,quick:true,body:sample,blocks:[],scroll:0,maxScroll:0,scrolling:false,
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
function localWindow(note){localWindowOn(c,note)}
function localWindowOn(ctx,note){
 ctx.translate(note.x,note.y);ctx.scale(note.unit,note.unit)
}
function quickNote(note){
 localWindow(note)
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
function drawContent(note){
 const width=note.w/note.unit,height=note.h/note.unit
 const viewport=height-contentTop-79
 // Symmetric side padding in every note size / style (5.6% of the width).
 const inset=Math.round(width*.056)
 const lineWidth=contentWidth(note)
 c.save()
 c.beginPath();c.roundRect(0,0,width,height,sheetRadius(note.quick));c.clip()
 if(!note.bodyStyle&&note.body===sample&&!note.blocks.length){
  const tree=treeLayout(note,width,height)
  note.maxScroll=Math.max(0,tree.bottom-(height-79))
  note.scroll=Math.max(0,Math.min(note.scroll,note.maxScroll))
  c.translate(0,-note.scroll)
  drawTree(note,tree)
  c.restore()
  if(note.maxScroll&&note.scrolling){
   const track=height-contentTop-79,thumb=Math.max(24,track*track/tree.bottom)
   rect(width-10,contentTop+note.scroll/note.maxScroll*(track-thumb),4,thumb,2,'#ffffff70')
  }
  return
 }

 const layout=contentLayout(note,lineWidth)
 note.maxScroll=Math.max(0,layout.height-viewport)
 note.scroll=Math.max(0,Math.min(note.scroll,note.maxScroll))
 c.translate(inset,contentTop-note.scroll)
 const top=note.scroll-contentTop,bottom=note.scroll+height-contentTop
 for(const item of layout.items){
  if(item.y+item.height<top)continue
  if(item.y>bottom)break
  if(item.image){
   c.imageSmoothingQuality='high';c.drawImage(item.image,0,item.y,item.width,item.height)
  }else text(item.line,item.align==='right'?lineWidth:item.align==='center'?lineWidth/2:0,item.y+item.size,item.size,item.weight,item.align,white,lineWidth)
 }
 c.restore()
 if(note.maxScroll&&note.scrolling){
  const thumb=Math.max(24,viewport*viewport/layout.height)
  rect(width-10,contentTop+note.scroll/note.maxScroll*(viewport-thumb),4,thumb,2,'#ffffff70')
 }
}
// Sizes in the same layout points as the 60-point toolbar.
const bodySize=21,bodyLeading=32
export const typeStyles={
 body:{size:bodySize,weight:400,height:bodyLeading},
 title:{size:32,weight:700,height:45}
}
export function contentWidth(note){
 const width=note.w/note.unit
 return width-2*Math.round(width*.056)
}
export function documentBlocks(note){
 const parts=[]
 const tree=!note.bodyStyle&&note.body===sample&&!note.blocks.length
 if(note.bodyStyle){
  parts.push({text:note.body,...paragraphStyle(note.bodyStyle)})
 }else if(tree){
  parts.push({text:'⭐',kind:'title',align:'center'},{text:sample,align:'center'})
 }else if(note.body){
  const [title,...rest]=note.body.split('\n')
  parts.push({text:title,kind:'title'})
  if(rest.length)parts.push({text:rest.join('\n')})
 }
 parts.push(...note.blocks)
 if(note.recipient||note.wish){
  const align=tree?'left':'right'
  parts.push({text:'',spacer:true})
  if(note.recipient)parts.push({text:'To:  '+note.recipient,align})
  if(note.wish)parts.push({text:note.wish,align})
 }
 return parts
}
const layouts=new WeakMap()
function contentLayout(note,width){
 const cachedLayout=layouts.get(note)
 const key=[width,note.body,note.bodyStyle,note.blocks,note.recipient,note.wish]
 if(cachedLayout&&key.every((value,i)=>value===cachedLayout.key[i]))return cachedLayout
 const items=[]
 let y=8
 for(const block of documentBlocks(note)){
  if(block.image){
   const height=width*block.image.height/block.image.width
   items.push({image:block.image,y,width,height})
   y+=height+14
  }else{
   if(!block.text&&!block.spacer&&!note.bodyStyle)continue
   const {kind,align}=paragraphStyle(block)
   const {size,weight,height}=typeStyles[kind]
   c.font=font(size,weight)
   for(const line of lines(block.text,width)){
    items.push({line,y,size,weight,height,align});y+=height
   }
  }
 }
 const layout={key,items,height:y+10}
 layouts.set(note,layout)
 return layout
}
function draw(now,windows){
 for(const ctx of [inkCtx,contentCtx])ctx.clearRect(0,0,layoutWidth,layoutHeight)
 for(const win of windows)drawWindow(win,win===windows.at(-1))
 c=inkCtx
 if(windows.at(-1).quick)rect(665,1176,270,8,4,'#fffc')
 status(c,now)
 texture.needsUpdate=true;contentTexture.needsUpdate=true
}
function drawWindow(note,front){
 // Occlude both lower layers before drawing this window, including empty margins.
 for(const ctx of [inkCtx,contentCtx]){
  ctx.save();localWindowOn(ctx,note)
  ctx.beginPath();ctx.roundRect(0,0,note.w/note.unit,note.h/note.unit,sheetRadius(note.quick))
  ctx.clip();ctx.clearRect(0,0,note.w/note.unit,note.h/note.unit);ctx.restore()
 }
 c=inkCtx
 c.save();c.lineCap=c.lineJoin='round'
 if(note.quick)quickNote(note)
 else{
 c.save();localWindow(note)
 const dx=note.w/note.unit-604,dy=note.h/note.unit-764

 ;['#ff8277','#ffce66','#b4d965'].forEach((color,i)=>rect(GLASS_DOTS[i][0]-GLASS_DOT_DIAMETER/2,GLASS_DOTS[i][1]-GLASS_DOT_DIAMETER/2,GLASS_DOT_DIAMETER,GLASS_DOT_DIAMETER,GLASS_DOT_DIAMETER/2,front?color:'#ffffff50'))

 glyph('back',...GLASS_BACK_ICON)
 c.save();c.translate(dx,0)
 glyph('undo',...GLASS_UNDO_ICON,note.canUndo?white:'#ffffff99')
 glyph('share',...GLASS_SHARE_ICON)
 glyph('more',...GLASS_MORE_ICON)

 // Keep the three tool centers at the midpoints of the capsule thirds.
 c.restore();c.save();c.translate(0,dy)
 glyph('checklist',...GLASS_DOCK_CHECK_ICON)
 glyph('paperclip',...GLASS_DOCK_PAPERCLIP_ICON)
 glyph('markup',...GLASS_DOCK_MARKUP_ICON)
 c.translate(dx,0)
 glyph('composeGlass',GLASS_ICON_X,GLASS_ICON_Y,GLASS_ICON_SIZE,GLASS_ICON_SIZE)
 c.restore();c.restore()
 }
 c.restore()
 // The resize grip is drawn analytically in the composite shader (composite.glsl)
 // so it stays crisp when the panel is magnified.
 c=contentCtx
 c.save();c.lineCap=c.lineJoin='round';localWindow(note);drawContent(note);c.restore()
 c=inkCtx
}
// The sample tree keeps fixed type size at every window size: its block stays
// centred at the base width and wraps/scrolls when the sheet gets narrower or
// shorter instead of scaling down.
function treeLayout(note,width,height){
 const inset=Math.round(width*.056)
 const blockWidth=Math.min(536,width-2*inset)
 const rows=[]
 c.save();c.font=font(bodySize,500)
 for(const row of sample.split('\n'))for(const line of lines(row,blockWidth))rows.push(line)
 c.restore()
 // Keep the tree's top aligned under the toolbar when the sheet is short;
 // extra height recentres it, and overflow scrolls instead of scaling.
 const offset=Math.max(note.quick?-38:0,Math.max(0,(height-764)/2)-(note.quick?50:0))
 const lastLine=182+(rows.length-1)*bodyLeading+offset
 return {
  rows,blockWidth,cx:width/2,left:(width-blockWidth)/2,offset,lastLine,
  recipientY:lastLine+50,wishY:lastLine+50+bodyLeading,
  bottom:lastLine+50+bodyLeading+10,
 }
}
function drawTree(note,tree){
 const {rows,blockWidth,cx,left,offset,recipientY,wishY}=tree
 c.save();c.translate(cx,137+offset)
 c.shadowColor='#ffc65599';c.shadowBlur=9
 path('M0 -16L5 -6 16 -5 8 3 10 14 0 9 -10 14 -8 3 -16 -5 -5 -6Z',0,'#ffda70')
 c.shadowBlur=0
 path('M-36 -2L-31 0M-27 -11L-24 -8M-24 9L-21 7M35 -2L31 0M28 -11L25 -8M24 9L21 7',1.6)
 c.restore()
 rows.forEach((s,i)=>text(s,cx,182+i*bodyLeading+offset,bodySize,500,'center',white,blockWidth))
 if(note.recipient)text('To:  '+note.recipient,left,recipientY,bodySize,400,'left',white,blockWidth)
 text(note.wish,left,wishY,bodySize,400,'left',white,blockWidth)
}
