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

## 工具脚本

| 脚本 | 作用 |
| --- | --- |
| `shot-params.cjs` | 修改快照参数并自动同步 `output`（宽高/帧率/帧数/裁切框） |
| `render-cli.cjs` | 单段无头渲染，支持 `--format`、`--name`、`--range`、`--software`、`--browser` |
| `render-parallel.cjs` | 按帧区间多进程并行渲染，WebM 自动拼接（`--jobs` 默认 3） |
| `webm-merge.cjs` | 纯 JS WebM 分段合并器（被 `render-parallel.cjs` 调用） |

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
