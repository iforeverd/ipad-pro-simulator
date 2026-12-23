# Live Photo 元数据写入的第三方署名

`livephoto.cjs` 中 JPEG Apple MakerNote 与 QuickTime BMFF 的字节级写入（`appleMakerNote`、
`buildContentIdentifierMeta`、`buildTimedMetadataTrack`、`writeLiveMov` 及其解析辅助函数）
改编自：

- LiveCanvas — `livecanvas/scripts/portable_live_photo/apple.py`、`iso_bmff.py`
  https://github.com/pengchujin/livecanvas
  commit `168e1461059105d091ba0df666703c63ccbaaa5c`
  Copyright 2026 杨振; Modified by LiveCanvas
  Apache License 2.0
- 上游：video-to-live-photo — https://github.com/yangzhen-23/video-to-live-photo
  commit `83b55e6e66b6cbb39e7d7acddbbb52eef1585adc`
  Apache License 2.0

上述实现改写为 Node.js 版本，并增加了 ffmpeg 转码/抽帧、JPEG EXIF 构造、回读校验和 CLI
集成。修改后的文件仍以 Apache-2.0 授权；许可证全文见 `LICENSES/Apache-2.0.txt`。

格式布局同时参考了 LivePhotoTools 的 `docs/FORMATS.md`：
https://github.com/reviventura/LivePhotoTools

## `.pvt` 资源包与 ZIP 写入

`livephoto.cjs` 的 `.pvt` 目录结构、`metadata.plist` 与 STORE ZIP 写入
（`buildZipStore`、`verifyPvtZip`）参考并改编自 sfj68/live-photo-maker：
https://github.com/sfj68/live-photo-maker
Copyright (c) 2026 sfj68，MIT License；许可证全文见
`LICENSES/MIT-sfj68-live-photo-maker.txt`。
