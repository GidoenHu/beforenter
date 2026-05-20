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

Chrome：**扩展程序 → 开发者模式 → 加载已解压的扩展程序** → 选 **`dist/`**。若 `manifest.json` 变更（权限等），在扩展卡片上点 **重新加载**。

## 行为说明

| 阶段 | 行为 |
|------|------|
| **P0** | 探测 ChatGPT 主输入区。 |
| **P0+** | **主路径**：在原生 **语音 / 发送** 同一 **flex 工具栏行**内插入 **「B」**（与原生控件并列）。**回退**：解析不到工具栏时，仍用相对输入框的 `fixed` 右下角浮标。 |
| **P1** | 点 **B** → **可拖动**磨砂浮层（**不自动请求**）；选 **模式 chip** → 可选「记住」→ **「开始整理」** 才经 `background` 调 **`/api/optimize`**；可改模式再整理；**替换到输入框**；位置与（可选）模式写入 `chrome.storage.local`。 |

本机须启动 API，例如：

```bash
uvicorn interfaces.web.app:app --reload --port 8000
```

## 配置（仓库里放哪）

| 类型 | 位置 | 说明 |
|------|------|------|
| **引擎**（LLM、检测、prompt 路径） | `config.example.yaml` / 本机 `config.yaml` | **仅 Python**；扩展不读。 |
| **扩展默认值** | `src/config/extension-config.ts` | 默认 API 根、`OPTIMIZE_MODE_OPTIONS`、`DEFAULT_OPTIMIZE_MODES`、`STORAGE_KEYS`、浮层默认坐标。 |
| **用户覆盖** | `chrome.storage.local` | 键名见 `STORAGE_KEYS`：`apiBaseUrl`、浮层 `panelRect`、**`optimizeModes`（上次勾选的模式 id）**。 |

默认 API 根为 **`http://127.0.0.1:8000`**（与根目录 README 端口一致）。改端口：优先在 storage 写 `beforenter.apiBaseUrl`；或改 `extension-config.ts` 后重新 build。

## 其它

- **路线图**：Chat 类站点 **Adapter + 工具栏** 为主；**P4** 计划增加 **通用长文本启发式宿主**（翻译等场景为次目标，仅回退浮标），见 [191400 里程碑 P4](../../docs/designs/202605191400-browser-extension-enter-before-mvp.md) 与 [211800 阶段 6](../../docs/designs/202605211800-browser-extension-remote-llm-byok-and-cloud.md)。  
- **验收**（2026-05）：方案 A（打开浮层不自动请求）、模式 chip、「记住」、`/api/optimize`、再次整理与替换输入框，已在 **本地 Chrome + ChatGPT** 手测通过。
- **DOM** 会随 ChatGPT 改版失效，见 `src/adapters/chatgpt-dom.ts`。
- **替换输入框** 使用 `insertText` / `textarea.value`；ProseMirror 若不兼容再专项适配。
