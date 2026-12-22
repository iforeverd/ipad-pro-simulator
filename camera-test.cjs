const {chromium}=require('playwright-core')
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1160,height:840}})
p.on('pageerror',e=>{console.error(e);process.exitCode=1});p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.text().slice(0,450))})
await p.goto(require('url').pathToFileURL(require('path').resolve('index.html')).href)
async function shot(n){await p.waitForTimeout(400);await p.screenshot({path:n+'.png'})}
await p.click('#settings');await p.click('#camera');await shot('lens')
await p.click('#render')
for(let q of ['0','1','3','2']){
 await p.selectOption('#quality',q);await p.waitForTimeout(250)
 console.log(await p.innerText('#actual'))
 if(q==='3')await shot('quality')
}
await p.click('#camera')
await p.evaluate(()=>{for(let [id,val] of Object.entries({focal:85,focus:94,aperture:2,ev:.5})){let el=document.getElementById(id);el.value=val;el.dispatchEvent(new Event('input'))}})
await shot('defocus')
await p.click('#defaults');await p.click('#view');await p.selectOption('#styleSelect','glass');await shot('legacy')
await p.selectOption('#styleSelect','quick');await p.click('#editText')
await p.fill('#bodyText','今年初雪 我想和你一起❄\n总以为时间很慢 可下一个冬天又要来了');await p.fill('#to','小然');await p.click('[value=save]')
await p.setViewportSize({width:1620,height:1200});await shot('quick');await p.screenshot({path:'quick-detail.png',clip:{x:310,y:285,width:560,height:606}})
await p.setViewportSize({width:390,height:740});await p.click('#settings');await p.click('#camera');await shot('phone')
}finally{await b.close()}
})()
