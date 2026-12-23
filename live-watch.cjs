#!/usr/bin/env node
'use strict'

/**
 * 监视导出目录：新出现（或更新）的 .mp4 / .webm 自动做成实况照片资源对。
 * 网页端「渲染视频」会下载到浏览器下载目录，用这个脚本指向该目录即可。
 * 不会删除或改写源视频。
 */

const fs = require('node:fs')
const path = require('node:path')
const {parseArgs} = require('node:util')
const {makeLivePhoto} = require('./livephoto.cjs')

const USAGE = `用法
  node live-watch.cjs [目录...] [选项]

默认监视 ./videos；新视频（.mp4 / .webm）会自动生成到
<输出目录>/<文件名>-live/<文件名>.jpg + .mov。

选项
  --out <目录>          实况输出目录，默认 <第一个监视目录>/livephoto
  --duration <秒>       片段时长，默认 3 秒
  --start <秒>          片段起点，默认居中
  --still-time <秒>     封面帧在源视频中的绝对时间，默认片段中点
  --audio               保留音轨（AAC）
  --interval <毫秒>     轮询间隔，默认 1000
  --stable <毫秒>       文件大小保持不变多久视为写入完成，默认 1500
  --once                扫描一遍现有视频后退出，不持续监视
  --force               允许重新生成已有实况
  --help                显示帮助

示例
  node live-watch.cjs ./videos
  node live-watch.cjs "C:\\Users\\me\\Downloads" --out ./livephoto --duration 2.5
  node live-watch.cjs ./videos --once
`

const VIDEO = /\.(mp4|webm)$/i

function fail(message) {
  throw Error(message)
}

function numberOption(name, text) {
  if (text === undefined) return undefined
  const value = Number(text)
  if (!Number.isFinite(value)) fail(`--${name} 需要数字。`)
  return value
}

function isCompleteOutput(outDir, base) {
  const manifestPath = path.join(outDir, base + '-live', 'manifest.json')
  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    return fs.existsSync(path.join(outDir, base + '-live', manifest.photo)) &&
      fs.existsSync(path.join(outDir, base + '-live', manifest.video))
  } catch {
    return false
  }
}

function listVideos(directories) {
  const files = []
  for (const directory of directories) {
    let entries
    try {
      entries = fs.readdirSync(directory, {withFileTypes: true})
    } catch (error) {
      console.error(`[实况] 无法读取目录 ${directory}：${error.message}`)
      continue
    }
    for (const entry of entries) {
      if (!entry.isFile() || !VIDEO.test(entry.name) || entry.name.startsWith('.')) continue
      files.push(path.join(directory, entry.name))
    }
  }
  return files
}

function convert(file, options) {
  const base = path.parse(file).name
  const target = path.join(options.outDir, base + '-live')
  if (!options.force && isCompleteOutput(options.outDir, base)) {
    console.error(`[实况] 已存在，跳过：${file}`)
    return true
  }
  console.error(`[实况] 开始处理：${file}`)
  const started = Date.now()
  try {
    const result = makeLivePhoto(file, {
      out: target,
      name: base,
      duration: options.duration,
      start: options.start,
      stillTime: options.stillTime,
      audio: options.audio,
      force: options.force,
      onProgress: message => console.error(`[实况]   ${message}`),
    })
    console.error(`[实况] 完成（${((Date.now() - started) / 1000).toFixed(1)} 秒）：${result.photo} + ${result.video}`)
    console.error(`[实况] iPhone 无 Mac 导入包：${result.pvtZip}`)
    return true
  } catch (error) {
    console.error(`[实况] 失败：${file}\n${error.message}`)
    return false
  }
}

async function main() {
  let values, positionals
  try {
    ({values, positionals} = parseArgs({
      allowPositionals: true,
      options: {
        out: {type: 'string'},
        duration: {type: 'string'},
        start: {type: 'string'},
        'still-time': {type: 'string'},
        audio: {type: 'boolean'},
        interval: {type: 'string'},
        stable: {type: 'string'},
        once: {type: 'boolean'},
        force: {type: 'boolean'},
        help: {type: 'boolean'},
      },
    }))
  } catch (error) {
    fail(error.message + '\n\n' + USAGE)
  }
  if (values.help) { process.stdout.write(USAGE); return }
  const directories = (positionals.length ? positionals : ['./videos']).map(directory => path.resolve(directory))
  for (const directory of directories) {
    if (!fs.existsSync(directory) || !fs.statSync(directory).isDirectory()) fail('监视目录不存在：' + directory)
  }
  const outDir = path.resolve(values.out ?? path.join(directories[0], 'livephoto'))
  fs.mkdirSync(outDir, {recursive: true})
  const options = {
    outDir,
    duration: numberOption('duration', values.duration),
    start: numberOption('start', values.start),
    stillTime: numberOption('still-time', values['still-time']),
    audio: !!values.audio,
    force: !!values.force,
  }
  if (options.duration !== undefined && !(options.duration > 0)) fail('--duration 必须大于 0。')
  const interval = numberOption('interval', values.interval) ?? 1000
  const stable = numberOption('stable', values.stable) ?? 1500
  if (interval < 100 || stable < 0) fail('--interval 至少 100 毫秒，--stable 不能为负数。')

  if (values.once) {
    let ok = true
    for (const file of listVideos(directories)) {
      if (!convert(file, options)) ok = false
    }
    if (!ok) process.exitCode = 1
    return
  }

  console.error(`[实况] 监视：${directories.join('、')}`)
  console.error(`[实况] 输出：${outDir}（每 ${interval} ms 扫描一次，Ctrl+C 停止）`)

  // file → {size, mtimeMs, firstSeen, key, state: 'pending'|'failed'|'done'}
  const pending = new Map()
  let stopped = false
  process.on('SIGINT', () => { stopped = true })
  process.on('SIGTERM', () => { stopped = true })

  while (!stopped) {
    for (const file of listVideos(directories)) {
      let stat
      try {
        stat = fs.statSync(file)
      } catch {
        continue
      }
      if (!stat.isFile() || stat.size === 0) continue
      const key = stat.size + ':' + Math.round(stat.mtimeMs)
      let entry = pending.get(file)
      if (!entry || entry.key !== key) {
        entry = {key, firstSeen: Date.now(), state: 'pending'}
        pending.set(file, entry)
        continue
      }
      if (entry.state === 'done' || entry.state === 'failed') continue
      if (Date.now() - entry.firstSeen < stable) continue
      // 快照在转换前刚稳定；转换期间仍可能被追加写入，转换后重新看大小。
      entry.state = 'done'
      const ok = convert(file, options)
      if (!ok) entry.state = 'failed'
    }
    // 清理已经消失的文件记录。
    for (const file of pending.keys()) if (!fs.existsSync(file)) pending.delete(file)
    await new Promise(resolve => setTimeout(resolve, interval))
  }
}

main().catch(error => {
  console.error('监视失败：' + error.message)
  process.exitCode = 1
})
