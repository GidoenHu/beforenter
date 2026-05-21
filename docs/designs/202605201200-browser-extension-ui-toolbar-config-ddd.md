# 浏览器扩展：工具栏挂载、浮层交互与配置边界（DDD 笔记）

> **日期**：2026-05-20  
> **目的**：把「配置放哪」「入口按钮与原生控件并列」「整理浮层可拖动与记忆」写成**可协作的领域模型**，便于人与 agent 先对齐再改代码。  
> **关联**：[202605191400-browser-extension-enter-before-mvp.md](./202605191400-browser-extension-enter-before-mvp.md)、[202605191200-configuration-and-prompt-assets.md](./202605191200-configuration-and-prompt-assets.md)、[202605211800-browser-extension-remote-llm-byok-and-cloud.md](./202605211800-browser-extension-remote-llm-byok-and-cloud.md)（BYOK/云代理时密钥与 Provider 边界）

---

## 1. 限界上下文（Bounded Context）

| 上下文 | 职责 | 技术载体 |
|--------|------|-----------|
| **Chat 宿主 UI** | ChatGPT DOM、原生发送/语音等控件 | 第三方页面（不可控） |
| **Composer 适配** | 解析「主输入区 + 工具栏锚点」；DOM 变更时重算 | `content` + `adapters/chatgpt-dom` |
| **扩展呈现** | 「B」按钮样式、整理浮层 UI/拖动 | `content` + `ui/*`（Shadow DOM） |
| **本地网关** | 代表扩展向本机 HTTP 发请求；可读取用户覆盖的 Base URL | `service_worker`（`background`） |
| **BeforEnter API** | `/api/optimize` 等；LLM 与 YAML 配置 | Python `interfaces/web` + `config.yaml` |

**原则**：敏感策略与密钥留在 **API 上下文**；扩展上下文只持有**非秘密**默认值与用户显式写入的 **Base URL**（仍属用户本机偏好，不作安全边界）。

---

## 2. 聚合与配置（Configuration）

### 2.1 两类配置（必须区分）

1. **引擎配置**（LLM、prompt 路径、检测开关）  
   - **位置**：仓库 `config.example.yaml` / 本机 `config.yaml`。  
   - **消费者**：仅 Python 进程。  
   - **扩展**：不读取、不打包。

2. **扩展运行时偏好**（连接 profile、本机/BYOK 端点、通用宿主开关、整理模式与浮层位置等）  
   - **仓库真源（默认值）**：`interfaces/browser_extension/src/config/extension-config.ts`（单一模块，含 `STORAGE_KEYS`、`DEFAULT_OPTIMIZE_MODES`、`normalizeOptimizeModes` 等）。  
   - **用户覆盖**：`chrome.storage.local`，键名以 `STORAGE_KEYS` 为准（例如 `beforenter.localApiBaseUrl`、旧键 `beforenter.apiBaseUrl` 仍兼容读取；`beforenter.optimizeModes`、`beforenter.optimizePanelRect`、`beforenter.customModes`；BYOK 与 profile 见 [211800](./202605211800-browser-extension-remote-llm-byok-and-cloud.md)）。  
   - **不必**再拆独立 JSON 文件，除非未来要做「无构建步骤的可编辑资源」或 i18n 大包。

### 2.2 是否有必要「独立出来」

- **当前阶段**：一个 `extension-config.ts` + `STORAGE_KEYS` 常量即够；避免配置散落三处（background / panel / README 各写一遍）。  
- **演进**：若出现多 profile、多环境切换，再抽 `config/schema` 或构建时注入；仍保持「秘密不进扩展」。

---

## 3. 领域行为：入口按钮（Composer Action）

### 3.1 问题域

用户期望 **与原生语音、发送在一条工具栏里并列**（视觉 + 焦点顺序），而不是贴在「多行文本框内容区」的某一角。

### 3.2 策略

- **主路径（Toolbar 挂载）**：若能解析到 **发送按钮**及其 **父级工具栏行**，则在同一 `HTMLElement` 内 `insertBefore(我们的 host, 语音或发送)`，样式为 `inline-flex`，与原生按钮对齐。  
  - **实现注意**：`insertBefore` 的参照节点必须是 **插入父节点** 的直接子节点；语音/发送常位于 `toolbar` 的内层 flex 容器内，应对 **`anchor.parentNode`** 调用 `insertBefore`，否则会抛 `NotFoundError` 并导致节点挂接失败。  
- **回退路径（Composer 锚定）**：仅有输入区、无法稳定解析工具栏时，回退为相对 **composer 矩形** 的右下角 `fixed` 定位（与旧版等价），并在 README 标明「站点改版后可能只剩回退」。

### 3.3 领域事件（概念）

- `ComposerMountContextChanged`：适配器发现上下文变化 → 呈现层卸载/重挂入口按钮。

---

## 4. 领域行为：整理浮层（Optimize Panel）

### 4.1 能力

- **拖动**：标题栏为 drag handle；`pointer` 事件，移动时更新 `fixed` 的 `left/top` 并视口夹紧。  
- **记忆**：拖动结束写入 `chrome.storage.local`；下次打开读取，缺省为设计稿中的默认位置。  
- **视觉**：磨砂玻璃（`backdrop-filter` + 半透明背景），与页面有层次分离。

### 4.2 与配置的衔接

- 默认位置、默认 `modes`、**内置**可选模式列表来自 `extension-config.ts`（`OPTIMIZE_MODE_OPTIONS` / `BUILTIN_CHIP_MODE_IDS`）；持久化位置使用 `STORAGE_KEYS.panelRect`，持久化上次勾选的模式使用 `STORAGE_KEYS.optimizeModes`（仅在用户勾选「记住」并发起整理时写入）。  
- **自定义整理 mode**：`STORAGE_KEYS.customModes`（JSON 数组，校验见 211800 附录 A）；选项页编辑并保存。浮层 chip 由 `merge-optimize-catalog.ts` 的 `buildOptimizeModeChips` 合并**内置在前 + 同 id 覆盖文案 + 其余自定义 id**，与 `normalizeOptimizeModes(selected, extraAllowedIds)` 对齐，避免存储里出现「幽灵 id」却无法勾选。

### 4.3 整理请求：两阶段（方案 A）

1. **idle**：打开浮层**不**自动请求 LLM；用户通过 chip 选择 `modes`（**内置 id** 与 `prompts/default.yaml` 的 `mode_labels` 对齐；**自定义 id** 仅 BYOK 路径按用户模板拼装，见 211800 §9）。  
2. **run**：用户点击「开始整理」→ 可选「记住本次所选模式」→ `content` 经 `sendMessage` 交由 `background`：`local` profile 请求本机 `/api/optimize` 且 **仅传递** Python 侧已有 `mode_labels` 键（`LOCAL_OPTIMIZE_MODE_IDS`），若选中列表在本机无可用 id 则回退 `clarity`+`concise`；`byok` profile 则携带完整所选 modes 与 `getCustomModes()` 结果走 OpenAI 兼容接口。结果区预览后再「替换到输入框」。  
3. **again**：成功后可改 chip 再点「开始整理」覆盖预览。

---

## 5. Agent 开发实践（与本仓库的配合）

1. **先读本文件 + `202605191400`**，再改 `adapters` / `ui` / `config`。  
2. **改 DOM 策略**时同步更新 §3 与 README「已知限制」。  
3. **不**在扩展内引入 `config.yaml`；**本机路径**下本机地址默认值放在 `extension-config.ts` + `background` 的 storage 回退链。**BYOK 与用户密钥**仅允许出现在 `background` + storage，见 [202605211800](./202605211800-browser-extension-remote-llm-byok-and-cloud.md)。

---

## 6. 实现状态

| 项 | 状态 |
|----|------|
| `extension-config.ts` 单一真源 | 已实现（与代码同步） |
| 工具栏挂载 + 回退锚定 | 已实现 |
| 浮层拖动 + storage 记忆 + 磨砂样式 | 已实现 |
| 整理两阶段（chip +「开始整理」+ 可选记住） | 已实现；**手测通过**（本地 Chrome + ChatGPT） |
| `manifest` `storage` 权限 | 已实现 |
| **选项页**、`activeProfile`（`local` / `byok` 互斥）、BYOK 仅 background 请求 | 已实现（见 [211800](./202605211800-browser-extension-remote-llm-byok-and-cloud.md) 阶段 1～2） |
| **`beforenter.customModes`、浮层 chip 合并、本机 mode 过滤** | 已实现（见 [211800](./202605211800-browser-extension-remote-llm-byok-and-cloud.md) 阶段 3；`custom-mode.ts`、`merge-optimize-catalog.ts`、`storage-read.getCustomModes`）；选项页 **可视化列表 + 对话框 CRUD** 见 [202605221200](./202605221200-browser-extension-custom-modes-options-ui.md) |
| **P4 通用长文本**：回退浮标逻辑复用 `fallback-anchor-marker` | 已实现；预置域名静态注入 + 可选 `<all_urls>`（`excludeMatches` 防双注）；**扩展热重载后须刷新页面**，否则控制台可出现 `Extension context invalidated`（无害，刷新即消） |

---

## Changelog

| 日期 | 变更 |
|------|------|
| 2026-05-20 | 初版：DDD 边界、配置聚合、工具栏/浮层行为、agent 协作顺序。 |
| 2026-05-21 | §4：整理方案 A（idle → run）；`optimizeModes`、`OPTIMIZE_MODE_OPTIONS`；手测登记。关联 [202605211800](./202605211800-browser-extension-remote-llm-byok-and-cloud.md)；修正 agent 实践第 3 条（BYOK 密钥仅 background）。 |
| 2026-05-21 | §6：P4 与预置站点、`excludeMatches`、热重载说明对齐实现。 |
| 2026-05-22 | customModes 选项页：列表 + 对话框 CRUD + 高级 JSON；设计稿 [202605221200](./202605221200-browser-extension-custom-modes-options-ui.md)。 |
| 2026-05-20 | §2.1 / §4：`STORAGE_KEYS.customModes`、chip 合并与本机/BYOK 行为与实现对齐；§6 登记阶段 3。 |
