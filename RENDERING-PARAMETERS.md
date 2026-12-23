# 渲染参数设置指南

本文档说明如何方便地设置 `shot.json` 中的渲染参数。基础流程（安装、构建、渲染命令）见 `RENDERING.md`。

## 快速上手

推荐按下面三种方式设置，从省心到灵活：

### 方式一：网页里调整（推荐）

在浏览器打开 `index.html`（或先 `npm run build`），直接拖动滑块、切换选项、实时预览，
满意后点 **设置 → 快照 → 保存快照**，得到 `ipad-studio-<时间戳>.json`。
把它重命名为 `shot.json` 再渲染即可，`output` 字段会自动保持一致。

```sh
mv ipad-studio-*.json shot.json
node shot-params.cjs shot.json --out shot.json   # 可选：用工具微调
npm run render -- ./shot.json --out ./videos
```

### 方式二：用 `shot-params.cjs` 修改（推荐做批量/脚本化调整）

`shot-params.cjs` 会修改 `parameters` 并自动重算 `output` 的宽高、帧率、帧数和裁切框，
避免手动算错：

```sh
node shot-params.cjs shot.json --ratio 9:16 --size 1080 --fps 30 --duration 3
node shot-params.cjs shot.json --renderer trace --samples 16 --set bounces=9 --set stage=studio
node shot-params.cjs shot.json --x 0.15 --y -0.1 --out shot-closeup.json
```

完整选项见本文档第 5 节。

### 方式三：直接编辑 shot.json

改 `parameters` 之后，必须按第 4 节的公式同步 `output`，否则渲染会报
"快照中的输出规格或取景尺寸与参数不一致"。

## shot.json 结构

仓库自带示例配置：`presets/ipad-studio-base.json` 与 `presets/ipad-studio-std.json`
（1080×1440、30fps、路径追踪 32 采样、最大路径深度 13）。

| 字段 | 说明 |
| --- | --- |
| `format` | 固定为 `ipad-studio-parameters` |
| `version` | 固定为 `1` |
| `savedAt` | 保存时间（可选） |
| `parameters` | 六组可调参数，见参数速查表 |
| `scene` | 3D 场景状态（机位、便签文字、屏幕、播放器等），一般通过网页调整 |
| `output` | 视频输出规格 `width`/`height`/`fps`/`frames` 与裁切框 `framing` |
| `images` | 可选嵌入图片的 data URL（`outside`/`wallpaper`/`note`），没有则为 `null` |

**重要规则**：`parameters` 中的数值都必须写成**字符串**（如 `"fps": "30"`），
复选框为**布尔值**（`true`/`false`）；下拉框写选项值。

## 参数速查表

### display：外观与壁纸

| 参数 | 取值 | 说明 |
| --- | --- | --- |
| `outside` | `plain` / `city` / `dusk` / `custom` | 机身外背景；`custom` 需 `images.outside` |
| `follow` | 布尔 | 背景是否跟随环境光 |
| `wallChoice` | `7` 星河圣诞树 / `3` 纯黑 / `2` 初雪 / `0` 深色代码 / `1` 流光 / `4` 城市夜景 / `5` 暮色山峦 / `6` 本地照片 | 屏幕壁纸；`6` 需 `images.wallpaper` |
| `brand` | 布尔 | 左上角机型标注 |
| `caption` | 布尔 | 打开便签时在状态栏左侧显示“备忘录”，默认开启 |
| `showStatus` | 布尔 | 状态栏总开关（左侧时间日期与右侧图标） |
| `statusTime` | 布尔 | 状态栏显示时间 |
| `statusDate` | 布尔 | 状态栏显示日期 |
| `statusFollow` | 布尔 | 时间与日期跟随系统；关闭时使用 `statusClock` / `statusDay` |
| `statusClock` | `HH:MM`（如 `09:41`） | 固定时间，`statusFollow=false` 时生效 |
| `statusDay` | `YYYY-MM-DD`（如 `2025-04-01`） | 固定日期，`statusFollow=false` 时生效 |
| `wifiIcon` | 布尔 | 显示 Wi-Fi 图标 |
| `batteryPercent` | 布尔 | 显示电量百分比 |
| `batteryIcon` | 布尔 | 显示电池图标 |
| `batteryLevel` | 0–100 | 电量，决定电池填充与百分比文字 |
| `snowIcon` | 布尔 | 雪花装饰图标（默认关闭） |
| `charge` | 布尔 | 显示充电中（电池变绿并叠加闪电） |

### lighting：环境光

| 参数 | 范围 | 说明 |
| --- | --- | --- |
| `int` | 0–180 | 环境亮度 |
| `envAngle` | -180–180 | 全景旋转角度 |
| `temp` | 2700–8500（步进 100） | 光源色温 |
| `tint` | -100–100 | 相机色调 |
| `night` | 布尔 | 屏幕夜览 |
| `warm` | 0–100 | 夜览暖度 |

### camera：镜头与成像

| 参数 | 范围 / 选项 | 说明 |
| --- | --- | --- |
| `preset` | `custom` / `13` / `24` / `48` / `100` / `200` | 镜头预设（0.5×–8×）；`custom` 时按 `focal`/`iris` 自定义 |
| `iris` | `1.48` / `1.8` / `2.8` / `4.0` | 主摄光圈档位 |
| `focal` | 13–200 | 焦距（mm） |
| `aperture` | 1.4–22（步进 0.01） | 光圈值（影响景深） |
| `focusMode` | `center` / `track` / `lock` / `manual` | 对焦方式 |
| `focus` | -120–120（步进 2） | 手动对焦偏移 |
| `ev` | -2–2（步进 0.1） | 曝光补偿 |
| `handheld` | 布尔 | 手持镜头抖动开关 |
| `shakeStrength` | 0–200（步进 5） | 抖动强度，100% 为默认 |
| `autoExposure` | 布尔 | 自动曝光 |
| `autoWhite` | 布尔 | 自动白平衡 |
| `screenOutput` | 25–250（步进 5） | 屏幕亮度 |
| `autoScreen` | 布尔 | 屏幕亮度随环境光变化 |
| `lensGlow` | 0–100（步进 5） | 高光光晕 |
| `shutter` | `0` 关闭 / `120` / `60` / `48` / `30` / `15` | 快门与运动模糊（1/秒） |

### note：便签窗口

| 参数 | 取值 / 范围 | 说明 |
| --- | --- | --- |
| `showNoteWindow` | 布尔 | 是否显示便签窗口 |
| `styleSelect` | `glass` / `quick` | 液态玻璃便签 / 快速备忘录 |
| `paperW` | 300–1588 | 窗口宽度 |
| `paperH` | 240–1139 | 窗口高度 |

新便签默认使用 21 点正文，行高为 32 点。每段可以单独设为 32 点粗体标题，选择左对齐、居中或右对齐。首段格式保存在 `bodyStyle`，后续文字块保存 `kind` 和 `align`。旧快照缺少首段格式时仍按旧版标题规则读取。插图保留直角。前置窗口显示彩色圆点与右下角缩放手柄，后置窗口的圆点转灰，工具栏高光减弱。

便签面板保持原有深色玻璃外观，**只有工具栏/浮动按钮**使用 Liquid Glass Studio 材质
（参数名、范围、步进、默认值与上游 `src/Controls.tsx` 一致）。按钮折射与模糊采样的是
**便签纸面 + 便签正文/图片**（`notes.js` 画布的内容区），不采样便签外的场景背景；工具栏
图标、标题、状态栏、圆点等前景元素仍以原样绘制在玻璃之上。旧快照缺失的下列字段
按默认值回填。

| 参数 | 取值 / 范围 | 说明 |
| --- | --- | --- |
| `refThickness` | 1–80 | 玻璃折射厚度（边缘折射带宽度） |
| `refDistance` | 0–0.2 | 背景距离（折射位移系数） |
| `refFactor` | 1–4 | 折射率 |
| `refDispersion` | 0–50 | 色散增益（RGB 分离） |
| `tintColor` | `#rrggbb` | 染色颜色 |
| `tintAlpha` | 0–100（%） | 染色不透明度（0 为纯透明玻璃） |
| `frost` | 0–200 | 默认 0，保留玻璃下方的文字笔画与边缘折射。调高后增加模糊半径 |
| `blurEdge` | 布尔 | 模糊边缘：全模糊 / 随边缘高度混合 |
| `glareAngle` | -180–180（°） | 光照角度 |
| `glareFactor` | 0–120 | 高光强度 |
| `glareRange` | 0–100 | 高光范围 |
| `glareHardness` | 0–100 | 高光硬度 |
| `glareConvergence` | 0–100 | 高光聚拢度 |
| `glareOppositeFactor` | 0–100 | 高光对侧强度 |
| `refFresnelFactor` | 0–100 | 菲涅尔强度 |
| `refFresnelRange` | 0–100 | 菲涅尔范围 |
| `refFresnelHardness` | 0–100 | 菲涅尔硬度 |
| `darkEdgeFactor` | 0–100（%） | 暗边强度 |
| `darkEdgeWidth` | 0–10（px） | 暗边宽度 |
| `darkEdgeRange` | 0–100（%） | 暗边截止范围 |
| `darkEdgeFade` | 0–100（%） | 暗边渐隐比例 |
| `darkEdgeSoftness` | 0–5（px） | 暗边边宽柔化 |
| `darkEdgeLighting` | 0–100（%） | 暗边受光权重 |
| `shadowFactor` | 0–100 | 阴影强度 |
| `shadowExpand` | 2–100 | 阴影扩散 |
| `shadowPosX` | -20–20 | 阴影偏移 X |
| `shadowPosY` | -20–20 | 阴影偏移 Y |

上游的形状/动态参数（`shapeWidth`、`shapeHeight`、`shapeRadius`、`shapeSmoothing`、
`mergeRate`、`springSizeFactor`、`showShape1`）未暴露：它们描述上游演示画布上的
圆角矩形/鼠标跟随形变，便签面板不是液态玻璃，也不做鼠标跟随。

### render：预览与路径追踪

| 参数 | 取值 | 说明 |
| --- | --- | --- |
| `renderMode` | `live` / `auto` | 网页预览渲染方式，不影响 CLI 导出 |
| `bounces` | `2` / `5` / `9` / `13` | 路径追踪最大路径深度，`videoRenderer=trace` 时生效 |
| `spp` | `8` / `32` / `128` / `512` | 网页预览每像素采样，不影响 CLI 导出 |
| `traceScale` | `.5` / `.75` / `1` | 网页预览追踪分辨率，不影响 CLI 导出 |
| `ptFilter` | `on` / `off` | 路径追踪降噪，`videoRenderer=trace` 时生效 |
| `stage` | `empty` / `studio` | 反射环境：悬浮 / 摄影棚，`videoRenderer=trace` 时生效 |
| `quality` | `0`–`5` | 实时抗锯齿档位；`videoRenderer=live` 时用于超采样（单帧最高 2× 超采样） |

### video：视频输出

| 参数 | 取值 | 说明 |
| --- | --- | --- |
| `videoRatio` | `3:4` / `9:16` / `16:9` / `4:3` / `1:1` | 画面比例 |
| `videoSize` | `720` / `1080` / `2160` | 分辨率，按**短边像素**计算 |
| `videoFPS` | `24` / `25` / `30` / `60` / `120` | 帧率 |
| `videoDuration` | 0.5–15（步进 0.1） | 时长（秒） |
| `videoRenderer` | `live` / `trace` | 导出渲染器：实时画质 / 路径追踪 |
| `videoSamples` | `2` / `4` / `8` / `16` / `32` | 路径追踪每帧采样数，仅 `videoRenderer=trace` 生效 |
| `videoCodec` | `auto` / `vp8` / `vp9` | 视频编码；`auto` 在 1080p 及以下优先 VP8，4K 优先 VP9 |

封装格式不在 `parameters` 中：网页端在视频面板「封装格式」选择 WebM 或 MP4（H.264）；
命令行通过 `--format webm|mp4` 选择，或由 `--name` 的文件后缀推断。

## output 同步规则

改 `parameters.video` 后，`output` 必须按下式重算（`shot-params.cjs` 已自动处理）：

- `width`/`height`：设比例为 `h:v`，`scale = videoSize / min(h, v)`，
  `width = round(h * scale / 2) * 2`，`height = round(v * scale / 2) * 2`
- `fps = +videoFPS`
- `frames = round(fps * +videoDuration)`
- `framing`（裁切框）：
  - `fullWidth`/`fullHeight`：取景用的浏览器视口尺寸，必须是 1–16384 的整数，
    默认沿用快照原值
  - `aspect = width / height`
  - `width = min(fullWidth, fullHeight * aspect)`，`height = width / aspect`
  - `left = (fullWidth - width) / 2`，`top = (fullHeight - height) / 2`
  - `x`/`y`：主体位置偏移，范围 `-0.7`–`0.7`（只改偏移时其它字段无需变化）

常见比例与像素对照：

| 比例 | 720p | 1080p | 4K（短边 2160） |
| --- | --- | --- | --- |
| 3:4 | 720×960 | 1080×1440 | 2160×2880 |
| 9:16 | 720×1280 | 1080×1920 | 2160×3840 |
| 16:9 | 1280×720 | 1920×1080 | 3840×2160 |
| 4:3 | 960×720 | 1440×1080 | 2880×2160 |
| 1:1 | 720×720 | 1080×1080 | 2160×2160 |

## 使用 shot-params.cjs

```text
node shot-params.cjs <shot.json> [选项]

常用选项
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
```

`--set` 支持 `参数名` 或 `组.参数名`（如 `bounces`、`render.bounces`、`lighting.temp`），
布尔参数写 `true`/`false`。

也可以用 `--config` 批量覆盖，适合保存常用风格：

```json
{
  "parameters": {
    "video": {"videoRenderer": "trace", "videoSamples": "32", "videoDuration": "4"},
    "render": {"bounces": "9", "ptFilter": "on", "stage": "studio"},
    "lighting": {"temp": 3200, "warm": 60}
  }
}
```

```sh
node shot-params.cjs shot.json --config warm-trace.json --out shot-warm.json
```

## 渲染与示例

```sh
# 基础导出（输出到 videos/shot.webm）
npm run render -- ./shot.json --out ./videos

# 指定输出文件名
npm run render -- ./shot.json --out ./videos --name 4k-trace.webm

# 导出 MP4（浏览器内原生 H.264 编码与 MP4 封装，无外部依赖）
npm run render -- ./shot.json --out ./videos --format mp4
npm run render -- ./shot.json --out ./videos --name shot.mp4

# 无 GPU / 无 X server 的 Linux 环境
xvfb-run -a npm run render -- ./shot.json --out ./videos
```

> MP4 采用 H.264 编码（`avc1.640033` 等档位按浏览器支持自动选择），要求浏览器支持
> WebCodecs H.264 编码；无音轨、黑底，与 WebM 输出内容一致。MP4 的码率按
> `width × height × fps × 0.24` 计算。

常用配置示例：

```sh
# 竖屏 1080p 实时渲染 3 秒
node shot-params.cjs shot.json --ratio 9:16 --size 1080 --fps 30 --duration 3

# 路径追踪短片（更慢，画面更真实）
node shot-params.cjs shot.json --renderer trace --samples 16 \
  --set bounces=9 --set ptFilter=on --set stage=studio --duration 2

# 4K 横屏优先 VP9
node shot-params.cjs shot.json --ratio 16:9 --size 2160 --fps 30 --codec vp9

# 调整环境光与色温后另存一份，不覆盖原快照
node shot-params.cjs shot.json --set light.int=80 --set light.temp=3200 --out shot-warm.json
```

> 无桌面环境的 Linux 服务器需要 `xvfb-run -a` 包装命令；无可用 GPU 时可加 `--software`
> 使用 SwiftShader 软件渲染。

## 并行渲染（分段 + 拼接）

`render-parallel.cjs` 会把快照按帧区间拆成多段，同时启动多个 `render-cli.cjs` 进程渲染，
完成后由内置的 WebM 合并器（`webm-merge.cjs`）按时间戳拼接成单个视频，无需 ffmpeg：

```sh
xvfb-run -a node render-parallel.cjs ./shot.json --out ./videos --jobs 3
xvfb-run -a node render-parallel.cjs ./shot.json --out ./videos --name std-par.webm --jobs 2 --keep
```

- `--jobs`：并行分段数，默认 3（实测 3 路最佳，4 路收益递减）
- `--keep`：保留分段 WebM 和临时目录，便于排查
- `--software` / `--browser`：透传给 `render-cli.cjs`
- `--format mp4`：MP4 暂不支持分段合并，会自动改为单进程渲染（忽略 `--jobs`）
- 快照按 `output.frames` 均分，每段自动处理帧时间偏移与手持/日期/壁纸动画状态预热，
  与单进程整段渲染画面一致（实测各时刻 MAE < 1.3/255）

在 NVIDIA A10（ANGLE Vulkan）上的实测（std 配置，1080×1440 · 30fps · 78 帧 · 路径追踪 32 采样 · 路径深度 13）：

| jobs | 用时 | 加速 |
| --- | --- | --- |
| 1（串行） | 127.5 s | 1.00× |
| 2 | 65.2 s | 1.96× |
| 3 | 55.8 s | 2.29× |
| 4 | 56.2 s | 2.27× |

## 常见错误

| 报错 | 原因与处理 |
| --- | --- |
| `需要由 iPad Studio 导出的版本 1 JSON 快照` | `format`/`version` 不正确 |
| `参数无效：xxx` | `parameters` 缺键、值超出范围或不在选项中；数值参数必须写成字符串，布尔必须为 `true`/`false` |
| `快照中的输出规格或取景尺寸与参数不一致` | `output` 未与 `parameters.video` 同步，用 `shot-params.cjs` 重算或重新保存快照 |
| `快照中的裁切范围无效` | `framing` 的 `left`/`top`/`width`/`height` 不符合第 4 节公式 |
| `快照缺少当前使用的图片` | `outside=custom` 或 `wallChoice=6` 时需提供 `images` 中对应的 data URL |
| `场景状态无效` | `scene` 缺少字段或数值非法，见下节 |
| `输出文件已存在` | 用 `--name` 指定新文件名或删除旧文件 |
| `路径追踪超时` | 降低分辨率、采样数或时长，或改用 `videoRenderer=live` |

## scene 状态说明

`scene` 通常由网页自动生成，手改时注意：

- `scene.camera` 需包含 `shot.json` 中全部字段；`cameraDistance`、`referenceDistance`、
  `focusDistance`、`locked` 必须在 (0, 100000] 内；`mode` 为 `rotate` 或 `move`
- `scene.note` 的 `body`、`recipient`、`wish` 为字符串；`x ≥ 6`、`y ≥ 55`
- `scene.player.song` 为整数且 `0 ≤ song < 曲目数`，`elapsed ≥ 0`
- `scene.animation.wallpaperSeconds`：星河圣诞树壁纸起始动画时间（缺省 3.6）
- `scene.animation.handheldSeconds`：手持镜头抖动起始时间（缺省 0）
