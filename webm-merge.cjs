// Merge WebM segments produced by render-cli.cjs (--range) into a single file.
// Segments share codec, resolution and tracks; only cluster timestamps are
// shifted and the Info duration is rewritten.
const ID = {
  ebml: 0x1a45dfa3,
  segment: 0x18538067,
  info: 0x1549a966,
  duration: 0x4489,
  tracks: 0x1654ae6b,
  cluster: 0x1f43b675,
  timecode: 0xe7,
  simpleBlock: 0xa3,
}

function idLength(byte) {
  let mask = 0x80
  for (let length = 1; length <= 4; length++, mask >>= 1) {
    if (byte & mask) return length
  }
  throw Error('无效的 EBML 元素 ID。')
}

function readSize(buf, pos) {
  let length = 1, mask = 0x80
  while (length <= 8 && !(buf[pos] & mask)) {
    length++
    mask >>= 1
  }
  if (length > 8) throw Error('无效的 EBML 大小字段。')
  let value = buf[pos] & (mask - 1)
  for (let i = 1; i < length; i++) value = value * 256 + buf[pos + i]
  return {length, value}
}

function encodeSize(size) {
  let width = 1
  while (size >= 2 ** (7 * width) - 1) width++
  const bytes = Buffer.alloc(width)
  let value = size
  for (let i = width - 1; i >= 0; i--) {
    bytes[i] = value & 0xff
    value = Math.floor(value / 256)
  }
  bytes[0] |= 1 << (8 - width)
  return bytes
}

function uintBytes(value) {
  if (value === 0) return Buffer.from([0])
  const bytes = []
  let v = value
  while (v > 0) {
    bytes.unshift(v & 0xff)
    v = Math.floor(v / 256)
  }
  return Buffer.from(bytes)
}

function readUint(buf, start, end) {
  let value = 0
  for (let i = start; i < end; i++) value = value * 256 + buf[i]
  return value
}

function element(idBytes, payload) {
  return Buffer.concat([Buffer.from(idBytes), encodeSize(payload.length), payload])
}

function parseElement(buf, pos) {
  if (pos >= buf.length) throw Error('EBML 数据意外结束。')
  const idLen = idLength(buf[pos])
  if (pos + idLen > buf.length) throw Error('EBML 元素 ID 截断。')
  let id = 0
  for (let i = 0; i < idLen; i++) id = id * 256 + buf[pos + i]
  const size = readSize(buf, pos + idLen)
  const dataStart = pos + idLen + size.length
  const dataEnd = dataStart + size.value
  if (dataEnd > buf.length) throw Error('EBML 元素长度超出文件范围。')
  return {id, start: pos, dataStart, dataEnd}
}

function parseChildren(buf, start, end) {
  const list = []
  let pos = start
  while (pos < end) {
    const el = parseElement(buf, pos)
    if (el.dataEnd > end) throw Error('EBML 子元素超出父元素范围。')
    list.push(el)
    pos = el.dataEnd
  }
  if (pos !== end) throw Error('EBML 子元素未对齐。')
  return list
}

function mergeWebmParts(parts, {fps, frames}) {
  if (!parts.length) throw Error('没有可合并的分段。')
  if (!(fps > 0)) throw Error('帧率无效。')
  const first = parts[0].buffer
  const top = parseChildren(first, 0, first.length)
  const ebmlEl = top.find(el => el.id === ID.ebml)
  const segmentEl = top.find(el => el.id === ID.segment)
  if (!ebmlEl || !segmentEl) throw Error('分段不是有效的 WebM 文件。')
  const header = first.slice(ebmlEl.start, ebmlEl.dataEnd)
  const firstKids = parseChildren(first, segmentEl.dataStart, segmentEl.dataEnd)
  const infoEl = firstKids.find(el => el.id === ID.info)
  const tracksEl = firstKids.find(el => el.id === ID.tracks)
  if (!infoEl || !tracksEl) throw Error('WebM 分段缺少 Info 或 Tracks。')
  const infoKids = parseChildren(first, infoEl.dataStart, infoEl.dataEnd)
  const infoPayload = []
  let hasDuration = false
  for (const kid of infoKids) {
    if (kid.id === ID.duration) {
      const data = Buffer.alloc(8)
      data.writeDoubleBE(frames * 1000 / fps, 0)
      infoPayload.push(Buffer.from([0x44, 0x89]), encodeSize(8), data)
      hasDuration = true
    } else {
      infoPayload.push(first.slice(kid.start, kid.dataEnd))
    }
  }
  if (!hasDuration) {
    const data = Buffer.alloc(8)
    data.writeDoubleBE(frames * 1000 / fps, 0)
    infoPayload.push(Buffer.from([0x44, 0x89]), encodeSize(8), data)
  }
  const info = element([0x15, 0x49, 0xa9, 0x66], Buffer.concat(infoPayload))
  const tracks = first.slice(tracksEl.start, tracksEl.dataEnd)
  const clusters = []
  let blocks = 0
  for (const part of parts) {
    const buf = part.buffer
    const partTop = parseChildren(buf, 0, buf.length)
    const seg = partTop.find(el => el.id === ID.segment)
    if (!seg) throw Error('WebM 分段结构无效。')
    const offset = Math.round(part.startFrame * 1000 / fps)
    for (const kid of parseChildren(buf, seg.dataStart, seg.dataEnd)) {
      if (kid.id !== ID.cluster) continue
      const clusterKids = parseChildren(buf, kid.dataStart, kid.dataEnd)
      const payload = []
      let seenTimecode = false
      for (const ck of clusterKids) {
        if (ck.id === ID.timecode) {
          const timecode = readUint(buf, ck.dataStart, ck.dataEnd) + offset
          payload.push(element([0xe7], uintBytes(timecode)))
          seenTimecode = true
        } else {
          if (ck.id === ID.simpleBlock) blocks++
          payload.push(buf.slice(ck.start, ck.dataEnd))
        }
      }
      if (!seenTimecode) throw Error('WebM Cluster 缺少时间码。')
      clusters.push(element([0x1f, 0x43, 0xb6, 0x75], Buffer.concat(payload)))
    }
  }
  if (frames !== undefined && blocks !== frames) {
    throw Error(`分段帧数不一致：应有 ${frames} 帧，实际 ${blocks} 帧。`)
  }
  const segment = element([0x18, 0x53, 0x80, 0x67], Buffer.concat([info, tracks, ...clusters]))
  return Buffer.concat([header, segment])
}

module.exports = {mergeWebmParts}
