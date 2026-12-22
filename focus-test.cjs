const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:960,height:740}})
p.setDefaultTimeout(30000)
p.on('pageerror',e=>{console.error(e);process.exitCode=1})
p.on('console',m=>{if(m.type()==='error'||m.type()==='warning'){console.error(m.text().slice(0,320));process.exitCode=1}})
await p.goto(require('url').pathToFileURL(require('path').resolve('index.html')).href)
const tap=id=>p.click('#'+id),wait=()=>p.waitForTimeout(360),shot=async n=>{await wait();await p.screenshot({path:n+'.png'})}
await tap('settings');await tap('light');await p.click('[data-light="3"]');await tap('closeSettings')
await shot('dark-room')
await tap('power');await wait()
const image=await p.screenshot({clip:{x:100,y:90,width:740,height:548}})
const black=await p.evaluate(async src=>{
 const a=new Image();a.src='data:image/png;base64,'+src;await a.decode()
 const c=document.createElement('canvas');c.width=a.width;c.height=a.height
 const g=c.getContext('2d');g.drawImage(a,0,0)
 return g.getImageData(0,0,a.width,a.height).data.reduce((m,v,i)=>i%4===3?m:Math.max(m,v),0)
},image.toString('base64'))
console.log('Dark maximum',black);assert(black<3)
await tap('power');await tap('settings');await tap('light');await p.click('[data-light="1"]')
await tap('closeSettings');await shot('panorama0')
await tap('settings');await tap('light')
await p.evaluate(()=>{const e=document.getElementById('envAngle');e.value=65;e.dispatchEvent(new Event('input'))})
await tap('closeSettings');await shot('panorama65')
await tap('settings');await tap('light')
await p.evaluate(()=>{const e=document.getElementById('envAngle');e.value=0;e.dispatchEvent(new Event('input'))})
await tap('camera');await tap('pickFocus');await p.mouse.click(300,310)
const read=async()=>{await wait();const result=await p.textContent('#distanceInfo');console.log(result);return result.match(/[0-9]+/g).map(Number)}
const a=await read();assert.equal(await p.inputValue('#focusMode'),'track')
await tap('plus');const z=await read();assert(z[0]<a[0]&&z[1]<a[1])
await tap('settings');await tap('camera');await p.selectOption('#focusMode','lock')
await tap('minus');const l=await read();assert(l[1]===z[1]&&l[0]>z[0])
await p.selectOption('#focusMode','center')
for(let q of [4,5]){
 await p.selectOption('#quality',String(q))
 await p.waitForFunction(n=>document.querySelector('#progress').textContent.includes(n+' / '+n+' '),q===4?4:16)
 await shot('aa'+q)
}
await tap('closeSettings');await shot('focus-final')
}finally{await b.close()}
})()
