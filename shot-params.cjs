#!/usr/bin/env node
// 便捷修改 iPad Studio 快照（shot.json）的渲染参数，并自动同步 output 规格。
const {readFile, writeFile} = require('node:fs/promises')

const usage = `用法
  node shot-params.cjs <shot.json> [选项]

常用选项（对应 parameters.video）
  --ratio <3:4|9:16|16:9|4:3|1:1>   画面比例
  --size <720|1080|2160>            分辨率（短边）
  --fps <24|25|30|60|120>           帧率
  --duration <0.5-15>               时长（秒）
  --renderer <live|trace>           导出渲染器
  --samples <2|4|8|16|32>           路径追踪每帧采样数
  --codec <auto|vp8|vp9>            视频编码

其它选项
  --x <偏移> --y <偏移>             主体位置偏移（-0.7 ~ 0.7）
  --view <宽x高>                    取景视口尺寸，如 1440x900（默认沿用快照中的）
  --set <参数>=<值>                 通用覆盖，如 --set bounces=9 --set stage=studio，可重复
  --config <文件.json>              从 JSON 文件读取 parameters 覆盖项
  --out <文件>                      写入到新文件（默认覆盖 <shot.json>）
  --help                            显示帮助

修改后会按 parameters.video 自动重算 output 的宽高、帧率和帧数，
并重算 output.framing 的裁切框。scene 部分请直接编辑 shot.json 或重新保存快照。
`

const shortcuts = {
  ratio: ['video', 'videoRatio'],
  size: ['video', 'videoSize'],
  fps: ['video', 'videoFPS'],
  duration: ['video', 'videoDuration'],
  renderer: ['video', 'videoRenderer'],
  samples: ['video', 'videoSamples'],
  codec: ['video', 'videoCodec'],
}

const valueOptions = ['x', 'y', 'view', 'set', 'config', 'out']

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
    if (key === 'help') {
      options.help = true
      continue
    }
    if (!(key in shortcuts) && !valueOptions.includes(key)) {
      throw Error('未知选项：' + arg)
    }
    const value = argv[++i]
    if (value === undefined) throw Error('缺少选项值：' + arg)
    if (key === 'set') options.set.push(value)
    else options[key] = value
  }
  return {options, positionals}
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function applyValue(parameters, group, key, raw) {
  if (!(group in parameters) || !(key in parameters[group])) {
    throw Error(`参数不存在：${group}.${key}`)
  }
  const current = parameters[group][key]
  if (typeof current === 'boolean') {
    if (raw !== 'true' && raw !== 'false') throw Error(`${group}.${key} 需要 true 或 false`)
    parameters[group][key] = raw === 'true'
    return
  }
  if (typeof current !== 'string') throw Error(`不支持的参数类型：${group}.${key}`)
  parameters[group][key] = String(raw)
}

function mergeParameters(parameters, patch) {
  for (const [group, values] of Object.entries(patch)) {
    if (!(group in parameters)) throw Error('未知参数组：' + group)
    if (values === null || typeof values !== 'object' || Array.isArray(values)) {
      throw Error('参数组格式无效：' + group)
    }
    for (const [key, value] of Object.entries(values)) {
      if (!(key in parameters[group])) throw Error(`参数不存在：${group}.${key}`)
      const current = parameters[group][key]
      if (typeof current === 'boolean') {
        if (typeof value !== 'boolean') throw Error(`${group}.${key} 需要布尔值`)
        parameters[group][key] = value
      } else {
        parameters[group][key] = String(value)
      }
    }
  }
}

function videoDimensions(ratio, size) {
  const parts = String(ratio).split(':').map(Number)
  if (parts.length !== 2 || parts.some(value => !Number.isFinite(value) || value <= 0)) {
    throw Error('画面比例无效：' + ratio)
  }
  const scale = Number(size) / Math.min(...parts)
  if (!Number.isFinite(scale) || scale <= 0) throw Error('分辨率无效：' + size)
  return [Math.round(parts[0] * scale / 2) * 2, Math.round(parts[1] * scale / 2) * 2]
}

function syncOutput(snapshot, view) {
  const video = snapshot.parameters?.video
  if (!video) throw Error('快照缺少 parameters.video。')
  const [width, height] = videoDimensions(video.videoRatio, video.videoSize)
  const fps = Number(video.videoFPS)
  const frames = Math.round(fps * Number(video.videoDuration))
  if (![fps, frames].every(Number.isFinite) || fps <= 0 || frames <= 0) {
    throw Error('帧率或时长无效。')
  }
  const old = snapshot.output?.framing ?? {}
  const fullWidth = view?.width ?? old.fullWidth
  const fullHeight = view?.height ?? old.fullHeight
  if (![fullWidth, fullHeight].every(value => Number.isInteger(value) && value > 0 && value <= 16384)) {
    throw Error('取景视口尺寸无效，请用 --view 宽x高 指定。')
  }
  const aspect = width / height
  const cropWidth = Math.min(fullWidth, fullHeight * aspect)
  const cropHeight = cropWidth / aspect
  const x = clamp(Number.isFinite(old.x) ? old.x : 0, -0.7, 0.7)
  const y = clamp(Number.isFinite(old.y) ? old.y : 0, -0.7, 0.7)
  snapshot.output = {
    width, height, fps, frames,
    framing: {
      fullWidth, fullHeight,
      width: cropWidth, height: cropHeight,
      left: (fullWidth - cropWidth) / 2,
      top: (fullHeight - cropHeight) / 2,
      x, y,
    },
  }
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
  const parameters = snapshot.parameters ?? {}
  for (const [name, [group, key]] of Object.entries(shortcuts)) {
    if (options[name] !== undefined) applyValue(parameters, group, key, options[name])
  }
  if (options.config !== undefined) {
    const patch = JSON.parse((await readFile(options.config, 'utf8')).replace(/^\uFEFF/, ''))
    mergeParameters(parameters, patch.parameters ?? patch)
  }
  for (const entry of options.set) {
    const index = entry.indexOf('=')
    if (index <= 0) throw Error('--set 需要 参数=值 形式：' + entry)
    const key = entry.slice(0, index)
    const value = entry.slice(index + 1)
    const parts = key.split('.')
    let group, param
    if (parts.length === 2) {
      ;[group, param] = parts
    } else if (parts.length === 1) {
      group = Object.keys(parameters).find(name => parameters[name] && key in parameters[name])
      param = key
    } else {
      throw Error('参数名无效：' + key)
    }
    if (!group) throw Error('找不到参数：' + key)
    applyValue(parameters, group, param, value)
  }
  const framing = snapshot.output?.framing
  for (const axis of ['x', 'y']) {
    if (options[axis] === undefined) continue
    const value = Number(options[axis])
    if (!Number.isFinite(value)) throw Error(`--${axis} 需要数字。`)
    if (!framing) throw Error('快照缺少取景信息，无法设置偏移。')
    framing[axis] = clamp(value, -0.7, 0.7)
  }
  let view
  if (options.view !== undefined) {
    const match = /^(\d+)x(\d+)$/i.exec(options.view)
    if (!match) throw Error('--view 需要 宽x高 形式，例如 1440x900。')
    view = {width: +match[1], height: +match[2]}
  }
  syncOutput(snapshot, view)
  const output = options.out ?? input
  await writeFile(output, JSON.stringify(snapshot, null, 2) + '\n')
  console.log(`已写入 ${output}：${snapshot.output.width}×${snapshot.output.height} · ${snapshot.output.fps} fps · ${snapshot.output.frames} 帧`)
}

main().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
