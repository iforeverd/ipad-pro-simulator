const {chromium}=require('playwright-core')
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1080,height:800}})
p.on('pageerror',e=>{console.error(e);process.exitCode=1});p.on('console',m=>{if(m.type()==='error')process.exitCode=1;console.log(m.text().slice(0,700))})
await p.goto(require('url').pathToFileURL(require('path').resolve('index.html')).href)
async function shot(name){await p.waitForTimeout(1300);await p.screenshot({path:name+'.png'})}
await shot('front');await p.click('#power');await shot('off');await p.click('#power')
async function drag(x,y,u,v){await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(u,v,{steps:5});await p.mouse.up()}
await drag(540,460,410,340);await p.click('#move');await drag(600,295,680,275);await p.click('#plus');await shot('drag')
await p.click('#reset');await p.click('#flip');await shot('back')
await p.click('#reset');await p.waitForTimeout(900);await p.mouse.move(420,300);await p.mouse.down();await p.mouse.move(522,288,{steps:6});await shot('side');await p.mouse.up();await p.click('#reset');await p.setViewportSize({width:390,height:760});await shot('mobile')
}finally{await b.close()}
})()
