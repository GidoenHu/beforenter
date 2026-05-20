# 浏览器扩展（MVP-B）

与本地 Web（`interfaces/web/`）**平级**。

| 文档 | 说明 |
|------|------|
| [202605191400-browser-extension-enter-before-mvp.md](../../docs/designs/202605191400-browser-extension-enter-before-mvp.md) | MVP-B 总规划、里程碑、合规 |
| [202605201200-browser-extension-ui-toolbar-config-ddd.md](../../docs/designs/202605201200-browser-extension-ui-toolbar-config-ddd.md) | **DDD**：限界上下文、配置边界、工具栏/浮层行为（agent 先读后改） |
| [202605211800-browser-extension-remote-llm-byok-and-cloud.md](../../docs/designs/202605211800-browser-extension-remote-llm-byok-and-cloud.md) | **远端 LLM**：BYOK、内置/自定义 mode、官方云代理（开发指南） |

## 构建与加载

```bash
cd interfaces/browser_extension
npm install
npm run build
```

Chrome：**扩展程序 → 开发者模式 → 加载已解压的扩展程序** → 选 **`dist/`**。若 `manifest.json` 变更（权限等），在扩展卡片上点 **重新加载**（更新后若新增 `host_permissions`，Chrome 可能再提示一次站点访问权限，请点允许）。

**打开选项页**：点击工具栏上的扩展图标（本扩展**未使用弹出菜单**，点击即打开选项页）；或 `chrome://extensions` → 找到 Beforenter →「扩展程序选项」。建议将图标**固定到工具栏**（拼图图标 → 固定）。**每次在扩展管理页「重新加载」本扩展后，请刷新已打开的 ChatGPT / DeepSeek 等标签页**，否则会出现 `Extension context invalidated`，浮标与整理会异常。在选项页可配置本机 / BYOK、通用长文本宿主开关与黑名单。

**关于 `Extension context invalidated`**：在已开启「通用长文本」并浏览过任意站（如知乎）时，若只重载扩展、**不刷新该站标签页**，控制台可能仍偶发此错误；**不影响已刷新页面的功能**，刷新该页即可。`generic-longtext` 已对异步 `tick` 做 `.catch` 以减轻未处理 Promise 日志。

## 权限说明（manifest）

| 权限 / 主机 | 用途 |
|-------------|------|
| `storage` | 用户偏好、BYOK 配置（密钥）、浮层位置、模式记忆等 |
| `scripting` | 在用户开启「通用长文本」并授予 `<all_urls>` 后，**动态注册** `generic-longtext.js`（默认不注册，避免全站静态注入） |
| `optional_host_permissions: <all_urls>` | 仅当用户在选项页开启通用宿主并同意时授予；用于上述动态脚本 |
| `host_permissions`（ChatGPT + **Gemini / DeepSeek / Google 翻译** 等 + `127.0.0.1` / `localhost`） | 静态注入 content script；本机 `fetch /api/optimize`；预置站点与 ChatGPT 并列声明以便升级扩展时一次告知 |
| BYOK 第三方 `origin/*` | **运行时**通过 `chrome.permissions.request` 在选项页保存时申请（依赖已声明的 `optional_host_permissions`，见 211800 §11） |

## 行为说明

| 阶段 | 行为 |
|------|------|
| **P0** | 探测 ChatGPT 主输入区。 |
| **P0+** | **主路径**：在原生 **语音 / 发送** 同一 **flex 工具栏行**内插入 **「B」**。**回退**：解析不到工具栏时，仍用相对输入框的 `fixed` 右下角浮标（`src/ui/fallback-anchor-marker.ts`）。 |
| **P1** | 点 **B** → **可拖动**磨砂浮层（**不自动请求**）；选 **模式 chip** → 可选「记住」→ **「开始整理」** 才经 `background` 发起整理请求；可改模式再整理；**替换到输入框**；位置与（可选）模式写入 `chrome.storage.local`。 |
| **P4（通用长文本）** | **ChatGPT**：仍为工具栏「B」+ 回退浮标。**Google 翻译 / Gemini / DeepSeek**：`manifest` 已静态注入 `generic-longtext.js`（**小圆浮标 B**，贴大输入区一角），**不必**先开「全站扫描」；翻译页使用 `all_frames: true` 以覆盖内嵌框架。其它任意网站仍依赖选项里「通用长文本」+ `<all_urls>`。若 DOM 在 **closed shadow** 内则无法挂载（当前仅穿透 open shadow）。 |

### 连接方式（`activeProfile`）

- **本机（`local`）**：后台 `fetch` 用户配置的 API 根下的 **`/api/optimize`**（与现有 Web MVP 一致）；引擎与密钥仍在 Python `config.yaml`。
- **BYOK（`byok`）**：后台读取 `chrome.storage.local` 中的 Base URL / Model / **API Key**，向 OpenAI 兼容 **`POST …/chat/completions`** 发请求；**content script 不读取密钥**（仅通过 `BEFORENTER_GET_CONNECTION_INFO` 获知是否已配置完整）。内置 prompt 与 `prompts/default.yaml` 的 `optimize_expression` 子集对齐（`src/presets/builtin-optimize-presets.ts`）。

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
| `beforenter.byok.baseUrl` / `model` / `apiKey` | BYOK；**密钥仅应由选项页与 background 写入/读取** |
| `beforenter.genericHostEnabled` | `true` 时注册通用长文本 content script |
| `beforenter.genericHostBlacklist` | JSON 字符串数组：当前页 URL 子串黑名单 |
| `beforenter.optimizePanelRect` | 浮层位置 |
| `beforenter.optimizeModes` | 上次勾选的模式 id |

默认 API 根为 **`http://127.0.0.1:8000`**（与根目录 README 端口一致）。改端口：选项页「本机 API 根」或旧键 `beforenter.apiBaseUrl`；或改 `extension-config.ts` 后重新 build。

## 其它

- **路线图**：Chat 类站点 **Adapter + 工具栏** 为主；**P4** 为次目标（翻译框、长表单等），仅回退浮标。  
- **验收**（2026-05）：方案 A、本机 `/api/optimize`、**阶段 1～2**（选项页、`activeProfile`、BYOK 仅 background、`OpenAiCompatible` 路径）、**P4**（可选全站 + 黑名单），见 [211800 第 12 章](../../docs/designs/202605211800-browser-extension-remote-llm-byok-and-cloud.md)。  
- **DOM** 会随 ChatGPT 改版失效，见 `src/adapters/chatgpt-dom.ts`。  
- **替换输入框** 使用 `insertText` / `textarea.value`；ProseMirror 若不兼容再专项适配。
