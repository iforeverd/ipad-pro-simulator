#!/usr/bin/env node
'use strict'

/**
 * SPDX-License-Identifier: Apache-2.0
 * 实况元数据写入部分改编自 LiveCanvas portable_live_photo（Copyright 2026 杨振），
 * 详见 NOTICE-livephoto.md。
 *
 * 把导出的视频做成 Apple 实况照片（Live Photo）资源对。
 *
 * 一张实况照片由同一轮导出得到的两份资源组成，两份共享一个大写 UUID：
 *   <name>.jpg  —— 静态封面；EXIF ExifIFD 的 Apple MakerNote tag 17 保存 UUID
 *   <name>.mov  —— QuickTime 影片；moov/meta 保存 content.identifier，
 *                  并带一条 mebx 定时元数据轨（still-image-time），
 *                  用 edit list 指向封面帧在影片里的时间。
 *
 * 只需要 Node.js 与 PATH 里的 ffmpeg / ffprobe。MOV 不重新编码画面，只在
 * ffmpeg 输出后按字节写入元数据，格式布局与 LivePhotoTools 的 FORMATS.md、
 * livecanvas 的 portable_live_photo（Apache-2.0，详见 NOTICE）一致。
 */

const {spawnSync} = require('node:child_process')
const crypto = require('node:crypto')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const {parseArgs} = require('node:util')

const CONTENT_KEY = 'com.apple.quicktime.content.identifier'
const STILL_TIME_KEY = 'com.apple.quicktime.still-image-time'
const PVT_PLIST = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
  '<plist version="1.0">',
  '<dict>',
  '\t<key>PFVideoComplementMetadataVersionKey</key>',
  '\t<string>1</string>',
  '</dict>',
  '</plist>',
  '',
].join('\n')
// mebx 定时元数据样本：32 位大端的长度/版本前缀 + signed int8 的 0（封面帧标记）。
const TIMED_SAMPLE = Buffer.from([0, 0, 0, 9, 0, 0, 0, 1, 0])
const ITEM_1 = Buffer.from([0, 0, 0, 1]).toString('latin1')
const CONTAINERS = new Set(['moov', 'trak', 'mdia', 'minf', 'dinf', 'stbl', 'edts', 'tref', 'gmhd', 'udta', 'ilst'])
const MEBX_TRANSCODE_LIMIT = 3

const USAGE = `用法
  node livephoto.cjs <视频> [选项]

把导出视频（WebM 或 MP4）制作成 iOS 实况照片资源对：
  <name>.jpg + <name>.mov，并生成 manifest.json；
  同时打包 <name>.pvt.zip（可在 iPhone「文件」里解压后存入照片）。

选项
  --out <目录>          输出目录，默认 <视频目录>/<文件名>-live
  --name <名字>         输出文件名（不含后缀），默认取视频文件名
  --duration <秒>       取用的片段时长，默认 3 秒（不超过源视频时长）
  --start <秒>          片段在源视频中的起点，默认取源视频中间
  --still-time <秒>     封面帧在源视频中的绝对时间，默认取片段中点
  --crf <数值>          H.264 质量（越小越好），默认 16
  --preset <名称>       x264 预设（veryfast … slower），默认 medium
  --audio               保留音轨（转成 AAC）；默认丢弃音轨
  --force               允许覆盖已有的同名输出
  --help                显示帮助

示例
  node livephoto.cjs ./videos/shot.mp4
  node livephoto.cjs ./videos/shot.webm --duration 2.5 --still-time 1.2
  npm run render -- ./shot.json --out ./videos --format mp4 --live
`

function fail(message) {
  throw Error(message)
}

function canonicalUuid(value) {
  const text = String(value).toUpperCase()
  if (!/^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$/.test(text)) {
    fail('资源标识必须是标准 UUID，例如 3F2504E0-4F89-41D3-9A0C-0305E82C3301。')
  }
  return text
}

/* ------------------------------------------------------------------ *
 * 子进程工具：输出全部走临时文件，不依赖管道缓冲，也能在沙箱里工作。
 * ------------------------------------------------------------------ */

let toolSerial = 0
let toolDirectory = null

function runTool(command, args, {allowEmpty = false} = {}) {
  if (!toolDirectory) {
    toolDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'ipad-studio-live-tools-'))
    process.once('exit', () => {
      try {
        fs.rmSync(toolDirectory, {recursive: true, force: true})
      } catch {
        // 退出时临时目录清理失败不应影响已经生成的成片。
      }
    })
  }
  const outFile = path.join(toolDirectory, `tool-${++toolSerial}.out`)
  const errFile = path.join(toolDirectory, `tool-${++toolSerial}.err`)
  let result
  let outFd, errFd
  try {
    outFd = fs.openSync(outFile, 'w')
    errFd = fs.openSync(errFile, 'w')
    result = spawnSync(command, args, {stdio: ['ignore', outFd, errFd], windowsHide: true})
  } finally {
    if (outFd !== undefined) fs.closeSync(outFd)
    if (errFd !== undefined) fs.closeSync(errFd)
  }
  const stderr = fs.existsSync(errFile) ? fs.readFileSync(errFile, 'utf8') : ''
  const stdout = fs.existsSync(outFile) ? fs.readFileSync(outFile, 'utf8') : ''
  fs.rmSync(outFile, {force: true})
  fs.rmSync(errFile, {force: true})
  if (result.error) {
    if (result.error.code === 'ENOENT') {
      fail(`找不到 ${command}。请先安装 FFmpeg，并把它加入 PATH（Windows 可用 winget install Gyan.FFmpeg）。`)
    }
    fail(`无法启动 ${command}：${result.error.message}`)
  }
  if (result.status !== 0) {
    const tail = (stderr || stdout).trim().split(/\r?\n/).slice(-12).join('\n')
    fail(`${command} 执行失败（退出码 ${result.status}）。${tail ? '\n' + tail : ''}`)
  }
  if (!allowEmpty && !stdout.trim() && command === 'ffprobe') fail('ffprobe 没有返回媒体信息。')
  return {stdout, stderr}
}

function probe(mediaPath) {
  const {stdout} = runTool('ffprobe', [
    '-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', mediaPath,
  ])
  let info
  try {
    info = JSON.parse(stdout)
  } catch {
    fail('ffprobe 返回的媒体信息无法解析。')
  }
  if (!info || !Array.isArray(info.streams)) fail('ffprobe 没有返回轨道信息。')
  return info
}

function parseFraction(text) {
  const match = /^(\d+)\/(\d+)$/.exec(String(text || ''))
  if (!match) return null
  const num = Number(match[1]), den = Number(match[2])
  if (!Number.isFinite(num) || !Number.isFinite(den) || num <= 0 || den <= 0) return null
  return {num, den}
}

function finiteNumber(...candidates) {
  for (const candidate of candidates) {
    if (candidate === undefined || candidate === null || candidate === 'N/A') continue
    const value = Number(candidate)
    if (Number.isFinite(value)) return value
  }
  return null
}

function describeVideo(info, label) {
  const streams = info.streams.filter(stream => stream.codec_type === 'video' && stream.disposition?.attached_pic !== 1)
  if (streams.length !== 1) fail(`${label}需要且只能有一条视频轨，实际找到 ${streams.length} 条。`)
  const video = streams[0]
  const fps = parseFraction(video.avg_frame_rate) || parseFraction(video.r_frame_rate)
  if (!fps) fail(`无法确定${label}的帧率（avg_frame_rate=${video.avg_frame_rate || '无'}）。`)
  const width = finiteNumber(video.width), height = finiteNumber(video.height)
  if (!width || !height) fail(`${label}缺少有效的画面尺寸。`)
  const rotation = finiteNumber(
    video.side_data_list?.find(item => item.rotation !== undefined)?.rotation,
    video.tags?.rotate, 0,
  )
  if (rotation && Math.abs(rotation) > 0.01) {
    fail(`${label}带旋转标记（${rotation}°）。请先把画面转正，再做成实况。`)
  }
  const duration = finiteNumber(video.duration, info.format?.duration)
  return {video, fps, width, height, duration, streams, codec: video.codec_name}
}

/* ------------------------------------------------------------------ *
 * JPEG：在 SOI 之后写入 EXIF APP1；EXIF 中放 Apple MakerNote tag 17。
 * ------------------------------------------------------------------ */

function jpegSegments(jpeg) {
  if (!Buffer.isBuffer(jpeg) || jpeg.length < 4 || jpeg[0] !== 0xff || jpeg[1] !== 0xd8) {
    fail('封面不是有效的 JPEG。')
  }
  const segments = []
  let position = 2
  while (position + 4 <= jpeg.length) {
    if (jpeg[position] !== 0xff) break
    let marker = jpeg[position + 1]
    if (marker === 0xff) { position += 1; continue }
    if (marker === 0xda || marker === 0xd9) break
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { position += 2; continue }
    if (position + 4 > jpeg.length) break
    const length = jpeg.readUInt16BE(position + 2)
    if (length < 2 || position + 2 + length > jpeg.length) break
    segments.push({marker, start: position, end: position + 2 + length})
    position += 2 + length
  }
  return segments
}

function findExifSegment(jpeg) {
  return jpegSegments(jpeg).find(segment =>
    segment.marker === 0xe1 &&
    segment.end - segment.start >= 10 &&
    jpeg.toString('latin1', segment.start + 4, segment.start + 10) === 'Exif\0\0')
}

function readExifTiff(jpeg) {
  const segment = findExifSegment(jpeg)
  if (!segment) return null
  return jpeg.subarray(segment.start + 10, segment.end)
}

function buildTiff(options) {
  const {make = 'Apple', model = 'iPad Studio', width, height, makerNote} = options
  const ascii = text => Buffer.concat([Buffer.from(text, 'ascii'), Buffer.from([0])])

  // 每个 IFD：条目按 tag 升序。四字节以內的值直接写入条目，否则写偏移。
  function buildIfd(entries, startOffset) {
    const count = entries.length
    const dataStart = startOffset + 2 + count * 12 + 4
    let cursor = dataStart
    const body = []
    const chunks = []
    const sizes = entries.map(entry => {
      if (entry.data.length <= 4) return 0
      const at = cursor
      cursor += entry.data.length + (entry.data.length % 2)
      return at
    })
    const head = Buffer.alloc(2 + count * 12 + 4)
    head.writeUInt16BE(count, 0)
    entries.forEach((entry, index) => {
      const entryOffset = 2 + index * 12
      head.writeUInt16BE(entry.tag, entryOffset)
      head.writeUInt16BE(entry.type, entryOffset + 2)
      head.writeUInt32BE(entry.count, entryOffset + 4)
      if (entry.data.length <= 4) {
        entry.data.copy(head, entryOffset + 8)
      } else {
        const at = sizes[index]
        head.writeUInt32BE(at, entryOffset + 8)
        chunks.push({at, data: entry.data})
      }
    })
    let result = head
    for (const chunk of chunks) {
      const pad = (chunk.at - dataStart) - (result.length - head.length)
      if (pad > 0) result = Buffer.concat([result, Buffer.alloc(pad)])
      result = Buffer.concat([result, chunk.data])
    }
    if (result.length % 2) result = Buffer.concat([result, Buffer.alloc(1)])
    return {buffer: result, end: startOffset + result.length}
  }

  const tiff = Buffer.alloc(8)
  tiff.write('MM', 0, 'latin1')
  tiff.writeUInt16BE(0x002a, 2)
  tiff.writeUInt32BE(8, 4)

  const ifd0Start = 8
  const ifd0Tentative = buildIfd([
    {tag: 0x010f, type: 2, count: make.length + 1, data: ascii(make)},
    {tag: 0x0110, type: 2, count: model.length + 1, data: ascii(model)},
    {tag: 0x0112, type: 3, count: 1, data: Buffer.from([0, 1])},
    {tag: 0x8769, type: 4, count: 1, data: Buffer.alloc(4)},
  ], ifd0Start)
  const exifStart = ifd0Tentative.end
  const exifIfd = buildIfd([
    {tag: 0x9000, type: 7, count: 4, data: Buffer.from('0232', 'ascii')},
    {tag: 0x927c, type: 7, count: makerNote.length, data: makerNote},
    {tag: 0xa000, type: 7, count: 4, data: Buffer.from('0100', 'ascii')},
    {tag: 0xa001, type: 3, count: 1, data: Buffer.from([0, 1])},
    {tag: 0xa002, type: 4, count: 1, data: u32(width)},
    {tag: 0xa003, type: 4, count: 1, data: u32(height)},
  ], exifStart)
  // 回填 ExifIFD 指针：IFD0 最后一项的值字段（偏移相对于该 IFD 的起点）。
  ifd0Tentative.buffer.writeUInt32BE(exifStart, 2 + 3 * 12 + 8)
  return Buffer.concat([tiff, ifd0Tentative.buffer, exifIfd.buffer])
}

function appleMakerNote(assetId) {
  const identifier = canonicalUuid(assetId)
  const bytes = Buffer.from(identifier, 'ascii')
  const note = Buffer.alloc(69)
  note.write('Apple iOS\0', 0, 'latin1') // 10 字节
  note.writeUInt16BE(1, 10) // 版本
  note.write('MM', 12, 'latin1') // maker note 内部大端
  note.writeUInt16BE(1, 14) // IFD 条目数
  note.writeUInt16BE(0x0011, 16) // tag 17 = ContentIdentifier
  note.writeUInt16BE(2, 18) // ASCII
  note.writeUInt32BE(bytes.length + 1, 20) // 计数（含结尾 NUL）
  note.writeUInt32BE(32, 24) // 值偏移（相对 maker note 起点）
  note.writeUInt32BE(0, 28) // 下一个 IFD
  bytes.copy(note, 32)
  note[68] = 0
  return note
}

function injectAppleExif(jpeg, {assetId, width, height}) {
  const tiff = buildTiff({
    width, height, makerNote: appleMakerNote(assetId),
  })
  const payload = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff])
  if (payload.length + 2 > 0xffff) fail('EXIF 段过长，无法写入 JPEG。')
  const segment = Buffer.alloc(4 + payload.length)
  segment[0] = 0xff
  segment[1] = 0xe1
  segment.writeUInt16BE(payload.length + 2, 2)
  payload.copy(segment, 4)

  const segments = jpegSegments(jpeg)
  const existing = segments.filter(item =>
    item.marker === 0xe1 && jpeg.toString('latin1', item.start + 4, item.start + 10) === 'Exif\0\0')
  let insertAt = 2
  for (const item of segments) {
    if (item.marker === 0xe0) insertAt = item.end
    else break
  }
  if (existing.length) insertAt = existing[0].start
  const pieces = []
  pieces.push(jpeg.subarray(0, insertAt))
  pieces.push(segment)
  let tail = insertAt
  for (const item of existing) {
    if (item.start < insertAt) continue
    pieces.push(jpeg.subarray(tail, item.start))
    tail = item.end
  }
  pieces.push(jpeg.subarray(tail))
  return Buffer.concat(pieces)
}

/* ------------------------------------------------------------------ *
 * ISO-BMFF / QuickTime：解析、写 moov/meta、mebx 轨与 chunk offset 修正。
 * ------------------------------------------------------------------ */

function u16(...values) {
  const out = Buffer.alloc(2 * values.length)
  values.forEach((value, index) => out.writeUInt16BE(value & 0xffff, 2 * index))
  return out
}

function u32(...values) {
  const out = Buffer.alloc(4 * values.length)
  values.forEach((value, index) => out.writeUInt32BE(value >>> 0, 4 * index))
  return out
}

function i32(value) {
  const out = Buffer.alloc(4)
  out.writeInt32BE(value, 0)
  return out
}

function u64(value) {
  const out = Buffer.alloc(8)
  out.writeBigUInt64BE(BigInt(value), 0)
  return out
}

function fullbox(version = 0, flags = 0) {
  return Buffer.from([version & 0xff, (flags >> 16) & 0xff, (flags >> 8) & 0xff, flags & 0xff])
}

function atom(type, payload) {
  const kind = Buffer.isBuffer(type) ? type : Buffer.from(type, 'latin1')
  if (kind.length !== 4) fail('ISO-BMFF atom 类型必须是 4 字节。')
  const size = payload.length + 8
  if (size <= 0xffffffff) {
    const out = Buffer.allocUnsafe(size)
    out.writeUInt32BE(size, 0)
    kind.copy(out, 4)
    payload.copy(out, 8)
    return out
  }
  const out = Buffer.allocUnsafe(payload.length + 16)
  out.writeUInt32BE(1, 0)
  kind.copy(out, 4)
  out.writeBigUInt64BE(BigInt(payload.length + 16), 8)
  payload.copy(out, 16)
  return out
}

function parseAtoms(data, start = 0, end = data.length) {
  if (start < 0 || end > data.length || start > end) fail('ISO-BMFF 解析范围无效。')
  const result = []
  let position = start
  while (position < end) {
    if (position + 8 > end) fail('ISO-BMFF atom 头部不完整。')
    let size = data.readUInt32BE(position)
    const type = data.toString('latin1', position + 4, position + 8)
    let header = 8
    if (size === 1) {
      if (position + 16 > end) fail('ISO-BMFF 64 位 atom 头部不完整。')
      const wide = data.readBigUInt64BE(position + 8)
      if (wide > BigInt(Number.MAX_SAFE_INTEGER)) fail(`ISO-BMFF atom ${type} 过大。`)
      size = Number(wide)
      header = 16
    } else if (size === 0) {
      size = end - position
    }
    if (size < header || position + size > end) fail(`ISO-BMFF atom ${type} 超出文件边界。`)
    result.push({start: position, size, type, header, payloadStart: position + header, end: position + size})
    position += size
  }
  return result
}

function childAtoms(data, parent) {
  return parseAtoms(data, parent.payloadStart, parent.end)
}

function firstChild(data, parent, type) {
  return childAtoms(data, parent).find(item => item.type === type) || null
}

function walkAtoms(data, parent, visit) {
  for (const item of childAtoms(data, parent)) {
    visit(item)
    if (CONTAINERS.has(item.type)) walkAtoms(data, item, visit)
  }
}

function patchChunkOffsets(moov, delta) {
  const payload = Buffer.from(moov)
  const top = parseAtoms(payload)
  if (top.length !== 1 || top[0].type !== 'moov') fail('patchChunkOffsets 需要一个完整的 moov atom。')
  walkAtoms(payload, top[0], item => {
    if (item.type !== 'stco' && item.type !== 'co64') return
    const countAt = item.payloadStart + 4
    if (countAt + 4 > item.end) fail('MOV chunk offset 表不完整。')
    const count = payload.readUInt32BE(countAt)
    const wide = item.type === 'co64'
    const width = wide ? 8 : 4
    const entries = countAt + 4
    if (entries + count * width > item.end) fail('MOV chunk offset 条目超出 atom。')
    for (let index = 0; index < count; index++) {
      const position = entries + index * width
      if (wide) {
        const old = payload.readBigUInt64BE(position)
        const next = old + BigInt(delta)
        if (next < 0n || next > 0xffffffffffffffffn) fail('MOV chunk offset 调整后越界。')
        payload.writeBigUInt64BE(next, position)
      } else {
        const old = payload.readUInt32BE(position)
        const next = old + delta
        if (next < 0 || next > 0xffffffff) fail('MOV chunk offset 调整后越界。')
        payload.writeUInt32BE(next, position)
      }
    }
  })
  return payload
}

function movieTimescale(data, moov) {
  const mvhd = firstChild(data, moov, 'mvhd')
  if (!mvhd) fail('MOV 缺少 mvhd。')
  const version = data[mvhd.payloadStart]
  const position = mvhd.start + (version === 1 ? 28 : 20)
  if (position + 4 > mvhd.end) fail('MOV mvhd 不完整。')
  const timescale = data.readUInt32BE(position)
  if (timescale <= 0) fail('MOV 时间基无效。')
  return timescale
}

function trackId(data, trak) {
  const tkhd = firstChild(data, trak, 'tkhd')
  if (!tkhd) fail('MOV 轨道缺少 tkhd。')
  const version = data[tkhd.payloadStart]
  const position = tkhd.start + (version === 1 ? 28 : 20)
  if (position + 4 > tkhd.end) fail('MOV 轨道的 tkhd 不完整。')
  return data.readUInt32BE(position)
}

function trackHandler(data, trak) {
  const mdia = firstChild(data, trak, 'mdia')
  if (!mdia) return null
  const hdlr = firstChild(data, mdia, 'hdlr')
  if (!hdlr || hdlr.start + 20 > hdlr.end) return null
  return data.toString('latin1', hdlr.start + 16, hdlr.start + 20)
}

function buildContentIdentifierMeta(assetId) {
  const identifier = Buffer.from(canonicalUuid(assetId), 'ascii')
  const hdlr = atom('hdlr', Buffer.concat([
    fullbox(), Buffer.alloc(4), Buffer.from('mdta', 'latin1'), Buffer.alloc(12), Buffer.from([0, 0]),
  ]))
  const keyEntry = Buffer.concat([
    u32(8 + CONTENT_KEY.length), Buffer.from('mdta', 'latin1'), Buffer.from(CONTENT_KEY, 'ascii'),
  ])
  const keys = atom('keys', Buffer.concat([fullbox(), u32(1), keyEntry]))
  const data = atom('data', Buffer.concat([u32(1, 0), identifier]))
  const item = atom(Buffer.from([0, 0, 0, 1]), data)
  return atom('meta', Buffer.concat([hdlr, keys, atom('ilst', item)]))
}

function pascal(text) {
  const bytes = Buffer.from(text, 'latin1')
  if (bytes.length > 255) fail('QuickTime Pascal 字符串过长。')
  return Buffer.concat([Buffer.from([bytes.length]), bytes])
}

function buildTimedMetadataTrack({trackId: id, videoTrackId, timescale, coverTicks, sampleOffset, sampleTicks}) {
  const trackDuration = coverTicks + sampleTicks
  const matrix = Buffer.concat([u32(0x00010000, 0, 0, 0, 0x00010000, 0, 0, 0, 0x40000000)])
  const tkhd = atom('tkhd', Buffer.concat([
    fullbox(0, 0x0f),
    u32(0, 0, id, 0, trackDuration),
    Buffer.alloc(8),
    u16(0, 0, 0, 0),
    matrix,
    u32(0, 0),
  ]))

  const edits = []
  if (coverTicks) edits.push(Buffer.concat([u32(coverTicks), i32(-1), u16(1, 0)]))
  edits.push(Buffer.concat([u32(sampleTicks), i32(0), u16(1, 0)]))
  const elst = atom('elst', Buffer.concat([fullbox(), u32(edits.length), ...edits]))
  const edts = atom('edts', elst)
  const tref = atom('tref', atom('cdsc', u32(videoTrackId)))

  const mdhd = atom('mdhd', Buffer.concat([
    fullbox(), u32(0, 0, timescale, sampleTicks), u16(0x55c4, 0),
  ]))
  const hdlr = atom('hdlr', Buffer.concat([
    fullbox(), Buffer.from('mhlrmetaappl', 'latin1'), u32(1, 0), pascal('Core Media Metadata'),
  ]))

  const gmin = atom('gmin', Buffer.concat([fullbox(), u16(0x0040, 0x8000, 0x8000, 0x8000, 0, 0)]))
  const gmhd = atom('gmhd', gmin)
  const dataHdlr = atom('hdlr', Buffer.concat([
    fullbox(), Buffer.from('dhlralisappl', 'latin1'), u32(0, 0), pascal('Core Media Data Handler'),
  ]))
  const alias = atom('alis', fullbox(0, 1))
  const dref = atom('dref', Buffer.concat([fullbox(), u32(1), alias]))
  const dinf = atom('dinf', dref)

  const keyd = atom('keyd', Buffer.concat([Buffer.from('mdta', 'latin1'), Buffer.from(STILL_TIME_KEY, 'ascii')]))
  const dtyp = atom('dtyp', Buffer.concat([fullbox(), u32(0x41)]))
  const keyRecord = Buffer.concat([u32(8 + keyd.length + dtyp.length, 1), keyd, dtyp])
  const keys = atom('keys', keyRecord)
  const mebx = atom('mebx', Buffer.concat([Buffer.alloc(6), u16(1), keys]))
  const stsd = atom('stsd', Buffer.concat([fullbox(), u32(1), mebx]))
  const stts = atom('stts', Buffer.concat([fullbox(), u32(1, 1, sampleTicks)]))
  const stsc = atom('stsc', Buffer.concat([fullbox(), u32(1, 1, 1, 1)]))
  const stsz = atom('stsz', Buffer.concat([fullbox(), u32(0, 1), u32(TIMED_SAMPLE.length)]))
  const chunkOffsets = sampleOffset <= 0xffffffff
    ? atom('stco', Buffer.concat([fullbox(), u32(1, sampleOffset)]))
    : atom('co64', Buffer.concat([fullbox(), u32(1), u64(sampleOffset)]))
  const stbl = atom('stbl', Buffer.concat([stsd, stts, stsc, stsz, chunkOffsets]))
  const minf = atom('minf', Buffer.concat([gmhd, dataHdlr, dinf, stbl]))
  const mdia = atom('mdia', Buffer.concat([mdhd, hdlr, minf]))
  return atom('trak', Buffer.concat([tkhd, edts, tref, mdia]))
}

function topRequired(data) {
  const top = parseAtoms(data)
  const ftyp = top.find(item => item.type === 'ftyp')
  const mdat = top.find(item => item.type === 'mdat')
  const moov = top.find(item => item.type === 'moov')
  if (!ftyp || !mdat || !moov) fail('MOV 必须包含 ftyp、mdat 和 moov。')
  return {top, ftyp, mdat, moov}
}

/**
 * 往 ffmpeg 输出的 H.264 MOV（单 mdat、无 moof）里写入实况元数据。
 * 返回新的完整文件 Buffer；不改动画面码流。
 */
function writeLiveMov(source, {assetId, stillTime, duration, fps}) {
  const identifier = canonicalUuid(assetId)
  if (!(duration > 0) || !(stillTime >= 0) || stillTime > duration) {
    fail('封面时刻必须位于视频片段内。')
  }
  const {top, mdat, moov} = topRequired(source)
  if (top.filter(item => item.type === 'mdat').length !== 1 || top.some(item => item.type === 'moof')) {
    fail('仅支持非分片、单一 mdat 的 ffmpeg MOV 输出。')
  }
  if (!(fps > 0)) fail('帧率必须大于 0。')
  const timescale = movieTimescale(source, moov)
  const tracks = childAtoms(source, moov).filter(item => item.type === 'trak')
  const ids = tracks.map(item => trackId(source, item))
  const video = tracks.find(item => trackHandler(source, item) === 'vide')
  if (!video) fail('MOV 中没有可关联的视频轨。')
  const videoTrackId = trackId(source, video)
  const metadataTrackId = Math.max(0, ...ids) + 1

  let coverTicks = Math.round(stillTime * timescale)
  const maxTick = Math.max(0, Math.round(duration * timescale) - 1)
  coverTicks = Math.min(Math.max(0, coverTicks), maxTick)
  const sampleTicks = Math.max(1, Math.round(timescale / fps))

  const prefix = Buffer.concat(top.filter(item => item.type !== 'mdat' && item.type !== 'moov').map(item => source.subarray(item.start, item.end)))
  const oldMedia = source.subarray(mdat.payloadStart, mdat.end)
  const newMdat = atom('mdat', Buffer.concat([oldMedia, TIMED_SAMPLE]))
  const newMediaStart = prefix.length + (newMdat.readUInt32BE(0) === 1 ? 16 : 8)
  const delta = newMediaStart - mdat.payloadStart
  const sampleOffset = newMediaStart + oldMedia.length

  const patchedMoov = patchChunkOffsets(source.subarray(moov.start, moov.end), delta)
  const parsedPatched = parseAtoms(patchedMoov)[0]
  const mvhd = firstChild(patchedMoov, parsedPatched, 'mvhd')
  if (!mvhd || mvhd.end - 4 < mvhd.start) fail('MOV 缺少可更新的 mvhd。')
  patchedMoov.writeUInt32BE(metadataTrackId + 1, mvhd.end - 4)
  const originalChildren = patchedMoov.subarray(parsedPatched.payloadStart, parsedPatched.end)
  const additions = Buffer.concat([
    buildContentIdentifierMeta(identifier),
    buildTimedMetadataTrack({trackId: metadataTrackId, videoTrackId, timescale, coverTicks, sampleOffset, sampleTicks}),
  ])
  const newMoov = atom('moov', Buffer.concat([originalChildren, additions]))
  return Buffer.concat([prefix, newMdat, newMoov])
}

function firstChunkOffset(data, trak) {
  const mdia = firstChild(data, trak, 'mdia')
  const minf = mdia ? firstChild(data, mdia, 'minf') : null
  const stbl = minf ? firstChild(data, minf, 'stbl') : null
  if (!stbl) fail('MOV 轨道缺少 sample table。')
  const table = firstChild(data, stbl, 'stco') || firstChild(data, stbl, 'co64')
  if (!table) fail('MOV 轨道缺少 chunk offset。')
  const count = data.readUInt32BE(table.payloadStart + 4)
  if (count < 1) fail('MOV chunk offset 为空。')
  if (table.type === 'stco') return data.readUInt32BE(table.payloadStart + 8)
  return Number(data.readBigUInt64BE(table.payloadStart + 8))
}

function coverTicksFromEdts(data, trak) {
  const edts = firstChild(data, trak, 'edts')
  const elst = edts ? firstChild(data, edts, 'elst') : null
  if (!elst) return 0
  const version = data[elst.payloadStart]
  const count = data.readUInt32BE(elst.payloadStart + 4)
  const position = elst.payloadStart + 8
  if (count < 1) return 0
  if (version === 0) {
    const duration = data.readUInt32BE(position)
    const mediaTime = data.readInt32BE(position + 4)
    if (mediaTime === -1) return duration
  } else {
    const duration = data.readBigUInt64BE(position)
    const mediaTime = data.readBigInt64BE(position + 8)
    if (mediaTime === -1n) return Number(duration)
  }
  return 0
}

/** 从字节读回 JPEG 的 Apple content identifier。 */
function inspectLiveJpeg(jpeg) {
  const tiff = readExifTiff(jpeg)
  if (!tiff) fail('JPEG 缺少 EXIF APP1 段。')
  if (tiff.toString('latin1', 0, 2) !== 'MM' || tiff.readUInt16BE(2) !== 0x002a) fail('JPEG EXIF 的 TIFF 头无效。')
  const ifd0Offset = tiff.readUInt32BE(4)
  const ifd0Count = tiff.readUInt16BE(ifd0Offset)
  let exifOffset = 0
  for (let index = 0; index < ifd0Count; index++) {
    const entry = ifd0Offset + 2 + index * 12
    if (tiff.readUInt16BE(entry) === 0x8769) exifOffset = tiff.readUInt32BE(entry + 8)
  }
  if (!exifOffset) fail('JPEG 缺少 ExifIFD 指针。')
  const exifCount = tiff.readUInt16BE(exifOffset)
  let makerNote = null
  for (let index = 0; index < exifCount; index++) {
    const entry = exifOffset + 2 + index * 12
    if (tiff.readUInt16BE(entry) !== 0x927c) continue
    if (tiff.readUInt16BE(entry + 2) !== 7) fail('JPEG 的 MakerNote 类型不是 UNDEFINED (7)。')
    const count = tiff.readUInt32BE(entry + 4)
    const offset = tiff.readUInt32BE(entry + 8)
    makerNote = tiff.subarray(offset, offset + count)
  }
  if (!makerNote || makerNote.length < 69) fail('JPEG 缺少 Apple MakerNote。')
  if (makerNote.toString('latin1', 0, 10) !== 'Apple iOS\0' || makerNote.toString('latin1', 12, 14) !== 'MM') {
    fail('JPEG 的 Apple MakerNote 头无效。')
  }
  const count = makerNote.readUInt16BE(14)
  let value = null
  for (let index = 0; index < count; index++) {
    const entry = 16 + index * 12
    if (entry + 12 > makerNote.length) fail('JPEG 的 MakerNote 条目超出范围。')
    if (makerNote.readUInt16BE(entry) !== 0x0011) continue
    const valueCount = makerNote.readUInt32BE(entry + 4)
    const valueOffset = makerNote.readUInt32BE(entry + 8)
    value = makerNote.subarray(valueOffset, valueOffset + valueCount)
  }
  if (!value) fail('JPEG 的 Apple MakerNote 缺少 tag 17。')
  const text = value.toString('ascii').replace(/\0+$/, '')
  return canonicalUuid(text)
}

/** 从字节读回 MOV 的 content identifier、封面时间和关键偏移。 */
function inspectLiveMov(mov) {
  const {top, mdat, moov} = topRequired(mov)
  if (top.filter(item => item.type === 'mdat').length !== 1) fail('成品 MOV 必须只有一个 mdat。')
  const timescale = movieTimescale(mov, moov)
  const expectedKeys = Buffer.concat([
    fullbox(), u32(1), u32(8 + CONTENT_KEY.length), Buffer.from('mdta', 'latin1'), Buffer.from(CONTENT_KEY, 'ascii'),
  ])
  const values = []
  for (const meta of childAtoms(mov, moov).filter(item => item.type === 'meta')) {
    const keys = firstChild(mov, meta, 'keys')
    const ilst = firstChild(mov, meta, 'ilst')
    if (!keys || !ilst) continue
    if (!mov.subarray(keys.payloadStart, keys.end).equals(expectedKeys)) continue
    const entry = firstChild(mov, ilst, ITEM_1)
    const data = entry ? firstChild(mov, entry, 'data') : null
    if (!data) continue
    if (data.payloadStart + 8 > data.end || mov.readUInt32BE(data.payloadStart) !== 1 || mov.readUInt32BE(data.payloadStart + 4) !== 0) continue
    values.push(canonicalUuid(mov.toString('ascii', data.payloadStart + 8, data.end)))
  }
  if (values.length !== 1) fail(`MOV 应恰好包含一条 content.identifier，实际 ${values.length} 条。`)
  const tracks = childAtoms(mov, moov).filter(item => item.type === 'trak')
  const video = tracks.find(item => trackHandler(mov, item) === 'vide')
  const metadata = tracks.find(item => trackHandler(mov, item) === 'meta' && mov.subarray(item.start, item.end).includes(Buffer.from(STILL_TIME_KEY, 'ascii')))
  if (!video || !metadata) fail('MOV 缺少视频轨或 still-image-time 元数据轨。')
  const metadataOffset = firstChunkOffset(mov, metadata)
  if (metadataOffset + TIMED_SAMPLE.length > mov.length) fail('MOV 的 still-image-time 样本越界。')
  if (!mov.subarray(metadataOffset, metadataOffset + 8).equals(TIMED_SAMPLE.subarray(0, 8))) fail('MOV 的 still-image-time 样本结构无效。')
  const sampleValue = mov.readInt8(metadataOffset + 8)
  return {
    assetId: values[0],
    stillTime: coverTicksFromEdts(mov, metadata) / timescale,
    videoTrackId: trackId(mov, video),
    metadataTrackId: trackId(mov, metadata),
    videoChunkOffset: firstChunkOffset(mov, video),
    metadataChunkOffset: metadataOffset,
    sampleValue,
    timescale,
    videoHandler: trackHandler(mov, video),
    metadataHandler: trackHandler(mov, metadata),
  }
}

/* ------------------------------------------------------------------ *
 * 验证与主流程
 * ------------------------------------------------------------------ */

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex')
}

function checkIsh(value, target, tolerance) {
  return Math.abs(value - target) <= tolerance
}

function verifyOutput({jpgPath, movPath, jpeg, mov, assetId, coverTime, duration, fps, width, height}) {
  const jpegId = inspectLiveJpeg(jpeg)
  if (jpegId !== assetId) fail('JPEG 与 MOV 的 content identifier 不一致。')
  const info = inspectLiveMov(mov)
  if (info.assetId !== assetId) fail('MOV 的 content identifier 与生成的 UUID 不一致。')
  if (info.sampleValue !== 0) fail('MOV 的 still-image-time 样本值不是 0。')
  if (!checkIsh(info.stillTime, coverTime, 1 / 60000)) fail('MOV 的封面时间与请求不一致。')
  if (info.metadataHandler !== 'meta' || info.videoHandler !== 'vide') fail('MOV 的轨道 handler 无效。')

  // 1) ffprobe 应把 mebx 轨识别成一个定时数据包，时间和时长与写入一致。
  const videoProbe = probe(movPath)
  const videoStreams = videoProbe.streams.filter(stream => stream.codec_type === 'video')
  if (videoStreams.length !== 1 || videoStreams[0].codec_name !== 'h264') fail('成品 MOV 不是单条 H.264 视频轨。')
  const vs = videoStreams[0]
  if (Number(vs.width) !== width || Number(vs.height) !== height) fail('成品 MOV 的尺寸与封面不一致。')
  if (finiteNumber(vs.start_time, 0) > 0.0001) fail('成品 MOV 的时间线不是从 0 开始。')
  const dataStreams = videoProbe.streams.filter(stream => stream.codec_type === 'data')
  if (dataStreams.length !== 1 || dataStreams[0].codec_tag_string !== 'mebx') {
    fail('ffprobe 没有找到唯一的 mebx 元数据轨。')
  }
  const packets = JSON.parse(runTool('ffprobe', [
    '-v', 'error', '-select_streams', 'd', '-show_packets', '-of', 'json', movPath,
  ]).stdout).packets
  if (!packets || packets.length !== 1) fail('ffprobe 读到的 still-image-time 数据包数量不是 1。')
  const ptsTime = Number(packets[0].pts_time), packetDuration = Number(packets[0].duration_time)
  if (!Number.isFinite(ptsTime) || !checkIsh(ptsTime, coverTime, 1 / 60000)) fail('ffprobe 读到的封面时间不一致。')
  if (!Number.isFinite(packetDuration) || !checkIsh(packetDuration, 1 / fps, 2 / 60000)) fail('ffprobe 读到的元数据样本时长不一致。')

  // 2) 完整解码一遍视频，确认元数据写入没有破坏 moov 与码流。
  runTool('ffmpeg', ['-hide_banner', '-v', 'error', '-xerror', '-nostdin', '-i', movPath, '-map', '0:v:0', '-f', 'null', '-'])

  const actualDuration = finiteNumber(vs.duration, videoProbe.format?.duration)
  return {info, videoStream: vs, actualDuration, ffprobePts: ptsTime, ffprobePacketDuration: packetDuration}
}

/* ------------------------------------------------------------------ *
 * .pvt 资源包：把一对 JPG/MOV 与 metadata.plist 装进一个目录并打成 zip。
 * iPhone「文件」App 解压 zip 后，点 .pvt 文件夹 → 分享 → 存储到照片。
 * 包内结构与 sfj68/live-photo-maker 在 iOS 18.7 实测通过的包一致。
 * ------------------------------------------------------------------ */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1)
    table[n] = c >>> 0
  }
  return table
})()

function crc32(buffer) {
  let crc = 0xffffffff
  for (let index = 0; index < buffer.length; index++) crc = CRC_TABLE[(crc ^ buffer[index]) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

/** STORE（不压缩）ZIP；与 iOS 文件 App 的实测资源包保持同样的字段布局。 */
function buildZipStore(entries, when = new Date()) {
  const time = (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1)
  const date = ((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate()
  const locals = []
  const centrals = []
  let offset = 0
  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8')
    const data = entry.data ?? Buffer.alloc(0)
    const directory = entry.name.endsWith('/')
    const crc = crc32(data)
    const local = Buffer.alloc(30 + name.length)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(10, 4)
    local.writeUInt16LE(0x0800, 6)
    local.writeUInt16LE(0, 8)
    local.writeUInt16LE(time & 0xffff, 10)
    local.writeUInt16LE(date & 0xffff, 12)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(data.length, 18)
    local.writeUInt32LE(data.length, 22)
    local.writeUInt16LE(name.length, 26)
    local.writeUInt16LE(0, 28)
    name.copy(local, 30)
    const central = Buffer.alloc(46 + name.length)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(0x031e, 4)
    central.writeUInt16LE(10, 6)
    central.writeUInt16LE(0x0800, 8)
    central.writeUInt16LE(0, 10)
    central.writeUInt16LE(time & 0xffff, 12)
    central.writeUInt16LE(date & 0xffff, 14)
    central.writeUInt32LE(crc, 16)
    central.writeUInt32LE(data.length, 20)
    central.writeUInt32LE(data.length, 24)
    central.writeUInt16LE(name.length, 28)
    central.writeUInt16LE(0, 30)
    central.writeUInt16LE(0, 32)
    central.writeUInt16LE(0, 34)
    central.writeUInt16LE(0, 36)
    central.writeUInt32LE(directory ? ((0o40755 << 16) | 0x10) >>> 0 : (0o100644 << 16) >>> 0, 38)
    central.writeUInt32LE(offset, 42)
    name.copy(central, 46)
    locals.push(local, data)
    centrals.push(central)
    offset += local.length + data.length
  }
  const centralDirectory = Buffer.concat(centrals)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(0, 4)
  end.writeUInt16LE(0, 6)
  end.writeUInt16LE(entries.length, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(centralDirectory.length, 12)
  end.writeUInt32LE(offset, 16)
  end.writeUInt16LE(0, 20)
  return Buffer.concat([...locals, centralDirectory, end])
}

function buildPvtEntries(name, jpeg, mov) {
  const folder = name + '.pvt'
  return [
    {name: folder + '/', data: Buffer.alloc(0)},
    {name: folder + '/' + name + '.JPG', data: jpeg},
    {name: folder + '/' + name + '.MOV', data: mov},
    {name: folder + '/metadata.plist', data: Buffer.from(PVT_PLIST, 'utf8')},
  ]
}

/** 逐条回读 STORE zip：CRC、压缩方式、条目名和字节内容都必须一致。 */
function verifyPvtZip(zip, entries) {
  const seen = new Map()
  let offset = 0
  while (offset + 30 <= zip.length && zip.readUInt32LE(offset) === 0x04034b50) {
    const method = zip.readUInt16LE(offset + 8)
    const crc = zip.readUInt32LE(offset + 14)
    const compressed = zip.readUInt32LE(offset + 18)
    const uncompressed = zip.readUInt32LE(offset + 22)
    const nameLength = zip.readUInt16LE(offset + 26)
    const extraLength = zip.readUInt16LE(offset + 28)
    const name = zip.toString('utf8', offset + 30, offset + 30 + nameLength)
    const dataStart = offset + 30 + nameLength + extraLength
    const dataEnd = dataStart + compressed
    if (method !== 0 || compressed !== uncompressed || dataEnd > zip.length) fail('.pvt ZIP 的条目结构无效。')
    const data = zip.subarray(dataStart, dataEnd)
    if (crc32(data) !== crc) fail('.pvt ZIP 的 CRC 校验失败。')
    seen.set(name, data)
    offset = dataEnd
  }
  if (offset + 4 > zip.length || zip.readUInt32LE(offset) !== 0x02014b50) fail('.pvt ZIP 缺少中央目录。')
  if (seen.size !== entries.length) fail('.pvt ZIP 的条目数量不匹配。')
  for (const entry of entries) {
    const data = seen.get(entry.name)
    if (!data || !data.equals(entry.data ?? Buffer.alloc(0))) fail('.pvt ZIP 的条目内容不匹配：' + entry.name)
  }
  return true
}

function formatSeconds(value) {
  return Number(value.toFixed(6)).toString()
}

/**
 * 把一条视频转成 Apple 实况照片资源对。
 * @param {string} input 视频文件（WebM/MP4 等 ffmpeg 能读的格式）
 * @param {object} [options]
 * @returns {{photo:string, video:string, manifest:string, identifier:string, coverTime:number, duration:number, fps:number, width:number, height:number}}
 */
function makeLivePhoto(input, options = {}) {
  const source = path.resolve(input)
  if (!fs.existsSync(source) || !fs.statSync(source).isFile()) fail('找不到输入视频：' + source)
  const sourceInfo = probe(source)
  const described = describeVideo(sourceInfo, '输入视频')
  const {video, fps, width, height, duration: sourceDuration} = described
  if (!(sourceDuration > 0)) fail('无法确定输入视频的时长。')
  if (width % 2 !== 0 || height % 2 !== 0) fail(`H.264/yuv420p 需要偶数尺寸，输入是 ${width}×${height}。`)
  const fpsValue = fps.num / fps.den
  if (fpsValue > 240) fail('帧率超过 240 fps，不适合做成实况。')

  const requestedDuration = options.duration ?? MEBX_TRANSCODE_LIMIT
  if (!(requestedDuration > 0)) fail('--duration 必须大于 0。')
  let clipDuration = Math.min(requestedDuration, sourceDuration)
  let totalFrames = Math.max(1, Math.round(clipDuration * fpsValue))
  const sourceFrames = finiteNumber(video.nb_frames)
  if (sourceFrames && sourceFrames > 0) totalFrames = Math.min(totalFrames, Math.round(sourceFrames))

  let startFrame
  if (options.start !== undefined && options.start !== null) {
    if (!(options.start >= 0)) fail('--start 不能为负数。')
    startFrame = Math.round(options.start * fpsValue)
  } else if (sourceDuration * fpsValue - totalFrames > 1.5) {
    startFrame = Math.max(0, Math.floor((sourceDuration * fpsValue - totalFrames) / 2))
  } else {
    startFrame = 0
  }
  if (sourceFrames && startFrame + totalFrames > Math.round(sourceFrames) + 1) {
    fail('起点和时长超出了输入视频的范围。')
  }
  const startTime = startFrame / fpsValue

  let stillIndex
  if (options.stillTime !== undefined && options.stillTime !== null) {
    stillIndex = Math.round((options.stillTime - startTime) * fpsValue)
    // 片段末尾的时刻会四舍五入到“下一帧”，落回最后一帧即可。
    if (stillIndex === totalFrames && options.stillTime <= startTime + totalFrames / fpsValue + 1e-6) {
      stillIndex = totalFrames - 1
    }
    if (stillIndex < 0 || stillIndex >= totalFrames) fail('--still-time 必须位于所取片段之内。')
  } else {
    stillIndex = Math.floor(totalFrames / 2)
  }

  const outDir = path.resolve(options.out ?? path.join(path.dirname(source), path.parse(source).name + '-live'))
  const name = options.name ?? path.parse(source).name
  if (!name || /[\\/:*?"<>|]/.test(name) || name === '.' || name === '..') fail('--name 必须是合法的文件名（不含路径和后缀）。')
  const jpgPath = path.join(outDir, name + '.jpg')
  const movPath = path.join(outDir, name + '.mov')
  const manifestPath = path.join(outDir, 'manifest.json')
  const pvtDir = path.join(outDir, name + '.pvt')
  const pvtZipPath = path.join(outDir, name + '.pvt.zip')
  if (!options.force) {
    for (const candidate of [jpgPath, movPath, manifestPath, pvtDir, pvtZipPath]) {
      if (fs.existsSync(candidate)) fail('输出已存在：' + candidate + '。请换 --out/--name，或加 --force。')
    }
  }

  fs.mkdirSync(outDir, {recursive: true})
  const previousToolDirectory = toolDirectory
  const scratch = fs.mkdtempSync(path.join(outDir, '.live-work-'))
  toolDirectory = scratch
  const progress = typeof options.onProgress === 'function' ? options.onProgress : () => {}
  let succeeded = false
  try {
    const clipPath = path.join(scratch, 'clip.mov')
    const coverPath = path.join(scratch, 'cover.jpg')
    const crf = options.crf ?? 16
    if (!Number.isFinite(crf) || crf < 0 || crf > 51) fail('--crf 必须是 0–51 的数字。')
    const preset = options.preset ?? 'medium'
    if (!/^[a-z]+$/.test(preset)) fail('--preset 不是有效的 x264 预设名。')
    const keepAudio = !!options.audio
    const audioStreams = sourceInfo.streams.filter(stream => stream.codec_type === 'audio')
    if (audioStreams.length && !keepAudio) {
      progress('输入带音轨；未加 --audio，本次会静音制作。')
    }

    progress(`转码 H.264（${width}×${height} · ${fps.num}/${fps.den} fps · ${totalFrames} 帧）…`)
    const encodeArgs = ['-hide_banner', '-loglevel', 'error', '-nostdin', '-y']
    if (startTime > 0) encodeArgs.push('-ss', formatSeconds(startTime))
    encodeArgs.push('-i', source, '-map', '0:v:0', '-sn', '-dn', '-map_metadata', '-1', '-map_chapters', '-1')
    if (keepAudio && audioStreams.length) {
      encodeArgs.push('-map', '0:a:0', '-c:a', 'aac', '-b:a', '160k')
    } else {
      encodeArgs.push('-an')
    }
    encodeArgs.push(
      '-t', formatSeconds(totalFrames / fpsValue),
      '-frames:v', String(totalFrames),
      '-vf', 'format=yuv420p',
      '-c:v', 'libx264', '-preset', preset, '-crf', String(crf), '-profile:v', 'high', '-pix_fmt', 'yuv420p',
      '-g', String(Math.max(1, Math.round(fpsValue))),
      '-r', `${fps.num}/${fps.den}`,
      '-write_tmcd', '0',
      '-movie_timescale', '60000',
      '-f', 'mov', clipPath,
    )
    runTool('ffmpeg', encodeArgs)

    const clipInfo = probe(clipPath)
    const clip = describeVideo(clipInfo, '转码片段')
    if (clip.codec !== 'h264') fail('转码结果不是 H.264。')
    if (clip.width !== width || clip.height !== height) fail('转码结果尺寸发生变化。')
    if (Math.abs(clip.fps.num / clip.fps.den - fpsValue) > 0.01) fail('转码结果的帧率与输入不一致。')
    let actualFrames = finiteNumber(clip.video.nb_frames)
    if (!actualFrames || actualFrames < 1) {
      const counted = probeCountFrames(clipPath)
      actualFrames = finiteNumber(counted.nb_read_frames)
    }
    if (!actualFrames || actualFrames < 1) actualFrames = Math.round(clip.duration * fpsValue)
    if (stillIndex >= actualFrames) {
      if (options.stillTime !== undefined && options.stillTime !== null) fail('--still-time 超出了实际编码出的帧数。')
      stillIndex = Math.max(0, actualFrames - 1)
    }
    const clipTimescale = finiteNumber(clip.video.duration, clip.duration)
    if (!(clipTimescale > 0)) fail('转码片段缺少时长。')
    const stillTime = stillIndex / fpsValue
    if (stillTime > clipTimescale + 0.0001) fail('封面时间超出了转码片段。')

    progress('抽取封面帧…')
    runTool('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-nostdin', '-y', '-i', clipPath,
      '-vf', `select=eq(n\\,${stillIndex})`, '-frames:v', '1', '-fps_mode', 'passthrough',
      '-an', '-pix_fmt', 'yuvj444p', '-q:v', '1', '-f', 'image2', coverPath,
    ])
    const rawCover = fs.readFileSync(coverPath)
    const assetId = crypto.randomUUID().toUpperCase()
    const liveJpeg = injectAppleExif(rawCover, {assetId, width, height})
    progress('写入 Live Photo 元数据…')
    const movBuffer = fs.readFileSync(clipPath)
    const liveMov = writeLiveMov(movBuffer, {assetId, stillTime, duration: clipTimescale, fps: fpsValue})

    fs.writeFileSync(jpgPath, liveJpeg)
    fs.writeFileSync(movPath, liveMov)
    progress('回读校验…')
    const checked = verifyOutput({
      jpgPath, movPath, jpeg: liveJpeg, mov: liveMov, assetId, coverTime: stillTime,
      duration: clipTimescale, fps: fpsValue, width, height,
    })

    progress('打包 iPhone 文件 App 导入包（.pvt.zip）…')
    const pvtEntries = buildPvtEntries(name, liveJpeg, liveMov)
    const pvtZip = buildZipStore(pvtEntries)
    if (!verifyPvtZip(pvtZip, pvtEntries)) fail('.pvt ZIP 回读失败。')
    fs.mkdirSync(pvtDir, {recursive: true})
    fs.writeFileSync(path.join(pvtDir, name + '.JPG'), liveJpeg)
    fs.writeFileSync(path.join(pvtDir, name + '.MOV'), liveMov)
    fs.writeFileSync(path.join(pvtDir, 'metadata.plist'), PVT_PLIST, 'utf8')
    fs.writeFileSync(pvtZipPath, pvtZip)

    const manifest = {
      format: 'apple-live-photo-pair',
      version: 1,
      identifier: assetId,
      photo: name + '.jpg',
      video: name + '.mov',
      pvt: {folder: name + '.pvt', zip: name + '.pvt.zip'},
      coverTime: checked.info.stillTime,
      coverFrame: stillIndex,
      duration: finiteNumber(checked.videoStream.duration, clipTimescale),
      fps: fpsValue,
      width,
      height,
      source: source,
      sourceClipStart: startTime,
      codec: 'h264',
      audio: keepAudio && audioStreams.length ? 'aac' : 'none',
      createdAt: new Date().toISOString(),
      sha256: {photo: sha256(liveJpeg), video: sha256(liveMov), pvtZip: sha256(pvtZip)},
      verification: {
        pairIdentifier: 'ok',
        jpegAppleMakerNote: 'ok',
        movieContentIdentifier: 'ok',
        timedMetadataTrack: 'ok',
        ffprobeTimedPacket: 'ok',
        ffmpegDecode: 'ok',
        pvtZip: 'ok',
        applePhotoKit: 'not_available',
        iphonePlayback: 'not_tested',
      },
    }
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8')
    succeeded = true
    return {
      photo: jpgPath, video: movPath, pvt: pvtDir, pvtZip: pvtZipPath,
      manifest: manifestPath, identifier: assetId,
      coverTime: checked.info.stillTime, duration: clipTimescale, fps: fpsValue,
      width, height, frames: actualFrames,
    }
  } finally {
    toolDirectory = previousToolDirectory
    fs.rmSync(scratch, {recursive: true, force: true})
    // 本次新建的输出若中途失败，不留下没有 manifest 的半成品。--force 时
    // 可能已经覆盖旧文件，无法恢复，因此保留现场便于排查。
    if (!succeeded && !options.force) {
      fs.rmSync(jpgPath, {force: true})
      fs.rmSync(movPath, {force: true})
      fs.rmSync(manifestPath, {force: true})
      fs.rmSync(pvtDir, {recursive: true, force: true})
      fs.rmSync(pvtZipPath, {force: true})
    }
  }
}

function probeCountFrames(file) {
  const {stdout} = runTool('ffprobe', [
    '-v', 'error', '-select_streams', 'v:0', '-count_frames',
    '-show_entries', 'stream=nb_read_frames', '-of', 'json', file,
  ])
  const parsed = JSON.parse(stdout)
  return parsed.streams?.[0] ?? {}
}

/* ------------------------------------------------------------------ *
 * CLI
 * ------------------------------------------------------------------ */

function printHelp() {
  process.stdout.write(USAGE)
}

function main() {
  let values, positionals
  try {
    ({values, positionals} = parseArgs({
      allowPositionals: true,
      options: {
        out: {type: 'string'},
        name: {type: 'string'},
        duration: {type: 'string'},
        start: {type: 'string'},
        'still-time': {type: 'string'},
        crf: {type: 'string'},
        preset: {type: 'string'},
        audio: {type: 'boolean'},
        force: {type: 'boolean'},
        help: {type: 'boolean'},
      },
    }))
  } catch (error) {
    fail(error.message + '\n\n' + USAGE)
  }
  if (values.help) { printHelp(); return }
  if (positionals.length !== 1) fail('需要且只能提供一个视频文件。\n\n' + USAGE)
  const numeric = (name, text) => {
    if (text === undefined) return undefined
    const value = Number(text)
    if (!Number.isFinite(value)) fail(`--${name} 需要数字，收到：${text}`)
    return value
  }
  const result = makeLivePhoto(positionals[0], {
    out: values.out,
    name: values.name,
    duration: numeric('duration', values.duration),
    start: numeric('start', values.start),
    stillTime: numeric('still-time', values['still-time']),
    crf: numeric('crf', values.crf),
    preset: values.preset,
    audio: values.audio,
    force: values.force,
    onProgress: message => console.error('· ' + message),
  })
  console.log(result.photo)
  console.log(result.video)
  console.log(result.pvtZip)
  console.log(result.manifest)
}

if (require.main === module) {
  try {
    main()
  } catch (error) {
    console.error('实况制作失败：' + (error && error.message ? error.message : error))
    process.exitCode = 1
  }
}

module.exports = {
  makeLivePhoto,
  inspectLiveJpeg,
  inspectLiveMov,
  injectAppleExif,
  writeLiveMov,
  appleMakerNote,
  buildContentIdentifierMeta,
  buildTimedMetadataTrack,
  buildPvtEntries,
  buildZipStore,
  verifyPvtZip,
  PVT_PLIST,
  parseAtoms,
  childAtoms,
  firstChild,
  probe,
  TIMED_SAMPLE,
}
