# 浏览器扩展（MVP-B）

与本地 Web（`interfaces/web/`）**平级**。

| 文档 | 说明 |
|------|------|
| [202605191400-browser-extension-enter-before-mvp.md](../../docs/designs/202605191400-browser-extension-enter-before-mvp.md) | MVP-B 总规划、里程碑、合规 |
| [202605201200-browser-extension-ui-toolbar-config-ddd.md](../../docs/designs/202605201200-browser-extension-ui-toolbar-config-ddd.md) | **DDD**：限界上下文、配置边界、工具栏/浮层行为（agent 先读后改） |
| [202605211800-browser-extension-remote-llm-byok-and-cloud.md](../../docs/designs/202605211800-browser-extension-remote-llm-byok-and-cloud.md) | **远端 LLM**：BYOK、内置/自定义 mode、官方云代理（开发指南） |
| [store/README.md](./store/README.md) | **Chrome / Edge 上架**：隐私政策、单一用途、权限说明、文案、打包清单 |

## 构建与加载

```bash
cd interfaces/browser_extension
npm install
npm run build
```

图标（可选重生成）：`python3 scripts/generate-icons.py` → 输出 `icons/icon-*.png`，`npm run build` 会复制到 `dist/icons/`。

Chrome：**扩展程序 → 开发者模式 → 加载已解压的扩展程序** → 选 **`dist/`**。若 `manifest.json` 变更（权限等），在扩展卡片上点 **重新加载**（更新后若新增 `host_permissions`，Chrome 可能再提示一次站点访问权限，请点允许）。

**打开选项页**：点击工具栏上的扩展图标（本扩展**未使用弹出菜单**，点击即打开选项页）；或 `chrome://extensions` → 找到 Beforenter →「扩展程序选项」。建议将图标**固定到工具栏**（拼图图标 → 固定）。**每次在扩展管理页「重新加载」本扩展后，请刷新已打开的 ChatGPT / DeepSeek 等标签页**，否则会出现 `Extension context invalidated`，浮标与整理会异常。在选项页可配置本机 / BYOK、通用长文本宿主开关与黑名单。

**关于 `Extension context invalidated`**：浏览过任意站后，若只重载扩展、**不刷新该站标签页**，控制台可能仍偶发此错误；**刷新该页即可**。`generic-longtext` 已对异步回调做 `.catch` 以减轻未处理 Promise 日志。

## 权限说明（manifest）

| 权限 / 主机 | 用途 |
|-------------|------|
| `storage` | 用户偏好、BYOK 配置（密钥）、浮层位置、模式记忆等 |
| `scripting` | 迁移时卸载旧版动态注册的 content script |
| `host_permissions: <all_urls>` + `127.0.0.1` / `localhost` | 安装时授予；**静态注入** `generic-longtext.js`（`all_frames: true`）；本机 `fetch /api/optimize` |
| BYOK 第三方 `origin/*` | 选项页保存时对端点 `origin` 做 `chrome.permissions.request`（`<all_urls>` 通常已覆盖） |

## 行为说明

| 阶段 | 行为 |
|------|------|
| **P0** | 探测 ChatGPT 主输入区。 |
| **P0+** | **主路径**：在原生 **语音 / 发送** 同一 **flex 工具栏行**内插入 **「B」**。**回退**：解析不到工具栏时，仍用相对输入框的 `fixed` 右下角浮标（`src/ui/fallback-anchor-marker.ts`）。 |
| **P1** | 点 **B** → **可拖动**磨砂浮层（**不自动请求**）；选 **模式 chip** → 可选「记住」→ **「开始整理」** 才经 `background` 发起整理请求；可改模式再整理；**替换到输入框**；位置与（可选）模式写入 `chrome.storage.local`。 |
| **P4（全网浮标）** | **ChatGPT**：工具栏「B」+ 回退（`generic-longtext` 在 ChatGPT 域名被 exclude）。**其它站点**：安装后即注入；**聚焦**输入框/回复框/搜索框显示右上圆标 B；选项可 **暂停** 或 **URL 黑名单**。`all_frames: true` 覆盖 iframe 内输入框。closed shadow 仍无法挂载。 |

### 连接方式（`activeProfile`）

- **BYOK（`byok`，默认推荐）**：选项页维护**多套连接**（`beforenter.byok.endpoints`）；浮层标题栏切换当前连接（`activeEndpointId`）。后台向 OpenAI 兼容 **`POST …/chat/completions`** 发请求（云端或本机 Ollama 等）；整理 prompt 在扩展内拼装；**content script 不读取密钥**。本机 Ollama 的 403（CORS）由 **declarativeNetRequest** 去掉 `Origin` 处理（v0.0.19+）。
- **本机 API（`local`，高级）**：后台 `fetch` 用户配置的 API 根下的 **`/api/optimize`**（须自行启动本仓库 Python Web）；与 `core/`、`prompts/` 同源，适合完整本地栈或日后检测/脱敏。引擎与密钥仍在 Python `config.yaml`。

设计见 [202605261200](../../docs/designs/202605261200-browser-extension-byok-endpoints-and-single-mode.md)。

本机须启动 API，例如：

```bash
uvicorn interfaces.web.app:app --reload --port 8000
```

## 配置（仓库里放哪）

| 类型 | 位置 | 说明 |
|------|------|------|
| **引擎**（LLM、检测、prompt 路径） | `config.example.yaml` / 本机 `config.yaml` | **仅 Python**；扩展不读。 |
| **扩展默认值** | `src/config/extension-config.ts` | 默认 API 根、`OPTIMIZE_MODE_OPTIONS`、`DEFAULT_OPTIMIZE_MODES`、`STORAGE_KEYS`、浮层默认坐标。 |
| **用户覆盖** | `chrome.storage.local` | 见下表。 |

### Storage 键（节选）

| 键 | 说明 |
|----|------|
| `beforenter.activeProfile` | `local` \| `byok`（互斥） |
| `beforenter.localApiBaseUrl` | 本机 API 根（新）；旧键 `beforenter.apiBaseUrl` 仍可读并由 background 一次性迁移 |
| `beforenter.byok.endpoints` / `beforenter.byok.activeEndpointId` | BYOK 多套连接与当前选用 id；旧单套键迁移后不再写入 |
| `beforenter.optimizeModeId` | 浮层单选整理模式（旧 `optimizeModes` 数组会迁移首项） |
| `beforenter.genericHostEnabled` | `false` 时暂停全网浮标；未设置或 `true` 为开启 |
| `beforenter.genericHostBlacklist` | JSON 字符串数组：当前页 URL 子串黑名单 |
| `beforenter.optimizePanelRect` | 浮层位置 |

默认 API 根为 **`http://127.0.0.1:8000`**（与根目录 README 端口一致）。改端口：选项页「本机 API 根」或旧键 `beforenter.apiBaseUrl`；或改 `extension-config.ts` 后重新 build。

## 其它

- **路线图**：Chat 类站点 **Adapter + 工具栏** 为主；**P4** 为次目标（翻译框、长表单等），仅回退浮标。  
- **验收**（2026-05）：方案 A、本机 `/api/optimize`、**阶段 1～2**（选项页、`activeProfile`、BYOK 仅 background、`OpenAiCompatible` 路径）、**P4**（可选全站 + 黑名单），见 [211800 第 12 章](../../docs/designs/202605211800-browser-extension-remote-llm-byok-and-cloud.md)。  
- **DOM** 会随 ChatGPT 改版失效，见 `src/adapters/chatgpt-dom.ts`。  
- **替换输入框** 使用 `insertText` / `textarea.value`；ProseMirror 若不兼容再专项适配。
