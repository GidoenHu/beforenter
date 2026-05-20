# 浏览器扩展（MVP-B）

与本地 Web（`interfaces/web/`）**平级**：在常用网页 Chat 中做 **Enter 前内容整理**。规划见 [`docs/designs/202605191400-browser-extension-enter-before-mvp.md`](../../docs/designs/202605191400-browser-extension-enter-before-mvp.md)。

## 开发

```bash
cd interfaces/browser_extension
npm install
npm run build
```

在 Chrome：**扩展程序 → 开发者模式 → 加载已解压的扩展程序**，选择本目录下的 **`dist/`**（构建产物，已 `.gitignore`）。

## 当前实现（P0）

- **站点**：`chatgpt.com` / `chat.openai.com`。
- **行为**：`content` 脚本探测主输入区；找到后由 service worker 在扩展图标上显示 **小绿点角标**（`·`），未找到则清空。不改写输入、不自动请求网络。

## 下一步（设计稿里程碑）

- P1：侧栏 / 浮层与一键整理（可接 L0 用户自有 API 或 L1 本机 FastAPI）。
- 站点 Adapter 版本化与更多宿主。
