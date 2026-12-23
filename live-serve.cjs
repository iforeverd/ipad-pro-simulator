#!/usr/bin/env node
'use strict'

/**
 * 局域网实况照片库：递归读取导出目录里的 manifest.json，把每个
 * 「apple-live-photo-pair」目录展示成一个可预览、可下载的网页。
 *
 *   /                    网页界面（live-gallery.html）
 *   /api/livephotos      当前目录里的全部实况（JSON）
 *   /file/<相对路径>     封面/影片/清单（inline，支持 Range，供页面预览）
 *   /download/<相对路径> 附件下载（.pvt.zip / JPG / MOV / manifest）
 *
 * 只读，不提供上传或删除；监听 0.0.0.0 供同一 Wi-Fi 下的 iPhone Safari 访问。
 */

const crypto = require('node:crypto')
const fs = require('node:fs')
const http = require('node:http')
const os = require('node:os')
const path = require('node:path')
const {parseArgs} = require('node:util')

const USAGE = `用法
  node live-serve.cjs [目录] [选项]

默认把 ./videos 下所有已生成的实况（含 manifest.json 的目录）列成一个
手机和电脑都能打开的网页；可点按预览，并下载 .pvt.zip 到 iPhone「文件」。

选项
  --port <端口>     监听端口，默认 8787（占用时自动试下一个端口）
  --host <地址>     监听地址，默认 0.0.0.0（局域网内其他设备可访问）
  --help            显示帮助

示例
  npm run live:serve -- ./videos
  node live-serve.cjs ./videos --port 9000
`

const GALLERY_FILE = path.join(__dirname, 'live-gallery.html')
const MIME = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.mov': 'video/quicktime',
  '.mp4': 'video/mp4',
  '.json': 'application/json; charset=utf-8',
  '.zip': 'application/zip',
}

function fail(message) {
  throw Error(message)
}

function encodeRelative(relative) {
  return relative.split('/').map(encodeURIComponent).join('/')
}

function isInside(root, candidate) {
  return candidate === root || candidate.startsWith(root.endsWith(path.sep) ? root : root + path.sep)
}

function safeMember(value) {
  return typeof value === 'string' && value.length > 0 && value !== '.' && value !== '..' && !/[\\/]/.test(value)
}

function finite(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

/* ------------------------------------------------------------------ *
 * 扫描：manifest.json → 实况卡片数据
 * ------------------------------------------------------------------ */

const hashCache = new Map()

function sha256Cached(absolute, stat) {
  const key = absolute + '|' + stat.size + '|' + stat.mtimeMs
  if (hashCache.has(key)) return hashCache.get(key)
  let digest
  try {
    digest = crypto.createHash('sha256').update(fs.readFileSync(absolute)).digest('hex')
  } catch {
    return null
  }
  if (hashCache.size > 512) hashCache.delete(hashCache.keys().next().value)
  hashCache.set(key, digest)
  return digest
}

function readLive(root, directory, relativeDirectory, manifestPath) {
  let manifest
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  } catch {
    return {broken: 'manifest.json 无法解析：' + manifestPath}
  }
  if (!manifest || manifest.format !== 'apple-live-photo-pair') return {ignored: true}
  if (!safeMember(manifest.photo) || !safeMember(manifest.video)) {
    return {broken: 'manifest.json 的 photo/video 名称无效：' + manifestPath}
  }
  const photoPath = path.join(directory, manifest.photo)
  const videoPath = path.join(directory, manifest.video)
  let photoStat, videoStat
  try {
    photoStat = fs.statSync(photoPath)
    videoStat = fs.statSync(videoPath)
  } catch {
    return {broken: '缺少封面或影片：' + manifestPath}
  }
  if (!photoStat.isFile() || !videoStat.isFile()) return {broken: '封面或影片不是文件：' + manifestPath}

  const prefix = relativeDirectory ? relativeDirectory + '/' : ''
  const photoRelative = prefix + manifest.photo
  const videoRelative = prefix + manifest.video
  const manifestRelative = prefix + 'manifest.json'

  let zipPath = null
  let zipRelative = null
  let zipStat = null
  if (manifest.pvt && safeMember(manifest.pvt.zip) && /\.pvt\.zip$/i.test(manifest.pvt.zip)) {
    try {
      const candidate = path.join(directory, manifest.pvt.zip)
      const stat = fs.statSync(candidate)
      if (stat.isFile()) {
        zipPath = candidate
        zipRelative = prefix + manifest.pvt.zip
        zipStat = stat
      }
    } catch {
      // 没有 .pvt.zip 也仍可在网页预览和下载散文件。
    }
  }

  let verified = null
  if (manifest.sha256 && typeof manifest.sha256 === 'object') {
    const checks = []
    if (typeof manifest.sha256.photo === 'string') checks.push(manifest.sha256.photo === sha256Cached(photoPath, photoStat))
    if (typeof manifest.sha256.video === 'string') checks.push(manifest.sha256.video === sha256Cached(videoPath, videoStat))
    if (zipPath && typeof manifest.sha256.pvtZip === 'string') checks.push(manifest.sha256.pvtZip === sha256Cached(zipPath, zipStat))
    if (checks.length) verified = checks.every(Boolean)
  }

  return {
    live: {
      identifier: typeof manifest.identifier === 'string' ? manifest.identifier : null,
      title: path.parse(manifest.photo).name,
      relativeDir: relativeDirectory || '.',
      photoUrl: '/file/' + encodeRelative(photoRelative),
      videoUrl: '/file/' + encodeRelative(videoRelative),
      zipUrl: zipRelative ? '/download/' + encodeRelative(zipRelative) : null,
      manifestUrl: '/file/' + encodeRelative(manifestRelative),
      coverTime: finite(manifest.coverTime),
      duration: finite(manifest.duration),
      fps: finite(manifest.fps),
      width: finite(manifest.width),
      height: finite(manifest.height),
      coverFrame: finite(manifest.coverFrame),
      createdAt: typeof manifest.createdAt === 'string' ? manifest.createdAt : null,
      audio: manifest.audio === 'aac' ? 'aac' : manifest.audio === 'none' ? 'none' : null,
      photoSize: photoStat.size,
      videoSize: videoStat.size,
      zipSize: zipStat ? zipStat.size : null,
      modifiedAt: Math.max(photoStat.mtimeMs, videoStat.mtimeMs, zipStat ? zipStat.mtimeMs : 0),
      verified,
      zipRelative: zipRelative || null,
    },
  }
}

function scanGallery(root) {
  const lives = []
  const broken = []
  const zipCandidates = []
  const zipOwners = new Set()

  const walk = (directory, relative, depth) => {
    if (depth > 6) return
    let entries
    try {
      entries = fs.readdirSync(directory, {withFileTypes: true})
    } catch {
      return
    }
    entries.sort((a, b) => a.name.localeCompare(b.name))
    for (const entry of entries) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue
      const absolute = path.join(directory, entry.name)
      const entryRelative = relative ? relative + '/' + entry.name : entry.name
      if (entry.isDirectory()) {
        walk(absolute, entryRelative, depth + 1)
        continue
      }
      if (!entry.isFile()) continue
      if (entry.name === 'manifest.json') {
        const result = readLive(root, directory, relative, absolute)
        if (result.live) {
          lives.push(result.live)
          if (result.live.zipRelative) zipOwners.add(result.live.zipRelative)
        } else if (result.broken) {
          broken.push({manifest: '/file/' + encodeRelative(entryRelative), relativeDir: relative || '.', message: result.broken})
        }
      } else if (/\.pvt\.zip$/i.test(entry.name)) {
        try {
          const stat = fs.statSync(absolute)
          zipCandidates.push({relative: entryRelative, name: entry.name, size: stat.size, modifiedAt: stat.mtimeMs})
        } catch {
          // 正在写入的文件会在下一次扫描出现。
        }
      }
    }
  }
  walk(root, '', 0)

  lives.sort((a, b) => {
    const aTime = Date.parse(a.createdAt || '') || a.modifiedAt
    const bTime = Date.parse(b.createdAt || '') || b.modifiedAt
    return bTime - aTime
  })
  const archives = zipCandidates
    .filter(item => !zipOwners.has(item.relative))
    .sort((a, b) => b.modifiedAt - a.modifiedAt)
    .map(item => ({
      name: item.name,
      relative: item.relative,
      downloadUrl: '/download/' + encodeRelative(item.relative),
      size: item.size,
      modifiedAt: item.modifiedAt,
    }))

  const publicLives = lives.map(({zipRelative, ...live}) => live)
  const signature = crypto.createHash('sha1').update(JSON.stringify([
    publicLives.map(item => [item.identifier, item.photoSize, item.videoSize, item.zipSize, item.modifiedAt, item.verified]),
    archives.map(item => [item.relative, item.size, item.modifiedAt]),
    broken.map(item => item.manifest),
  ])).digest('hex').slice(0, 20)

  return {
    root,
    scannedAt: new Date().toISOString(),
    signature,
    lives: publicLives,
    archives,
    broken,
  }
}

/* ------------------------------------------------------------------ *
 * HTTP
 * ------------------------------------------------------------------ */

function networkUrls(port) {
  const urls = new Map()
  for (const [name, addresses] of Object.entries(os.networkInterfaces())) {
    for (const address of addresses || []) {
      if (address.family !== 'IPv4' || address.internal) continue
      if (address.address.startsWith('169.254.')) continue
      urls.set('http://' + address.address + ':' + port + '/', name)
    }
  }
  return [...urls].map(([url, name]) => ({url, name}))
}

function sendText(res, status, text, extra = {}) {
  const body = Buffer.from(text, 'utf8')
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extra,
  })
  res.end(body)
}

function parseRange(header, size) {
  if (!header) return null
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header.trim())
  if (!match) return {invalid: true}
  let start, end
  if (match[1] === '') {
    if (match[2] === '') return {invalid: true}
    const suffix = Number(match[2])
    if (!Number.isFinite(suffix) || suffix <= 0) return {invalid: true}
    start = Math.max(0, size - suffix)
    end = size - 1
  } else {
    start = Number(match[1])
    end = match[2] === '' ? size - 1 : Number(match[2])
    if (end >= size) end = size - 1
  }
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start > end || start >= size) return {invalid: true}
  return {start, end}
}

function serveAsset(req, res, root, relative, {attachment}) {
  const candidate = path.resolve(root, relative)
  if (!isInside(root, candidate)) { sendText(res, 403, '只能访问这个目录里的实况文件'); return }
  let real
  let stat
  try {
    real = fs.realpathSync(candidate)
    if (!isInside(fs.realpathSync(root), real)) { sendText(res, 403, '不能访问目录以外的文件'); return }
    const extension = path.extname(real).toLowerCase()
    if (!Object.prototype.hasOwnProperty.call(MIME, extension)) { sendText(res, 403, '不支持的资源类型'); return }
    stat = fs.statSync(real)
    if (!stat.isFile()) { sendText(res, 404, '没有这个文件'); return }
  } catch {
    sendText(res, 404, '没有这个文件，或实况还未生成完成')
    return
  }
  const extension = path.extname(real).toLowerCase()
  const headers = {
    'Content-Type': MIME[extension],
    'Cache-Control': 'no-store',
    'Accept-Ranges': 'bytes',
    'X-Content-Type-Options': 'nosniff',
  }
  if (attachment) {
    const filename = path.basename(real)
    const fallback = filename.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_')
    headers['Content-Disposition'] = 'attachment; filename="' + fallback + '"; filename*=UTF-8\'\'' + encodeURIComponent(filename)
  }
  if (req.method === 'HEAD') {
    headers['Content-Length'] = stat.size
    res.writeHead(200, headers)
    res.end()
    return
  }
  if (stat.size === 0) {
    headers['Content-Length'] = 0
    res.writeHead(200, headers)
    res.end()
    return
  }
  let status = 200
  let start = 0
  let end = stat.size - 1
  const range = parseRange(req.headers.range, stat.size)
  if (range && range.invalid) {
    res.writeHead(416, {'Content-Range': 'bytes */' + stat.size, 'Accept-Ranges': 'bytes'})
    res.end()
    return
  }
  if (range) {
    status = 206
    start = range.start
    end = range.end
    headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + stat.size
  }
  headers['Content-Length'] = end - start + 1
  res.writeHead(status, headers)
  const stream = fs.createReadStream(real, {start, end})
  stream.on('error', () => res.destroy())
  stream.pipe(res)
}

function handle(req, res, context) {
  const {root, gallery} = context
  const host = req.headers.host || ''
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host) &&
      !/^(?:[\w.-]+|\d{1,3}(?:\.\d{1,3}){3})(?::\d+)?$/.test(host)) {
    sendText(res, 400, 'Bad Host header')
    return
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendText(res, 405, '只支持 GET / HEAD', {Allow: 'GET, HEAD'})
    return
  }
  let pathname
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
  } catch {
    sendText(res, 400, 'Bad URL')
    return
  }
  if (pathname === '/api/livephotos') {
    const body = Buffer.from(JSON.stringify(scanGallery(root)), 'utf8')
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': body.length,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    })
    res.end(req.method === 'HEAD' ? Buffer.alloc(0) : body)
    return
  }
  if (pathname === '/' || pathname === '/index.html') {
    const body = gallery
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Length': body.length,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    })
    res.end(req.method === 'HEAD' ? Buffer.alloc(0) : body)
    return
  }
  if (pathname === '/favicon.ico') {
    res.writeHead(204, {}, '')
    res.end()
    return
  }
  if (pathname.startsWith('/file/')) {
    serveAsset(req, res, root, pathname.slice('/file/'.length), {attachment: false})
    return
  }
  if (pathname.startsWith('/download/')) {
    serveAsset(req, res, root, pathname.slice('/download/'.length), {attachment: true})
    return
  }
  sendText(res, 404, '没有这个页面')
}

function listen(server, port, host) {
  return new Promise((resolve, reject) => {
    const onError = error => {
      server.removeListener('listening', onListening)
      reject(error)
    }
    const onListening = () => {
      server.removeListener('error', onError)
      resolve(server.address().port)
    }
    server.once('error', onError)
    server.once('listening', onListening)
    server.listen(port, host)
  })
}

async function main() {
  let values, positionals
  try {
    ({values, positionals} = parseArgs({
      allowPositionals: true,
      options: {port: {type: 'string'}, host: {type: 'string'}, help: {type: 'boolean'}},
    }))
  } catch (error) {
    fail(error.message + '\n\n' + USAGE)
  }
  if (values.help) { process.stdout.write(USAGE); return }
  if (positionals.length > 1) fail('只接受一个目录。\n\n' + USAGE)
  const root = fs.realpathSync(path.resolve(positionals[0] ?? './videos'))
  if (!fs.statSync(root).isDirectory()) fail('需要一个目录：' + root)
  if (!fs.existsSync(GALLERY_FILE)) fail('缺少网页文件：' + GALLERY_FILE)
  const gallery = fs.readFileSync(GALLERY_FILE)
  const startPort = values.port === undefined ? 8787 : Number(values.port)
  if (!Number.isInteger(startPort) || startPort < 1 || startPort > 65535) fail('--port 必须是 1–65535 的整数。')
  const host = values.host ?? '0.0.0.0'

  const context = {root, gallery}
  const server = http.createServer((req, res) => {
    try {
      // /api 每几秒轮询一次、影片预览会有 Range 请求：只记录页面、下载等有意义的事件。
      if (!req.url.startsWith('/api/') && !req.url.startsWith('/file/')) {
        console.log(`[实况库] ${req.socket.remoteAddress || ''} ${req.method || ''} ${req.url || ''}`)
      }
      handle(req, res, context)
    } catch (error) {
      console.error('[实况库] 请求失败：' + error.message)
      if (!res.headersSent) sendText(res, 500, '服务器内部错误')
      else res.destroy()
    }
  })
  server.on('clientError', (error, socket) => {
    if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\n\r\n')
  })

  let port = startPort
  for (let attempt = 0; ; attempt++) {
    try {
      port = await listen(server, port, host)
      break
    } catch (error) {
      if (error.code === 'EADDRINUSE' && attempt < 20) { port += 1; continue }
      throw error
    }
  }
  let count = 0
  try { count = scanGallery(root).lives.length } catch { /* 页面加载时会再扫描。 */ }
  console.log('')
  console.log('实况照片库已启动，正在读取：' + root + '（发现 ' + count + ' 张实况）')
  console.log('  本机浏览器：http://127.0.0.1:' + port + '/')
  const urls = networkUrls(port)
  if (urls.length) {
    console.log('  用 iPhone Safari 打开（同一 Wi-Fi；选名称是 Wi-Fi / WLAN 的地址，或与手机同网段的地址）：')
    for (const item of urls) console.log('    ' + item.url + '   [' + item.name + ']')
  } else {
    console.log('  没有检测到局域网 IPv4 地址，请确认电脑已连接 Wi-Fi / 热点。')
  }
  console.log('')
  console.log('提示：Windows 防火墙弹窗时选择「允许访问」（专用网络）；访客 Wi-Fi 可能隔离设备。')
  console.log('      页面会自动刷新列表；点封面可预览，点「下载 .pvt.zip」后到 iPhone「文件 → 下载」解压并存储到照片。')
  console.log('      按 Ctrl+C 停止。')
}

main().catch(error => {
  console.error('实况照片库启动失败：' + error.message)
  process.exitCode = 1
})
