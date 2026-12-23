#!/usr/bin/env node
'use strict'

// 实况照片资源生成的回归测试：用仓库里的真实导出样例 + 一段带声音的合成视频。
// 运行：node livephoto-test.cjs

const assert = require('node:assert/strict')
const {spawnSync} = require('node:child_process')
const crypto = require('node:crypto')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const lp = require('./livephoto.cjs')

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ipad-live-test-'))
let serial = 0
function run(command, args) {
  const out = path.join(root, `out-${++serial}.txt`)
  const err = path.join(root, `err-${++serial}.txt`)
  const outFd = fs.openSync(out, 'w')
  const errFd = fs.openSync(err, 'w')
  let result
  try {
    result = spawnSync(command, args, {stdio: ['ignore', outFd, errFd], windowsHide: true})
  } finally {
    fs.closeSync(outFd)
    fs.closeSync(errFd)
  }
  const stdout = fs.readFileSync(out, 'utf8')
  const stderr = fs.readFileSync(err, 'utf8')
  if (result.error) throw result.error
  if (result.status !== 0) throw Error(`${command} failed:\n${stderr || stdout}`)
  return {stdout, stderr}
}
function ffprobeJson(file) {
  return JSON.parse(run('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file]).stdout)
}
function sha256File(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
}

function checkPair(result) {
  const manifest = JSON.parse(fs.readFileSync(result.manifest, 'utf8'))
  assert.equal(manifest.format, 'apple-live-photo-pair')
  assert.equal(manifest.identifier, result.identifier)
  assert.match(manifest.identifier, /^[0-9A-F]{8}-[0-9A-F]{4}-4[0-9A-F]{3}-[89AB][0-9A-F]{3}-[0-9A-F]{12}$/)
  assert.equal(manifest.sha256.photo, sha256File(result.photo))
  assert.equal(manifest.sha256.video, sha256File(result.video))
  assert.equal(manifest.sha256.pvtZip, sha256File(result.pvtZip))
  const base = path.basename(result.photo, '.jpg')
  assert.ok(fs.statSync(result.pvt).isDirectory())
  assert.ok(fs.statSync(result.pvtZip).isFile())
  assert.equal(manifest.pvt.zip, base + '.pvt.zip')
  assert.ok(fs.existsSync(path.join(result.pvt, base + '.JPG')))
  assert.ok(fs.existsSync(path.join(result.pvt, base + '.MOV')))
  assert.ok(fs.readFileSync(path.join(result.pvt, 'metadata.plist'), 'utf8').includes('PFVideoComplementMetadataVersionKey'))
  // zip 用 STORE 存储；重新解析本地文件头与中央目录，确认能还原出完全相同的 JPG/MOV。
  const zipBytes = fs.readFileSync(result.pvtZip)
  const pvtEntries = [
    {name: base + '.pvt/', data: Buffer.alloc(0)},
    {name: base + '.pvt/' + base + '.JPG', data: fs.readFileSync(result.photo)},
    {name: base + '.pvt/' + base + '.MOV', data: fs.readFileSync(result.video)},
    {name: base + '.pvt/metadata.plist', data: Buffer.from(lp.PVT_PLIST, 'utf8')},
  ]
  assert.equal(lp.verifyPvtZip(zipBytes, pvtEntries), true)
  assert.equal(lp.inspectLiveJpeg(fs.readFileSync(result.photo)), result.identifier)
  const mov = fs.readFileSync(result.video)
  const info = lp.inspectLiveMov(mov)
  assert.equal(info.assetId, result.identifier)
  assert.equal(info.sampleValue, 0)
  assert.ok(Math.abs(info.stillTime - result.coverTime) < 1e-9)
  assert.ok(result.coverTime >= 0 && result.coverTime < result.duration)
  assert.equal(manifest.verification.pairIdentifier, 'ok')
  assert.equal(manifest.verification.timedMetadataTrack, 'ok')
  assert.equal(manifest.verification.ffmpegDecode, 'ok')
  assert.equal(manifest.verification.pvtZip, 'ok')

  const probe = ffprobeJson(result.video)
  const videos = probe.streams.filter(stream => stream.codec_type === 'video')
  assert.equal(videos.length, 1)
  assert.equal(videos[0].codec_name, 'h264')
  assert.equal(Number(videos[0].width), result.width)
  assert.equal(Number(videos[0].height), result.height)
  assert.ok(Math.abs(Number(videos[0].start_time)) < 1e-4)
  const datas = probe.streams.filter(stream => stream.codec_type === 'data')
  assert.equal(datas.length, 1)
  assert.equal(datas[0].codec_tag_string, 'mebx')
  assert.ok(Math.abs(Number(datas[0].duration) - 1 / result.fps) < 2 / 60000)
  // ffprobe 独立读到唯一的 timed sample，位于封面帧。
  const packets = JSON.parse(run('ffprobe', [
    '-v', 'error', '-select_streams', 'd', '-show_packets', '-of', 'json', result.video,
  ]).stdout).packets
  assert.equal(packets.length, 1)
  assert.ok(Math.abs(Number(packets[0].pts_time) - result.coverTime) < 1 / 60000)
  assert.ok(Math.abs(Number(packets[0].duration_time) - 1 / result.fps) < 2 / 60000)
  // 实际解码每一帧，确认写元数据没有破坏文件。
  run('ffmpeg', ['-hide_banner', '-v', 'error', '-xerror', '-nostdin', '-i', result.video, '-map', '0:v:0', '-f', 'null', '-'])
  // JPEG 可被 ffmpeg 完整解码。
  run('ffmpeg', ['-hide_banner', '-v', 'error', '-xerror', '-nostdin', '-i', result.photo, '-f', 'null', '-'])
  return {manifest, info, probe}
}

const startedAt = Date.now()
try {
  const mp4 = path.join(__dirname, 'handheld-preview.mp4')
  const webm = path.join(__dirname, 'handheld-preview.webm')
  assert.ok(fs.existsSync(mp4), '缺少样例 handheld-preview.mp4')

  // 1) 真实项目导出（MP4 / H.264 / 720×960 / 24 fps）：整段做成实况。
  const progress = []
  const first = lp.makeLivePhoto(mp4, {
    out: path.join(root, 'from-mp4'), onProgress: message => progress.push(message),
  })
  const firstCheck = checkPair(first)
  assert.equal(first.duration, 2.583333)
  assert.equal(first.fps, 24)
  assert.equal(first.width, 720)
  assert.equal(first.height, 960)
  assert.equal(first.frames, 62)
  assert.equal(firstCheck.manifest.coverFrame, 31)
  assert.equal(firstCheck.manifest.audio, 'none')
  assert.equal(firstCheck.manifest.sourceClipStart, 0)
  assert.ok(progress.length >= 3, '应报告转码/封面/校验进度')
  console.log('ok 1/4  MP4 → JPEG + MOV（720×960，24 fps，62 帧）')

  // 2) 同名输出默认拒绝覆盖，--force 才能重写。
  assert.throws(() => lp.makeLivePhoto(mp4, {out: path.join(root, 'from-mp4')}), /输出已存在/)
  fs.rmSync(path.join(root, 'from-mp4', 'manifest.json'))
  fs.rmSync(path.join(root, 'from-mp4', 'handheld-preview.jpg'))
  assert.throws(() => lp.makeLivePhoto(mp4, {out: path.join(root, 'from-mp4')}), /输出已存在/)
  fs.rmSync(path.join(root, 'from-mp4', 'handheld-preview.mov'))
  assert.throws(() => lp.makeLivePhoto(mp4, {out: path.join(root, 'from-mp4')}), /输出已存在/)
  const forced = lp.makeLivePhoto(mp4, {out: path.join(root, 'from-mp4'), force: true})
  checkPair(forced)
  console.log('ok 2/4  已有输出不会被悄悄覆盖')

  // 3) WebM 输入、裁剪片段、指定封面时间：先转 H.264，再写入元数据。
  if (fs.existsSync(webm)) {
    const second = lp.makeLivePhoto(webm, {
      out: path.join(root, 'from-webm'), duration: 1.5, stillTime: 0.8,
    })
    const secondCheck = checkPair(second)
    assert.equal(second.duration, 1.5)
    assert.equal(second.fps, 24)
    assert.equal(second.frames, 36)
    assert.ok(secondCheck.manifest.sourceClipStart > 0)
    const expectedIndex = Math.round((0.8 - secondCheck.manifest.sourceClipStart) * 24)
    assert.equal(secondCheck.manifest.coverFrame, expectedIndex)
    assert.equal(second.coverTime, expectedIndex / 24)
    assert.ok(Math.abs(second.coverTime + secondCheck.manifest.sourceClipStart - 0.8) <= 1 / 48 + 1e-9)
    console.log('ok 3/4  WebM → 1.5 秒片段，--still-time 0.8 对齐到最近帧')
  } else {
    console.log('skip 3/4  没有 handheld-preview.webm')
  }

  // 4) 带音轨的视频：默认静音（给出提示），--audio 时以 AAC 保留。
  const noisy = path.join(root, 'with-audio.mp4')
  run('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-nostdin', '-y',
    '-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=30:duration=2',
    '-f', 'lavfi', '-i', 'sine=frequency=660:sample_rate=48000:duration=2',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', noisy,
  ])
  const muted = lp.makeLivePhoto(noisy, {out: path.join(root, 'muted')})
  checkPair(muted)
  assert.equal(muted.fps, 30)
  assert.equal(muted.frames, 60)
  assert.equal(ffprobeJson(muted.video).streams.filter(s => s.codec_type === 'audio').length, 0)
  assert.ok(fs.readFileSync(muted.manifest, 'utf8').includes('"audio": "none"'))
  const withAudio = lp.makeLivePhoto(noisy, {out: path.join(root, 'with-audio'), audio: true})
  checkPair(withAudio)
  const audioStreams = ffprobeJson(withAudio.video).streams.filter(s => s.codec_type === 'audio')
  assert.equal(audioStreams.length, 1)
  assert.equal(audioStreams[0].codec_name, 'aac')
  console.log('ok 4/4  带音轨输入：默认静音提示，--audio 输出 AAC 音轨')

  // 5) 时长超过源视频时不会凭空延长。
  const oneSecond = lp.makeLivePhoto(noisy, {out: path.join(root, 'short'), duration: 30, audio: true})
  checkPair(oneSecond)
  assert.equal(oneSecond.duration, 2)
  assert.equal(oneSecond.frames, 60)
  console.log('ok 额外   --duration 超过源时长时按源时长收尾')

  console.log(`全部通过，用时 ${((Date.now() - startedAt) / 1000).toFixed(1)} 秒`)
} finally {
  fs.rmSync(root, {recursive: true, force: true})
}
