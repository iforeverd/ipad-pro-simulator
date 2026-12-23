# 参考卡片矫正与前端几何规范

本目录是参考图片的矩形矫正成品、圆角/白弧/按钮量测数据和前端还原说明，供核对项目实现与以后重新量测使用。

## 最终交付物

| 文件 | 内容 |
|---|---|
| `rectified_card.png` | 主成品：904×1017 RGBA，外框圆角外透明 |
| `rectified_preview.png` | 主成品的浅灰底不透明预览 |
| `rectified_portrait.png` | 附加成品：内嵌人像单独整平裁切，786×765 RGBA |
| `rectified_portrait_preview.png` | 人像裁切的浅灰底预览 |
| `frontend_spec.md` | 完整前端还原规范；第 9 节记录本项目实际落地的换算值与修正项 |
| `ui_tokens.json` | 机器可读令牌（参考卡量测值 + 604×764 pt 项目映射值） |
| `measurements.json` | 透视四边形、单应矩阵与圆角拟合数据 |
| `corner_radius_guide.png` | 外框圆角与白弧半径标注图（参考卡） |
| `bottom_right_geometry.png` | 右下编辑按钮、编辑图标、白弧的 4× 几何标注图 |
| `bottom_right_controls.svg` | 右下按钮/图标/白弧的 904×1017 坐标 SVG 参考 |
| `ui_layout_overlay.png` | 全画布控件包围盒叠加图 |
| `note_ui_before_after.png` | 项目实际渲染的新旧对照（默认玻璃便签） |
| `source.png` | 参考原图 1082×1250，供 `rectify.py` 复现 |

## 复现

需要 Python 3、`opencv-python`、`numpy`、`Pillow`。

```powershell
python rectify_output/rectify.py
python rectify_output/make_frontend_guides.py
```

`rectify.py` 读取同目录的 `source.png`，重新生成矫正成品、测量数据和圆角标注图。`make_frontend_guides.py` 读取已生成的成品，重画右下角几何标注和全画布叠加图。

项目中的玻璃便签按钮/圆角/白弧使用 `note-geometry.js` 与 `liquid/composite.glsl` 中的 604×764 pt 基准值；它们与参考卡 904×1017 值的换算关系为 `× 604 / 904`（白弧角度不缩放）。

## 项目自带的验证脚本

- `glass-test.cjs`、`notes-test.cjs` 等：项目已有回归截图脚本。
- `frost-verify.cjs`：液态玻璃按钮压在便签正文上的模糊半径分档验证，并覆盖关闭「模糊边缘」分支。用法：`node frost-verify.cjs <tag> [page]`，截图写入根目录的 `_fv-*.png`（已被 `.gitignore` 的 `/*.png` 忽略）。
