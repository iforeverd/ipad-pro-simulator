const {chromium}=require('playwright-core')
const path=require('path'),url=require('url')
// 复现「玻璃按钮压在便签文字上」的场景，逐档模糊半径截图，并额外验证「模糊边缘」关闭分支。
// 用法：node frost-verify.cjs <tag> [page]
const tag=process.argv[2]||'base'
const page=process.argv[3]||'index.html'
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1920,height:1440}})
p.on('pageerror',e=>console.error('PAGEERROR',e.message))
p.on('console',m=>{if(m.type()==='error')console.error('CONSOLE',m.text().slice(0,300))})
await p.goto(url.pathToFileURL(path.resolve(page)).href)
await p.waitForTimeout(1200)
await p.click('#view')
await p.selectOption('#styleSelect','glass')
await p.click('#editText')
const line='圣诞愉快 (≧▽≦) 圣诞愉快 (≧▽≦) '
await p.fill('#bodyText',line.repeat(26))
await p.click('[value=save]')
await p.waitForTimeout(300)
if(await p.locator('#closeNotePanel').isVisible())await p.click('#closeNotePanel')
await p.waitForTimeout(900)
const setFrost=async v=>{
  await p.evaluate(v=>{const e=document.getElementById('frost');e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))},v)
  await p.waitForTimeout(1000)
}
for(const v of [0,8,20,40,80,200]){
  await setFrost(v)
  await p.screenshot({path:`_fv-${tag}-${v}.png`})
}
// 模糊边缘关闭：边缘保持锐利、往里渐糊
await p.evaluate(()=>{const e=document.getElementById('blurEdge');if(e.checked)e.click()})
await setFrost(40)
await p.screenshot({path:`_fv-${tag}-40-noedge.png`})
console.log('done',tag)
}finally{await b.close()}
})()
