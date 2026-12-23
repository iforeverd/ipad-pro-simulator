const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path')
const NEW_KEYS=['statusTime','statusDate','statusFollow','statusClock','statusDay','wifiIcon','batteryPercent','batteryIcon','batteryLevel']
const state=page=>page.evaluate(keys=>Object.fromEntries(keys.map(id=>{
 const el=document.getElementById(id)
 return [id,el.type==='checkbox'?el.checked:el.value]
})),NEW_KEYS)
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1280,height:960}})
const errors=[]
p.on('pageerror',e=>errors.push(String(e)))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
p.setDefaultTimeout(45000)
await p.goto(require('url').pathToFileURL(path.resolve('index.html')).href)
await p.waitForTimeout(700)
await p.click('#settings');await p.click('#appearance')
assert.equal(await p.isChecked('#statusFollow'),true)
assert.equal(await p.isDisabled('#statusClock'),true)
assert.equal(await p.isDisabled('#statusDay'),true)
await p.uncheck('#statusFollow')
assert.equal(await p.isDisabled('#statusClock'),false)
assert.equal(await p.isDisabled('#statusDay'),false)
await p.fill('#statusClock','21:07');await p.fill('#statusDay','2026-01-02')
await p.$eval('#batteryLevel',el=>{el.value='37';el.dispatchEvent(new Event('input',{bubbles:true}))})
assert.equal(await p.innerText('#batteryValue'),'37%')
await p.check('#charge');await p.check('#snowIcon')
await p.click('#snapshot')
// Read the exported blob directly so browser download policy cannot cancel the test.
await p.evaluate(()=>{
 const create=URL.createObjectURL.bind(URL)
 URL.createObjectURL=blob=>{
  if(blob.type==='application/json')window.exportedSnapshot=blob.text()
  return create(blob)
 }
 document.addEventListener('click',event=>{
  if(event.target instanceof HTMLAnchorElement&&event.target.download)event.preventDefault()
 })
})
await p.click('#exportSnapshot')
const snapshot=JSON.parse(await p.evaluate(()=>window.exportedSnapshot))
assert.deepEqual(snapshot.parameters.display,{
 outside:'plain',follow:false,wallChoice:'7',brand:true,caption:false,showStatus:true,
 statusTime:true,statusDate:true,statusFollow:false,statusClock:'21:07',statusDay:'2026-01-02',
 wifiIcon:true,batteryPercent:true,batteryIcon:true,batteryLevel:'37',charge:true,snowIcon:true,
})
assert.equal(await p.innerText('#snapshotStatus'),'快照已生成。')
const legacy=JSON.parse(fs.readFileSync('presets/ipad-studio-base.json','utf8'))
for(const key of NEW_KEYS)delete legacy.parameters.display[key]
await p.setInputFiles('#snapshotFile',{name:'legacy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(legacy))})
await p.waitForFunction(()=>document.getElementById('snapshotStatus').textContent==='快照已载入。')
assert.equal(await p.innerText('#snapshotStatus'),'快照已载入。')
assert.deepEqual(await state(p),{
 statusTime:true,statusDate:true,statusFollow:true,statusClock:'09:41',statusDay:'2025-04-01',
 wifiIcon:true,batteryPercent:true,batteryIcon:true,batteryLevel:'100',
})
assert.equal(await p.isDisabled('#statusClock'),true)
await p.click('#appearance');await p.uncheck('#statusDate');await p.click('#closeSettings');await p.waitForTimeout(500)
await p.screenshot({path:'status-preview.png'})
assert.deepEqual(errors,[])
}finally{await b.close()}
})()
