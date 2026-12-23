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
const note={caption:true,showStatus:true,snowIcon:true,charge:true,quick:true,body:sample,lines,x:90,y:174,w:724,h:788,texture,recipient:'署名 and 署名',wish:'圣诞愉快 (≧▽≦)',draw}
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
 for(let i=0;i<4;i++){
  c.beginPath();c.roundRect(511+(i%2)*17,42+17*Math.floor(i/2),12.5,12.5,2.5);c.lineWidth=3;c.strokeStyle=white;c.stroke()
 }
 c.beginPath();c.arc(595,57,16,0,2*Math.PI);c.stroke()
 for(let i=-1;i<=1;i++)rect(593+i*8,55,4.5,4.5,3,white)
 path('M673 44H659Q653 44 653 50V66Q653 72 659 72H676Q682 72 682 66V54M665 60L684 41M665 60L664 63 667 62',3.4)
 c.translate(0,dy)
 rect(642,705,54,54,27,'#ffffff26')
 c.beginPath();c.arc(669,732,17,0,Math.PI*2);c.strokeStyle=white;c.lineWidth=3;c.stroke()
 path('M659 745L669 720 679 745M665 734H673M667 738V746H671V738',2.6)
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
 if(note.caption)text('备忘录',30,37,24,650,'left')
 localWindow()
 const dx=note.w/note.unit-604,dy=note.h/note.unit-764

 ;['#ff8277','#ffce66','#b4d965'].forEach((color,i)=>rect(41+16*i,47,11,11,6,color))

 path('M162 39L149 52 162 65',4.8)
 c.save();c.translate(dx,0)
 if(canUndo)path('M363 41L353 50 363 59M353 50H369C386 50 386 68 371 68H366',3.6)
 path('M449 48H447Q442 48 442 53V65Q442 70 447 70H466Q471 70 471 65V53Q471 48 466 48H464M456.5 59V34M448 42L456.5 34 465 42',3.5)
 for(let i=0;i<3;i++)rect(533+i*12,48.5,7,7,3.5,white)

 c.restore();c.save();c.translate(0,dy)
 rect(42,700,13,13,6.5,white)
 path('M45.5 706.5L48 709 52 704.5',1.65,'#23262d')
 path('M62 706.5H78M62 724.5H78M54 724.5A5.5 5.5 0 1 1 43 724.5A5.5 5.5 0 1 1 54 724.5',3.2)
 path('M157 714L145 726C135 736 123 724 132 715L146 701C153 694 163 703 156 710L143 723C139 727 134 722 138 718L149 707',3.2)
 path('M247 716A15 15 0 1 1 217 716A15 15 0 1 1 247 716M225 726L228 715 232 706 236 715 239 726M228 715H236',3.1)
 c.translate(dx,0)
 path('M556 702H546Q539 702 539 709V723Q539 730 546 730H560Q567 730 567 723V714',3.4)
 path('M551 718L567 701 571 705 555 721 549 723Z',0)
 c.restore();c.translate(dx/2,dy/2);drawTree()
 }
 c.restore();status(c)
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
