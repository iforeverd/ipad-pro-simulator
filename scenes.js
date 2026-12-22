const cache={}
export function landscape(kind){
 if(cache[kind])return cache[kind]
 const canvas=document.createElement('canvas')
 canvas.width=2000;canvas.height=1500
 const c=canvas.getContext('2d')
 let seed=139
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const city=kind==='city'
 const sky=c.createLinearGradient(0,0,0,1080)
 const colors=city?['#050812','#111936','#323853','#966057']:['#102445','#534478','#dc8380','#ffcc89']
 colors.forEach((v,i)=>sky.addColorStop(i/3,v))
 c.fillStyle=sky;c.fillRect(0,0,2000,1500)
 for(let i=0;i<520;i++){
  c.fillStyle='rgba(215,232,255,'+rand()*.7+')';c.fillRect(rand()*2000,rand()*590,rand()*2+1,2)
 }
 if(!city){
  c.fillStyle='#fff5d3';c.shadowColor='#ffad68';c.shadowBlur=95
  c.beginPath();c.arc(1420,695,74,0,Math.PI*2);c.fill();c.shadowBlur=0
  for(let i=0;i<7;i++){
   c.fillStyle=['#aa6379','#875577','#664976','#403863','#26264b','#181a33','#090f21'][i]
   c.beginPath();c.moveTo(0,1500)
   let jitter=0
   for(let x=0;x<=2000;x+=2){
    jitter=jitter*.96+rand()*6-3
    c.lineTo(x,824+94*i+104*Math.sin(x*.004+5*i)+37*Math.cos(x*.011-i)+12*Math.sin(x*.023+i)+jitter)
   }
   c.lineTo(2000,1500);c.fill()
  }
 }else{
  for(let layer=0;layer<4;layer++){
   const step=[7,12,21,33][layer]
   for(let x=-70;x<2000;){
    const w=step*(5+Math.floor(6*rand()))
    const y=790-110*layer+rand()*310-(layer===3?420*Math.cos(x*.00314)**4:0)
    const hue=['#35354a','#1b2234','#101526','#070b13'][layer]
    c.fillStyle=hue;c.fillRect(x,y,w,1500);c.fillRect(x+w*.23,y-16,w*.55,20)
    c.fillStyle='#0005';c.fillRect(x,y,w*.25,1500)
    if(rand()<.4){
     c.fillStyle=hue;c.fillRect(x+w/2,y-79,4,79)
     c.fillStyle='#ff5b49';c.fillRect(x+w/2,y-80,5,5)
    }
    const warm=rand()<.6
    for(let row=y+10;row<1500;row+=step){
     const fraction=rand()*.65
     for(let u=x+6;u<x+w-step;u+=step){
      if(rand()>fraction)continue
      c.globalAlpha=.13+rand()**2*.85
      c.fillStyle=warm?'#ffdb9e':'#9ecfff'
      c.fillRect(u,row,step*.69,step*.36)
     }
     c.globalAlpha=1
    }
    x+=w+rand()*step
   }
  }
  const shade=c.createLinearGradient(0,800,0,1500)
  shade.addColorStop(0,'#04050a00');shade.addColorStop(1,'#04050ae6')
  c.fillStyle=shade;c.fillRect(0,0,2000,1500)
 }
 return cache[kind]=canvas
}
export async function loadPhoto(file){
 const bitmap=await createImageBitmap(file)
 try{
  const scale=Math.min(1,4096/Math.max(bitmap.width,bitmap.height))
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(bitmap.width*scale))
  canvas.height=Math.max(1,Math.round(bitmap.height*scale))
  const c=canvas.getContext('2d')
  c.imageSmoothingQuality='high';c.drawImage(bitmap,0,0,canvas.width,canvas.height)
  return canvas
 }finally{bitmap.close()}
}
