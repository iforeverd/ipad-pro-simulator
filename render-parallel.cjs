#!/usr/bin/env node
// 将快照按帧区间拆分，多进程并行渲染后用内置 WebM 合并器拼接。
const {spawn} = require('node:child_process')
const os = require('node:os')
const path = require('node:path')
const {mkdir, mkdtemp, readFile, rm, lstat, writeFile} = require('node:fs/promises')
const {mergeWebmParts} = require('./webm-merge.cjs')
const {makeLivePhoto} = require('./livephoto.cjs')

const usage = `用法
  node render-parallel.cjs <快照.json> [选项]

选项
  --out <目录>        输出目录，默认 ./videos
  --name <文件名>      输出文件名（.webm 或 .mp4），默认使用快照文件名
  --format <webm|mp4> 输出封装格式，默认 webm（MP4 仅单进程渲染）
  --jobs <数量>       并行渲染的分段数，默认 3
  --software          使用 SwiftShader 软件 WebGL（传给 render-cli）
  --browser <可执行文件> 使用指定的 Chrome 或 Chromium（传给 render-cli）
  --keep              保留分段文件与临时目录
  --live              成片写入后自动生成 iOS 实况照片资源对
  --live-duration <秒> 实况取用片段时长，默认 3 秒
  --live-start <秒>    实况片段起点，默认居中
  --live-still <秒>    封面帧在视频中的绝对时间
  --help              显示帮助
`

function parse(argv) {
  const options = {set: []}
  const positionals = []
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (!arg.startsWith('--')) {
      positionals.push(arg)
      continue
    }
    const key = arg.slice(2)
    if (['keep', 'software', 'help', 'live'].includes(key)) {
      options[key] = true
      continue
    }
    if (!['out', 'name', 'jobs', 'browser', 'format', 'live-duration', 'live-start', 'live-still'].includes(key)) throw Error('未知选项：' + arg)
    const value = argv[++i]
    if (value === undefined) throw Error('缺少选项值：' + arg)
    options[key] = value
  }
  return {options, positionals}
}

function outputName(input, name, format) {
  const target = name ?? (path.parse(input).name + '.' + format)
  if (!/^[^/\\]+\.(webm|mp4)$/i.test(target) || target.toLowerCase() === '.webm' || target.toLowerCase() === '.mp4') {
    throw Error('--name 必须是以 .webm 或 .mp4 结尾的文件名，目录通过 --out 指定。')
  }
  if (!target.toLowerCase().endsWith('.' + format)) {
    throw Error('--name 的文件后缀与 --format ' + format + ' 不一致。')
  }
  return target
}

function outputExists(output) {
  return Error('输出文件已存在：' + output + '。请使用 --name 指定其他名称。')
}

function splitFrames(frames, jobs) {
  const base = Math.floor(frames / jobs), rem = frames % jobs
  const segments = []
  let cursor = 0
  for (let i = 0; i < jobs; i++) {
    const count = base + (i < rem ? 1 : 0)
    segments.push({index: i, start: cursor, end: cursor + count, count, progress: '', done: false})
    cursor += count
  }
  return segments
}

function launch(segment, context) {
  const parts = [
    path.join(__dirname, 'render-cli.cjs'), context.input,
    '--out', context.temp, '--name', `part-${segment.index}.${context.format}`,
    '--format', context.format,
    '--range', `${segment.start}-${segment.end}`,
  ]
  if (context.options.software) parts.push('--software')
  if (context.options.browser) parts.push('--browser', context.options.browser)
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, parts, {stdio: ['ignore', 'ignore', 'pipe']})
    let errorText = ''
    child.stderr.on('data', chunk => {
      const text = chunk.toString()
      errorText = (errorText + text).slice(-12000)
      const lines = text.split(/\r?\n/).filter(Boolean)
      if (lines.length) segment.progress = lines[lines.length - 1]
    })
    child.on('error', reject)
    child.on('exit', code => {
      if (code === 0) {
        segment.done = true
        resolve()
      } else {
        reject(Error(`分段 ${segment.index + 1} 渲染失败（退出码 ${code}）：\n` +
          errorText.trim().split(/\r?\n/).slice(-8).join('\n')))
      }
    })
    context.children.push(child)
  })
}

async function main() {
  const {options, positionals} = parse(process.argv.slice(2))
  if (options.help) {
    console.log(usage)
    return
  }
  if (positionals.length !== 1) throw Error(usage)
  const input = positionals[0]
  const snapshot = JSON.parse((await readFile(input, 'utf8')).replace(/^\uFEFF/, ''))
  if (snapshot?.format !== 'ipad-studio-parameters' || snapshot.version !== 1) {
    throw Error('需要由 iPad Studio 导出的版本 1 JSON 快照。')
  }
  const frames = snapshot.output?.frames, fps = snapshot.output?.fps
  if (!Number.isInteger(frames) || frames < 1 || !Number.isFinite(fps) || fps <= 0) {
    throw Error('快照缺少有效的 output.frames 或 output.fps。')
  }
  const format = options.format ?? (options.name && /\.mp4$/i.test(options.name) ? 'mp4' : 'webm')
  if (format !== 'webm' && format !== 'mp4') throw Error('--format 仅支持 webm 或 mp4。')
  const outDir = path.resolve(options.out ?? './videos')
  const output = path.join(outDir, outputName(input, options.name, format))
  const exists = await lstat(output).catch(error => { if (error.code !== 'ENOENT') throw error })
  if (exists) throw outputExists(output)
  const requested = Number(options.jobs ?? 3)
  if (!Number.isFinite(requested) || requested < 1) throw Error('--jobs 需要正整数。')
  let jobs = Math.min(frames, Math.max(1, Math.floor(requested)))
  if (format === 'mp4' && jobs > 1) {
    console.error('MP4 暂不支持分段合并，自动改为单进程渲染。')
    jobs = 1
  }
  const segments = splitFrames(frames, jobs)
  const temp = await mkdtemp(path.join(os.tmpdir(), 'ipad-render-parts-'))
  const context = {input, temp, options, format, children: []}
  const startedAt = Date.now()
  console.error(`并行渲染 ${frames} 帧，拆分为 ${jobs} 段：` +
    segments.map(segment => `${segment.start}-${segment.end}`).join(' / '))
  const timer = setInterval(() => {
    const done = segments.filter(segment => segment.done).length
    console.error(`[并行 ${done}/${jobs}] ` + segments.map(segment =>
      `段${segment.index + 1}:${segment.done ? '完成' : (segment.progress || '启动中')}`).join(' | '))
  }, 5000)
  try {
    await Promise.all(segments.map(segment => launch(segment, context)))
    clearInterval(timer)
    console.error(`全部 ${jobs} 段完成，用时 ${((Date.now() - startedAt) / 1000).toFixed(1)} 秒，${jobs > 1 ? '正在拼接…' : '正在写入输出…'}`)
    let merged
    if (format === 'mp4') {
      merged = await readFile(path.join(temp, 'part-0.mp4'))
    } else {
      const parts = []
      for (const segment of segments) {
        parts.push({
          buffer: await readFile(path.join(temp, `part-${segment.index}.webm`)),
          startFrame: segment.start,
        })
      }
      merged = mergeWebmParts(parts, {fps, frames})
    }
    await mkdir(outDir, {recursive: true})
    try {
      await writeFile(output, merged, {flag: 'wx'})
    } catch (error) {
      if (error.code === 'EEXIST') throw outputExists(output)
      throw error
    }
    console.error(`${snapshot.output.width} × ${snapshot.output.height} · ${fps} fps · ${frames} 帧 · ${format} · ${jobs > 1 ? jobs + ' 路并行' : '单进程'}`)
    if (options.live) {
      const number = (name, text) => {
        if (text === undefined) return undefined
        const value = Number(text)
        if (!Number.isFinite(value)) throw Error(`--live-${name} 需要数字。`)
        return value
      }
      const base = path.parse(output).name
      const live = makeLivePhoto(output, {
        out: path.join(outDir, base + '-live'), name: base,
        duration: number('duration', options['live-duration']),
        start: number('start', options['live-start']),
        stillTime: number('still', options['live-still']),
        onProgress: message => console.error('· ' + message),
      })
      console.error(`实况照片已生成：${live.photo} + ${live.video}`)
      console.error(`iPhone 无 Mac 导入包：${live.pvtZip}`)
    }
    console.log(output)
  } catch (error) {
    clearInterval(timer)
    for (const child of context.children) {
      if (child.exitCode === null) child.kill('SIGKILL')
    }
    throw error
  } finally {
    if (options.keep) console.error(`分段文件保留在：${temp}`)
    else await rm(temp, {recursive: true, force: true})
  }
}

main().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
