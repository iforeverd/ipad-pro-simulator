#!/usr/bin/env node
const {constants} = require('node:fs')
const {readFile, lstat, mkdir, mkdtemp, realpath, copyFile, rm} = require('node:fs/promises')
const path = require('node:path')
const {pathToFileURL} = require('node:url')
const {parseArgs} = require('node:util')
const {chromium} = require('playwright-core')

const usage = `用法
  node render-cli.cjs <快照.json> --out <目录> [选项]

选项
  --name <文件名.webm>   默认使用快照文件名
  --browser <可执行文件> 使用指定的 Chrome 或 Chromium
  --software             使用 SwiftShader 软件 WebGL
  --help                 显示帮助
`

function snapshotViewport(snapshot) {
 if(snapshot?.format!=='ipad-studio-parameters'||snapshot.version!==1){
  throw Error('需要由 iPad Studio 导出的版本 1 JSON 快照。')
 }
 const framing=snapshot.output?.framing
 const width=framing?.fullWidth,height=framing?.fullHeight
 if(![width,height].every(value=>Number.isInteger(value)&&value>0&&value<=16384)){
  throw Error('快照中缺少有效的原始取景尺寸。')
 }
 return {width,height}
}

function outputName(input,name) {
 const target=name??(path.parse(input).name+'.webm')
 if(!/^[^/\\]+\.webm$/i.test(target)||target.toLowerCase()==='.webm'){
  throw Error('--name 必须是以 .webm 结尾的文件名，目录通过 --out 指定。')
 }
 return target
}

function outputExists(output){
 return Error('输出文件已存在：'+output+'。请使用 --name 指定其他名称。')
}

async function render(input,options) {
 const snapshot=JSON.parse((await readFile(input,'utf8')).replace(/^\uFEFF/,''))
 const viewport=snapshotViewport(snapshot)
 const directory=path.resolve(options.out)
 const output=path.join(directory,outputName(input,options.name))
 const exists=await lstat(output).catch(error=>{if(error.code!=='ENOENT')throw error})
 if(exists)throw outputExists(output)
 const entry=pathToFileURL(path.join(__dirname,'index.html'))
 entry.searchParams.set('render-cli','1')
 await mkdir(directory,{recursive:true})
 const parent=await realpath(directory)
 const scratch=await mkdtemp(path.join(parent,'.ipad-render-'))
 const partial=path.join(scratch,'encoded.webm')
 let browser,progress
 try{
  const args=options.software
   ?['--use-gl=angle','--use-angle=swiftshader-webgl','--enable-unsafe-swiftshader']
   :process.platform==='linux'?['--enable-gpu']:[]
  browser=await chromium.launch({
   channel:'chromium',executablePath:options.browser?path.resolve(options.browser):undefined,
   headless:true,args,downloadsPath:scratch,
  })
  const page=await browser.newPage({viewport,deviceScaleFactor:1,acceptDownloads:true})
  let startupError
  page.on('pageerror',error=>{startupError=error.message})
  await page.goto(entry.href)
  const available=await page.evaluate(()=>typeof window.renderStudioSnapshot==='function')
  if(!available)throw Error(startupError||'渲染入口未加载。请先运行 node build.cjs 重新构建页面。')

  let lastMessage='',reading=false
  progress=setInterval(async()=>{
   if(reading)return
   reading=true
   try{
    const message=await page.evaluate(()=>document.getElementById('videoProgressText').textContent)
    if(message&&message!==lastMessage){console.error(message);lastMessage=message}
   }catch{
    // The browser may close while a progress read is in flight.
   }finally{reading=false}
  },2000)
  const result=await page.evaluate(data=>window.renderStudioSnapshot(data),snapshot)
  if(result.canceled)throw Error('渲染已取消。')
  const [download]=await Promise.all([
   page.waitForEvent('download'),
   page.locator('#saveVideo').click(),
  ])
  await download.saveAs(partial)
  try{
   await copyFile(partial,output,constants.COPYFILE_EXCL)
  }catch(error){
   if(error.code==='EEXIST')throw outputExists(output)
   throw error
  }
  console.error(`${result.width} × ${result.height} · ${result.fps} fps · ${result.frames} 帧 · ${result.codec}`)
  console.log(output)
 }finally{
  clearInterval(progress)
  try{await browser?.close()}finally{
   if(path.dirname(scratch)===parent&&path.basename(scratch).startsWith('.ipad-render-')){
    await rm(scratch,{recursive:true,force:true})
   }
  }
 }
}

async function main(){
 const {values,positionals}=parseArgs({
  allowPositionals:true,
  options:{out:{type:'string'},name:{type:'string'},browser:{type:'string'},software:{type:'boolean'},help:{type:'boolean'}},
 })
 if(values.help){console.log(usage);return}
 if(positionals.length!==1||!values.out)throw Error(usage)
 await render(positionals[0],values)
}
main().catch(error=>{
 console.error(error.message)
 process.exitCode=1
})
