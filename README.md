# Fancy-Rat（《养鼠鼠》）

## 本地预览打开方式

### 方式一：零服务器一点击直接预览（推荐，永不拒绝连接）
- 直接双击或点击项目根目录下的 `preview.html`（或 `index.html`、`miniprogram/preview/index.html`），用浏览器打开即可直接交互体验，无需启动任何后台服务。

### 方式二：Windows 双击启动本地 HTTP 服务
- 如需通过 `http://127.0.0.1` 访问，双击项目根目录下的 `start-preview.cmd` 即可自动起服务并弹出浏览器。

### 方式三：命令行启动（跨平台）
- 启动并自动打开浏览器：
  ```bash
  npm run preview
  ```
- 仅启动本地服务（不自动弹出浏览器）：
  ```bash
  npm run preview:serve
  ```
- 默认地址：`http://127.0.0.1:4173/miniprogram/preview/index.html`（访问 `http://127.0.0.1:4173/` 会自动跳转；若 `4173` 被占用会自动顺延空闲端口，也可通过 `--port 8080` 指定端口）。

### 方式四：微信开发者工具 / GitHub Pages
- 在微信开发者工具中选择「小游戏」，导入项目根目录，点击「编译」。小游戏入口为 `miniprogram/game.js`。
- 仓库开启 GitHub Pages（`main` 分支根目录）后，可直接通过在线页面一点击预览。

## 单元测试
- 运行服务端领域逻辑测试：
  ```bash
  npm test
  ```
