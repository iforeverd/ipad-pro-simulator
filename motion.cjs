const {chromium}=require('playwright-core')
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:900,height:680}})
p.on('pageerror',e=>{console.error(e);process.exitCode=1})
p.on('console',m=>{if(m.type()==='error'){console.error(m.text());process.exitCode=1}})
await p.goto(require('url').pathToFileURL(require('path').resolve('index.html')).href)
await p.mouse.move(400,290);await p.mouse.down()
let frames=[]
for(let i=0;i<12;i++){
await p.mouse.move(415+i,260)
await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
const png=await p.screenshot({clip:{x:95,y:60,width:300,height:245}})
frames.push(png.toString('base64'))
}
const stats=await p.evaluate(async frames=>{
let canvas=document.createElement('canvas');canvas.width=1200;canvas.height=735
let ctx=canvas.getContext('2d'),stats=[]
for(let [i,url] of frames.entries()){
let im=new Image();im.src='data:image/png;base64,'+url;await im.decode()
let x=i%4*300,y=Math.floor(i/4)*245;ctx.drawImage(im,x,y)
let d=ctx.getImageData(x+60,y+38,140,90).data,max=0,n=0
for(let j=0;j<d.length;j+=4){max=Math.max(max,d[j+1]);if(d[j+1]>90)n++}
stats.push([max,n])
}
return [stats,canvas.toDataURL().split(',')[1]]
},frames)
console.log(stats[0]);require('fs').writeFileSync(process.argv[2]+'.png',Buffer.from(stats[1],'base64'))
}finally{await b.close()}
})()

