# Linux 无头渲染

在网页的 **设置 → 快照 → 保存快照** 导出 JSON。文件包含构图、屏幕内容、嵌入的图片和视频设置。

在支持 Playwright 的 Linux 发行版上，安装 Node.js 22 或更新版本。在项目根目录运行以下命令。

```sh
npm ci
node node_modules/playwright-core/cli.js install --with-deps chromium
npm run build
npm run render -- ./shot.json --out ./videos
```

成功后会生成 `./videos/shot.webm`。进度和编码信息写到标准错误，最终文件的绝对路径写到标准输出。发生错误时退出码为非零。已有文件会保留，可以用 `--name` 指定其他文件名。

加 `--live` 会在视频保存后自动生成 iOS 实况照片资源对（同目录的 `<文件名>-live/` 下：
JPEG + MOV + `manifest.json` + 供 iPhone「文件」App 导入的 `.pvt.zip`）。`--live-duration`、`--live-start`、`--live-still`
控制片段与封面帧；H.264 MP4 配合 `--format mp4 --live` 不需要二次转码。此步骤需要
PATH 中的 `ffmpeg` / `ffprobe`，格式与导入说明见 README 的「实况照片（iOS Live Photo）」。

## 浏览器和 GPU

如果服务器已安装 Chrome 或 Chromium，可以通过 `--browser` 指定可执行文件。

```sh
npm run render -- ./shot.json --out ./videos --name shot-v2.webm --browser /usr/bin/chromium
```

无可用 GPU 时，可在可信输入上加 `--software` 使用 SwiftShader。软件渲染适合短片测试。路径追踪需要浏览器的浮点 WebGL 渲染能力，编码规格取决于浏览器支持。网页默认使用 WebM 输出（无音轨），视频面板也可选择 MP4（H.264）；命令行通过 `--format` 或 `--name` 后缀选择相同配置。

Linux 服务器应安装可覆盖便签内容的字体，尤其是 CJK 字体和 Emoji 字体。字体回退、时区、GPU 和视频编码器的差异都可能影响与另一台机器的逐像素一致性。

## 快照与成片

命令行使用快照里的原始取景尺寸、裁切框和主体偏移，再调用与网页相同的逐帧渲染器和编码器。尺寸、帧率、时长、渲染方式、采样数和编码偏好来自快照。路径深度、反射环境、降噪与实时抗锯齿同样从快照载入。

快照记录构图和参数。新保存的快照还记录手持镜头和壁纸的动画时间。旧快照仍可导入，手持轨迹从起点开始，星河树从开场完成的位置开始。粒子的瞬时状态与路径追踪累积缓冲区不存入快照。

参数设置方法与 `shot-params.cjs` 快捷工具见 `RENDERING-PARAMETERS.md`。
