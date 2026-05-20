# 浏览器扩展（MVP-B）

与本地 Web（`interfaces/web/`）**平级**。规划真源：[202605191400-browser-extension-enter-before-mvp.md](../../docs/designs/202605191400-browser-extension-enter-before-mvp.md)。

## 构建与加载

```bash
cd interfaces/browser_extension
npm install
npm run build
```

Chrome：**扩展程序 → 开发者模式 → 加载已解压的扩展程序** → 选 **`dist/`**。升级后若改了 `manifest.json`（如新增 `host_permissions`），需在扩展卡片上点 **重新加载**。

## 行为说明

| 阶段 | 行为 |
|------|------|
| **P0** | 探测 ChatGPT 主输入区（`chatgpt.com` / `chat.openai.com`）。 |
| **P0+** | 在输入框**视口内右下角**附近显示 **「B」** 小圆钮（Grammarly 式浮标），随滚动/缩放移动。 |
| **P1** | 点击 **B** → 右侧浮层调用本机 **`http://127.0.0.1:8000/api/optimize`**（与根目录 README 的 uvicorn 端口一致）；可 **替换到输入框**。 |

本机 API 须已启动，例如：

```bash
uvicorn interfaces.web.app:app --reload --port 8000
```

FastAPI 已加 **CORS**（`allow_origins=["*"]`），便于扩展从 `chrome-extension://` 发起请求。改端口时同时改 `src/background.ts` 里的 `API_BASE`（后续可改为 `chrome.storage` 配置）。

## 说明

- **DOM 选择器**会随 ChatGPT 改版失效，见 `src/adapters/chatgpt-dom.ts`。
- **替换输入框**依赖 `execCommand('insertText')` / `textarea` 赋值；若某版 ProseMirror 不兼容，再在 adapter 里专项处理。
