# Blender GLB 模型放置目录

将你在 Blender 中制作并导出的压缩模型命名为 `sakura.glb` 放到此目录下（即 `public/models/sakura.glb`），重新推送到 GitHub 后，网页会自动加载你的精细 Blender 场景，替换掉内置的樱花占位场景。

### Blender 导出推荐设置
- 格式：`glTF 2.0 (.glb)`
- 勾选：`Apply Modifiers`、`+Y Up`
- 勾选压缩：`Compression (Draco)`（体积可缩小 70%+）
- 贴图分辨率建议：`1024x1024` 或 `2048x2048`（WebP/JPG）
