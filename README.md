# iPad Pro Simulator

网页版 iPad Studio 模拟与无头视频渲染工具：在浏览器中实时调节场景、光照、镜头、
液态玻璃便签和星河圣诞树壁纸，并把参数快照离线渲染为视频。

页面右上角有两个截图按钮：相机图标下载当前渲染画面 PNG；显示器图标按 iOS 系统
截图的方式只渲染 iPad 屏幕显示内容，下载原生分辨率 `2752 × 2064` 的 PNG（不含机身、
外部背景和相机成像参数，使用 2× 超采样抗锯齿并保留屏幕夜览）。

## 多窗口便签

在便签面板中点「新建」并保存，或从列表选择已有文档，即可同时打开最多 16 张便签。
点击窗口可将它置顶，拖动上方空白处移动，拖动右下角白色弧线缩放。面板中的尺寸和样式作用于当前窗口。
「关闭当前」保留文档，最后一张便签可以隐藏。窗口布局会在本机恢复，完整快照也包含所有打开的便签。

液态玻璃便签上方的弯箭头可以撤回当前文档最近保存的修改。每张便签在本次会话中分别保留最近 30 次修改，
没有可撤回的修改时箭头变灰。双击便签正文、点右下角铅笔或面板的「编辑」都能修改当前内容。

新建便签从正文开始。将光标移到目标行，或在一段文字中选中多行，然后选择「标题」「正文」和对齐方式。
标题后按 Enter 会切回正文。可在光标处插入或粘贴图片，继续在图片下方输入。旧版署名和祝福语会作为普通文字显示。
点击「完成」或按 Ctrl+Enter 保存，按 Esc 放弃编辑。

单击选中一个便签后按 Del，或点面板里的「删除」即可删除该文档，15 秒内可以撤销最近一次删除。
只想收起窗口时请用「关闭当前」。

## 文档导航

- `RENDERING.md`：安装依赖、构建页面、Linux 无头渲染基础流程
- `RENDERING-PARAMETERS.md`：快照参数速查、`shot-params.cjs` 参数工具、并行渲染与常见错误
- `presets/`：开箱即用的示例快照

## 快速开始

需要 Node.js 22 或更新版本。

```sh
npm ci
node node_modules/playwright-core/cli.js install --with-deps chromium
npm run build
npm run render -- ./shot.json --out ./videos
```

渲染成功后会生成 `videos/shot.webm`，进度和编码信息写到标准错误，最终文件路径写到标准输出。
首次使用需要准备快照文件：

1. 在浏览器打开 `index.html`（或先 `npm run build`），调整画面后点击
   **设置 → 快照 → 保存快照**，得到 `ipad-studio-<时间戳>.json`，重命名为 `shot.json`；
2. 或直接使用 `presets/` 下的示例配置。

## 视频导出格式

| 格式 | 编码 | 说明 |
| --- | --- | --- |
| WebM（默认） | VP8 / VP9 | `videoCodec=auto` 时 1080p 及以下优先 VP8，4K 优先 VP9；纯 JS WebM 封装 |
| MP4（可选） | H.264 / AVC | 浏览器 WebCodecs H.264 编码 + `mp4-muxer` 封装，无外部依赖 |

```sh
# 默认 WebM
npm run render -- ./shot.json --out ./videos

# MP4（--format 或 .mp4 后缀均可）
npm run render -- ./shot.json --out ./videos --format mp4
npm run render -- ./shot.json --out ./videos --name shot.mp4
```

网页端视频面板的「封装格式」也可选择 WebM 或 MP4（H.264）。
网页端渲染完成后会自动下载成片，也可点击「保存视频」再次下载。
MP4 暂不支持分段合并，使用 `render-parallel.cjs` 时会自动改为单进程渲染。

## 实况照片（iOS Live Photo）

导出视频后可以自动做成 iOS 实况照片资源对：同名 `<名字>.jpg`（封面）与
`<名字>.mov`（动态）、`manifest.json`，并同时生成 `<名字>.pvt/` 与
`<名字>.pvt.zip`（给 iPhone「文件」App 的实况资源包，**没有 Mac 也能导入**）。
只需要 Node.js 与 PATH 里的 `ffmpeg` / `ffprobe`（Windows 可先
`winget install Gyan.FFmpeg`），不需要 macOS。

```sh
# 已有导出视频 → videos/shot-live/shot.jpg + shot.mov + manifest.json
npm run live -- ./videos/shot.mp4

# 无头渲染时顺带生成（推荐使用 H.264 MP4 作为成片）
npm run render -- ./shot.json --out ./videos --format mp4 --live

# 网页端导出会下载到浏览器下载目录；持续监视它，新视频自动生成
npm run live:watch -- "C:\Users\你\Downloads" --out ./livephoto
```

`--live` 生成到 `<输出目录>/<成片文件名>-live/`；`npm run live` 默认生成到视频旁的
`<文件名>-live/`。`live:watch` 默认监视 `./videos`，可用 `--once` 只处理现有视频。
网页端导出后，只要 `live:watch` 指向浏览器的下载目录，新下载的 `.mp4` / `.webm`
在写入完成后就会自动生成实况。

- 默认取片段中间、最长 3 秒；`--duration 2.5`、`--start 0`、`--still-time 1.2`
  可分别控制片段时长、起点和封面时间（`--still-time` 是源视频中的绝对秒，自动对齐
  最近帧，默认取片段中点）。`--audio` 保留音轨（默认静音）；`--force` 覆盖已有输出；
  `--crf`、`--preset` 调整 H.264 质量。
- 源视频是 WebM 或非 H.264 时，只把选中的短片段转为 H.264 High / yuv420p / 恒定帧率
  MOV；画面不裁切、不缩放。封面从最终 H.264 片段的同一帧抽取为 4:4:4 JPEG。
- MOV 是 QuickTime 容器：`moov/meta` 写入
  `com.apple.quicktime.content.identifier`，并新增一条 `mebx` 定时元数据轨，其中
  `com.apple.quicktime.still-image-time` 为 signed int8 `0`，用 edit list 定位到封面时间，
  样本时长一帧。JPEG 的 EXIF ExifIFD Apple MakerNote tag 17 写入同一个 UUID。
  `manifest.json` 记录 UUID、封面时间、帧率、尺寸、SHA-256 和校验状态。
- 每次生成都会回读：JPEG/MOV 标识一致、`mebx` 样本位于封面时间、`ffprobe` 能看到
  唯一的 1 帧数据包、`ffmpeg` 能完整解码视频和 JPEG。没有 macOS / iPhone 时，清单中
  `applePhotoKit` 为 `not_available`、`iphonePlayback` 为 `not_tested`。
- 导入 iPhone：Mac 上可把同名 `.jpg` + `.mov`（或 `.pvt`）作为同一次导入交给「照片」，
  再经 iCloud 照片同步到 iPhone。没有 Mac 时用下面的 `.pvt.zip` 路线；不要把两个散文件
  分别存进手机相册，聊天软件也可能清掉元数据。资源对是 Apple 格式的实况；写入 iPhone
  相册属于设备端导入步骤，本项目不代办，锁屏动态壁纸的机型兼容性也未在真机验证。
- 回归测试：`npm run test:live`。实况元数据写入基于 LiveCanvas
  `portable_live_photo`（Apache-2.0），`.pvt` 打包参考 sfj68/live-photo-maker（MIT），
  署名见 `NOTICE-livephoto.md`。

### 没有 Mac，怎么导入 iPhone

每次生成都会同时产出 `<名字>.pvt.zip`（内部是 `<名字>.pvt/` 文件夹 + 同名的
`<名字>.JPG`、`<名字>.MOV` 和 `metadata.plist`），专门用于 iPhone 自带的「文件」App：

1. 把 `<名字>.pvt.zip` 原样传到 iPhone（iCloud Drive、网盘、LocalSend 的“发送文件”、
   聊天里选“用其他应用打开 → 存储到文件”都可以；不要改名、不要拆包）。
2. 打开 iPhone「文件」App，点一下这个 zip 解压，得到 `<名字>.pvt`。
3. **点 `<名字>.pvt` → 分享 → 存储到照片**（Save to Photos）。
4. 回到「照片」等几秒至同步完成，应出现带 LIVE 标记的实况照片，长按可播放。

### 用同一 Wi-Fi 直接从电脑下载

iPhone 的 Safari 可以直接访问局域网里的电脑。不想用网盘或数据线时，在 Windows 上运行：

```sh
npm run live:serve -- ./videos
```

终端会打印若干 `http://<电脑局域网 IP>:8787/` 地址。用 iPhone Safari（或电脑浏览器）
打开与手机同网段的那个地址，会看到「实况照片库」**网页界面**：

- 递归读取导出目录里所有带 `manifest.json` 的实况，不是只列 `.pvt.zip`；
- 每张卡片显示封面、尺寸、帧率、时长、封面时间、UUID 和校验状态，**点封面直接在网页上
  播放 MOV 预览**；
- 主按钮下载 `.pvt.zip`（存入 iPhone），也可以单独下载 JPG、MOV、`manifest.json`；
- 页面每 4 秒自动重新扫描，`live:watch` / `render --live` 新产出的实况会自动出现；也可以
  点右上角「刷新」。`/api/livephotos` 返回同样的实况清单 JSON。

点「下载 .pvt.zip」完成后进「文件 → 下载」，点 zip 解压，再按上面的第 3 步「存储到照片」。

- 电脑和 iPhone 要连同一个 Wi-Fi。不要用 `http://127.0.0.1:8787/`——那在手机上指向手机自己。
- 第一次运行 Windows 防火墙可能弹窗：允许 Node.js 访问「专用网络」。若没有弹窗，可在
  防火墙里为这个端口放行，或把当前 Wi-Fi 的网络配置文件设为“专用网络”。
- 访客 Wi-Fi / 酒店 / 部分校园网会隔离设备（AP isolation），此时只能改用手机热点、
  家用路由器或把文件传到网盘。终端打印多个地址时，选 `192.168.x.x` / `10.x.x.x` 这类
  与 iPhone 同网段的地址。
- `--port 9000` 可换端口（默认 8787，占用会自动试下一个）；按 Ctrl+C 停止。这个服务只读、
  只提供导出目录里的实况文件（图片、MOV、JSON、`.pvt.zip`），没有上传和删除接口，用完关掉即可。

`.pvt` 的目录结构与实测工具 [sfj68/live-photo-maker](https://github.com/sfj68/live-photo-maker)
一致（该项目的 README 记录在 iOS 18.7 上通过
「文件 → Downloads → 点 zip → 点 .pvt → Share → Save to Photos」成功导入）。本机没有
iPhone，无法复测；不同 iOS 版本或传输方式可能表现不同。如果这条路线在你的系统上不被
接受，可在 iPhone 上用支持「视频/图片 → 实况」的 App 直接制作（如 intoLive），或使用
明确声明支持 Live Photo 导入的第三方传输工具（如 Rollit）；先看「照片」里是否有 LIVE
标记，不要只看相册里是否多了一张照片。

注意：在「文件」里分别点 `.jpg` / `.mov` 的“存储到照片”，或一次分享两个散文件（Save 2
Items），通常不会配对成实况；`.pvt` 这个目录包就是为了让系统按一个 Live Photo 资源
接收。若你更熟悉 Mac 的「照片」App，也可把 `.pvt` 或同名的 JPG+MOV 一起拖进去再走
iCloud 照片同步。

## 工具脚本

| 脚本 | 作用 |
| --- | --- |
| `shot-params.cjs` | 修改快照参数并自动同步 `output`（宽高/帧率/帧数/裁切框） |
| `render-cli.cjs` | 单段无头渲染，支持 `--format`、`--name`、`--range`、`--software`、`--browser` |
| `render-parallel.cjs` | 按帧区间多进程并行渲染，WebM 自动拼接（`--jobs` 默认 3） |
| `webm-merge.cjs` | 纯 JS WebM 分段合并器（被 `render-parallel.cjs` 调用） |
| `livephoto.cjs` | 把导出视频转成 iOS 实况资源对（JPEG + MOV + manifest + `.pvt.zip`） |
| `live-watch.cjs` | 监视导出目录，新视频自动生成实况 |
| `live-serve.cjs` | 局域网实况照片库服务：读取全部实况、网页预览与下载 |
| `live-gallery.html` | 「实况照片库」网页界面（由 `live-serve.cjs` 提供） |
| `livephoto-test.cjs` | 实况资源对生成的回归测试 |

## 预设配置

| 文件 | 参数 |
| --- | --- |
| `presets/ipad-studio-base.json` | 基础场景快照 |
| `presets/ipad-studio-std.json` | 1080×1440 · 30fps · 路径追踪 32 采样 · 路径深度 13 |
| `presets/ipad-studio-4k.json` | 2160×2880 · 30fps · 路径追踪 32 采样 · 路径深度 13 |

## 无头渲染环境

- 无桌面环境的 Linux 服务器：在命令前加 `xvfb-run -a`
- 无可用 GPU：`render-cli.cjs` 默认回退 SwiftShader；也可显式加 `--software`
- 渲染产物目录 `videos/` 已被 `.gitignore` 忽略

## 分支说明

| 分支 | 用途 |
| --- | --- |
| `main` | 通用功能，跨平台，不依赖特定 GPU |
| `feature/nvidia-vulkan` | 在 `main` 基础上增加 Linux + NVIDIA 硬件渲染自动检测（ANGLE Vulkan），不影响 Windows 或无 NVIDIA 环境 |

```sh
git checkout main              # Windows / 通用开发
git checkout feature/nvidia-vulkan  # Linux NVIDIA GPU 渲染
```

`feature/nvidia-vulkan` 会检测内核模块与图形库（`/opt/nvidia-gl` 或系统路径），
存在时自动启用硬件 Vulkan 后端；驱动库准备步骤见该分支的 `RENDERING-PARAMETERS.md`。
