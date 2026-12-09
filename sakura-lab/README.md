# 樱花溪谷 3D 实验版（Vite + React Three Fiber + TypeScript）

本工程采用现代 Web 3D 架构，彻底解决纯手写相机乱跳、代码难以维护的问题，并支持无缝接入 Blender 导出的 `.glb` 高精度场景。

## 本地运行
```bash
npm install --legacy-peer-deps
npm run dev
```

## GitHub Pages 自动部署
已内置 `.github/workflows/deploy.yml`：
1. 将本项目推送到 GitHub 仓库（分支 `main`）。
2. 打开仓库 `Settings -> Pages -> Build and deployment -> Source`，选择 **GitHub Actions**。
3. 等待 Actions 跑完绿勾，即可通过 `https://<你的用户名>.github.io/<仓库名>/` 访问。
