#!/usr/bin/env node
const {constants} = require('node:fs')
const {readFile, lstat, mkdir, mkdtemp, realpath, copyFile, rm} = require('node:fs/promises')
const path = require('node:path')
const {pathToFileURL} = require('node:url')
const {parseArgs} = require('node:util')
const {chromium} = require('playwright-core')
const {makeLivePhoto} = require('./livephoto.cjs')

const usage = `用法
  node render-cli.cjs <快照.json> --out <目录> [选项]

选项
  --name <文件名>        默认使用快照文件名，后缀 .webm 或 .mp4
  --format <webm|mp4>    输出封装格式，默认 webm（也可由 --name 后缀推断）
  --range <起始-结束>    只渲染该帧区间（0 起，不含结束），用于分段并行
  --browser <可执行文件> 使用指定的 Chrome 或 Chromium
  --software             使用 SwiftShader 软件 WebGL
  --live                 视频保存后自动生成 iOS 实况照片资源对
                         （<输出目录>/<文件名>-live/<文件名>.jpg + .mov）
  --live-duration <秒>   实况取用片段时长，默认 3 秒
  --live-start <秒>      实况片段在视频中的起点，默认居中
  --live-still <秒>      封面帧在视频中的绝对时间，默认取片段中点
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

function outputName(input,name,format) {
 const target=name??(path.parse(input).name+'.'+format)
 if(!/^[^/\\]+\.(webm|mp4)$/i.test(target)||target.toLowerCase()==='.webm'||target.toLowerCase()==='.mp4'){
  throw Error('--name 必须是以 .webm 或 .mp4 结尾的文件名，目录通过 --out 指定。')
 }
 if(!target.toLowerCase().endsWith('.'+format)){
  throw Error('--name 的文件后缀与 --format '+format+' 不一致。')
 }
 return target
}

function outputExists(output){
 return Error('输出文件已存在：'+output+'。请使用 --name 指定其他名称。')
}

async function render(input,options) {
 const snapshot=JSON.parse((await readFile(input,'utf8')).replace(/^\uFEFF/,''))
 const viewport=snapshotViewport(snapshot)
 if(options.range!==undefined){
  const match=/^(\d+)-(\d+)$/.exec(options.range),frames=snapshot.output?.frames
  if(!match||!Number.isInteger(frames))throw Error('--range 需要 起始-结束 形式，例如 0-26。')
  const start=+match[1],end=+match[2]
  if(start<0||end>frames||start>=end)throw Error('分段帧范围无效：需要落在 0-'+frames+' 内且起始小于结束。')
  snapshot.output.frameRange=[start,end]
 }
 const format=options.format??(options.name&&/\.mp4$/i.test(options.name)?'mp4':'webm')
 if(format!=='webm'&&format!=='mp4')throw Error('--format 仅支持 webm 或 mp4。')
 snapshot.output.container=format
 const directory=path.resolve(options.out)
 const output=path.join(directory,outputName(input,options.name,format))
 const exists=await lstat(output).catch(error=>{if(error.code!=='ENOENT')throw error})
 if(exists)throw outputExists(output)
 const entry=pathToFileURL(path.join(__dirname,'index.html'))
 entry.searchParams.set('render-cli','1')
 await mkdir(directory,{recursive:true})
 const parent=await realpath(directory)
 const scratch=await mkdtemp(path.join(parent,'.ipad-render-'))
 const partial=path.join(scratch,'encoded.'+format)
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
  if(options.live){
   const number=(name,value)=>{
    if(value===undefined)return undefined
    const parsed=Number(value)
    if(!Number.isFinite(parsed))throw Error(`--live-${name} 需要数字。`)
    return parsed
   }
   const duration=number('duration',options['live-duration'])
   if(duration!==undefined&&!(duration>0))throw Error('--live-duration 必须大于 0。')
   console.error('正在生成 iOS 实况照片（JPEG + MOV）…')
   const base=path.parse(output).name
   const live=makeLivePhoto(output,{
    out:path.join(directory,base+'-live'),name:base,duration,
    start:number('start',options['live-start']),stillTime:number('still',options['live-still']),
    onProgress:message=>console.error('· '+message),
   })
   console.error(`实况照片已生成：${live.photo} + ${live.video}`)
   console.error(`iPhone 无 Mac 导入包：${live.pvtZip}`)
   console.error(`实况标识：${live.identifier} · 封面时间 ${live.coverTime.toFixed(3)} 秒`)
  }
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
  options:{out:{type:'string'},name:{type:'string'},format:{type:'string'},range:{type:'string'},browser:{type:'string'},software:{type:'boolean'},help:{type:'boolean'},
   live:{type:'boolean'},'live-duration':{type:'string'},'live-start':{type:'string'},'live-still':{type:'string'}},
 })
 if(values.help){console.log(usage);return}
 if(positionals.length!==1||!values.out)throw Error(usage)
 await render(positionals[0],values)
}
main().catch(error=>{
 console.error(error.message)
 process.exitCode=1
})
