const {chromium}=require('playwright-core')
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1440,height:960}})
p.on('pageerror',e=>{console.error(e);process.exitCode=1})
p.on('console',m=>{if(m.type()==='error'){console.error(m.text());process.exitCode=1}})
await p.goto(require('url').pathToFileURL(require('path').resolve('index.html')).href)
await p.mouse.move(620,400);await p.mouse.down();await p.mouse.move(671,368)
await p.waitForTimeout(500)
const shot=await p.screenshot({clip:{x:150,y:200,width:350,height:480}})
require('fs').writeFileSync(process.argv[2]+'.png',shot)
}finally{await b.close()}
})()
