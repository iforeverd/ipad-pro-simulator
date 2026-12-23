const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1920,height:1440}})
p.setDefaultTimeout(3500)
p.on('pageerror',e=>{console.error(e);process.exitCode=1})
p.on('console',m=>{if(m.type()==='error'){console.error(m.text());process.exitCode=1}})
await p.goto(require('url').pathToFileURL(require('path').resolve('index.html')).href,{timeout:30000})
const shot=async(name,clip)=>{await p.waitForTimeout(400);await p.screenshot({path:name+'.png',clip})}
await shot('black-note',{x:315,y:310,width:620,height:750})
await shot('new-status',{x:1400,y:85,width:290,height:190})
await p.setViewportSize({width:1160,height:850});await shot('new-front')
await p.click('#settings');await shot('display-settings')
for(const k of ['brand','caption','charge','showStatus','snowIcon','follow'])await p.click('#'+k)
assert(!await p.isVisible('header strong'))
await p.click('#view');await p.selectOption('#styleSelect','quick');await p.click('#settings')
await p.click('#light');await p.click('[data-light="2"]');await shot('linked')
await p.click('#camera')
for(const f of [13,24,48,100,200]){
 await p.selectOption('#preset',String(f))
 if(f===24)await p.selectOption('#iris','1.48')
 await p.waitForTimeout(240)
 console.log(await p.innerText('#mmVal'),await p.innerText('#fVal'))
 if(f===24||f===200)await shot('iphone'+f)
}
await p.click('#defaults');await p.setViewportSize({width:390,height:770});await shot('small-settings')
}finally{await b.close()}
})()
