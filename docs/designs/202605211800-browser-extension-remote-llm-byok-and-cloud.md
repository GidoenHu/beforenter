# 浏览器扩展：远端 LLM（BYOK / 官方云代理）与提示模式 — 设计指南

> **日期**：2026-05-21  
> **状态**：开发指南（实现前真源；随代码迭代更新「实现状态」与 Changelog）  
> **读者**：实现、产品、合规；与下列文档交叉阅读：  
> [202605191400-browser-extension-enter-before-mvp.md](./202605191400-browser-extension-enter-before-mvp.md)（MVP-B 总览）、  
> [202605201200-browser-extension-ui-toolbar-config-ddd.md](./202605201200-browser-extension-ui-toolbar-config-ddd.md)（扩展侧 DDD）、  
> [202605191200-configuration-and-prompt-assets.md](./202605191200-configuration-and-prompt-assets.md)（Python 侧 prompt/配置）、  
> [202605161007-northstar-layering-and-local-policy.md](./202605161007-northstar-layering-and-local-policy.md)（隐私与 Layer 共识）。

---

## 目录

1. [背景与目标](#1-背景与目标)  
2. [范围与非目标](#2-范围与非目标)  
3. [三条连接路径与产品定位](#3-三条连接路径与产品定位)  
4. [信任模型与安全](#4-信任模型与安全)  
5. [官方云：计费与形态（无裸密钥下发）](#5-官方云计费与形态无裸密钥下发)  
6. [配置与数据模型](#6-配置与数据模型)  
7. [运行时架构](#7-运行时架构)  
8. [Provider 抽象与 OpenAI 兼容](#8-provider-抽象与-openai-兼容)  
9. [提示模式（内置 N 套 + 用户自定义）](#9-提示模式内置-n-套--用户自定义)  
10. [UX 与状态机](#10-ux-与状态机)  
11. [manifest 权限与网络](#11-manifest-权限与网络)  
12. [实现阶段与验收](#12-实现阶段与验收)  
13. [测试与可观测性](#13-测试与可观测性)  
14. [合规与 ToS](#14-合规与-tos)  
15. [仓库映射](#15-仓库映射)  
16. [附录 A：用户自定义 Mode JSON Schema（草案）](#附录-a用户自定义-mode-json-schema草案)  
17. [附录 B：与本地 `/api/optimize` 的差异对照](#附录-b与本地-apioptimize-的差异对照)  
18. [Changelog](#changelog)

---

## 1. 背景与目标

### 1.1 背景

当前 MVP-B 已实现 **路径 L1**：扩展经 `background` 调用本机 **`http://127.0.0.1:8000/api/optimize`**，密钥与 LLM 细节在 **`config.yaml`**（Python 进程），扩展不持有密钥。

用户希望增加 **与本地后端不同的另一条路**：

- 用户 **自配置** LLM `api_key`、端点等（BYOK，Bring Your Own Key）；  
- 默认提供 **N 套** 优化相关提示模式（与产品叙事一致的「整理」能力）；  
- 允许用户 **自定义 mode** 与 **自定义 prompt**（在扩展侧生效）；  
- 远期 **官方云**：提供默认能力与配置，**不**向用户下发平台主密钥；**非免费**；以 **账号 + 代理** 等形式计费与控量。

### 1.2 目标（可验收）

| ID | 目标 |
|----|------|
| G1 | 扩展支持 **连接模式** 选择：`本机` / `BYOK 直连` / `官方账号（云代理）`（后两者分阶段交付）。 |
| G2 | BYOK 下，**所有**携带 `api_key` 的请求仅在 **service worker** 发起；**不**注入页面上下文。 |
| G3 | 内置 **N 套** 可版本化的优化 preset；用户可 **增删改** 自定义 mode（含 prompt 模板与元数据）。 |
| G4 | 用户明确知晓：**扩展内密钥为「便利存储」非保险柜**；官方云 **不**提供裸 `api_key` 给用户。 |
| G5 | 与 [202605201200](./202605201200-browser-extension-ui-toolbar-config-ddd.md) 中的 **整理两阶段（方案 A）** 兼容：先选模式再请求，避免误触。 |

---

## 2. 范围与非目标

### 2.1 范围（本设计覆盖）

- 扩展侧 **选项页（Options）**、**storage 结构**、**background 内 LLM 客户端**、**preset 资源打包与升级**、**用户自定义 mode 的校验与导入导出**。  
- 与 **本机路径** 的 **互斥或主次策略**（见上文第 3 章）。  
- 官方云 **代理模式** 的接口形态与安全边界（不含具体云厂商选型）。

### 2.2 非目标（本设计暂不承诺）

- 在扩展内运行 **Presidio / 完整 Layer1 检测**（仍可由本机路径或另立 WASM/服务）。  
- **端到端加密**用户密钥到云端（若未来做，另文）。  
- **多租户企业控制台**（组织策略、SSO）——可作为远期目录项。

---

## 3. 三条连接路径与产品定位

与 [191400 文档 4.2 节](./202605191400-browser-extension-enter-before-mvp.md) 的 L0/L1/L2 叙事对齐，本设计将扩展侧 **整理用 LLM** 明确为三条路径：

| 路径 | 名称 | 密钥与 prompt 真源 | 典型用户 |
|------|------|-------------------|----------|
| **P-A** | 本机 BeforEnter | `config.yaml` + Python `LLMClient`；扩展只调 `/api/optimize` | 强本地、已有 Web MVP |
| **P-B** | BYOK 直连 | 用户填入的 key 存 `chrome.storage`（或会话策略）；prompt 为扩展内置 preset + 用户自定义 | 无本机服务、自有云账号 |
| **P-C** | 官方账号（云代理） | **无**平台裸 key 下发；扩展带 **用户会话 token** 调你们 **BFF**；preset 可由云端下发版本清单 | 愿意付费、要省心 |

**产品约束（共识）**：

- **官方云不免费**、**不把平台 api_key 明文发给用户**；仅 **P-C** 下由服务端持有调用下游 LLM 的凭证。  
- **P-B** 与 **P-A** 在隐私叙事上不同：P-B 下用户文本直达第三方 LLM，需 **显式文案** 与北向星文档第 1 节一致的不设「产品方业务服务器」的例外说明（第三方即用户与厂商协议）。

**路径切换 UX**：

- 选项页 **单选主路径**（推荐 **互斥**：避免同一浮层同时发往本机与 OpenAI 造成用户困惑）。  
- 若未来支持「本机失败则回退 BYOK」，必须 **二次确认** 并记录审计意图（非 MVP 必选）。

---

## 4. 信任模型与安全

### 4.1 威胁简述

- 扩展包、用户 profile、恶意软件均可尝试读取 **storage** 中的 BYOK 密钥。  
- 恶意扩展或 XSS **不应**在宿主页面拿到 key：故 key **仅**在 background 读写与使用。

### 4.2 必须落实的工程措施

1. **存储**：`chrome.storage.local` 存敏感字段；**禁止**写入 `localStorage` / `sessionStorage`（与页面同源可读）。  
2. **可选加固**（分阶段）：  
   - **会话内密钥**：仅在内存保存，关闭浏览器后需重填（适合高敏用户）；  
   - **OS 钥匙串**（若走 Native Messaging 宿主，属另一条 heavier 路线，本设计不展开）。  
3. **日志**：生产构建 **禁止** `console.log` 打印完整 key 与全文；错误信息脱敏。  
4. **传输**：HTTPS-only（BYOK 的 `base_url` 校验 `https://` 默认可配例外仅用于本机 `http://127.0.0.1` 的 **P-A**）。  
5. **用户自定义 prompt**：对模板长度、占位符白名单做校验，降低模板注入与意外超大请求。

### 4.3 对用户可见的声明（选项页文案要点）

- BYOK：**「密钥保存在本机浏览器扩展存储中，可能被本机其他程序或备份读取；高敏场景请使用本机 BeforEnter 路径。」**  
- 官方云：**「请求经 Beforenter 账号鉴权的服务转发；不向您的扩展下发平台主密钥。」**

---

## 5. 官方云：计费与形态（无裸密钥下发）

### 5.1 推荐形态：BFF / 代理

- 扩展 → **HTTPS** → 你们 **`/v1/...`**（会话 cookie 或 OAuth access token / refresh）。  
- BFF → 下游 OpenAI 兼容或多家供应商；**平台密钥仅在服务端**。  
- 计费：**订阅 / 按量 / 配额包** 与 **滥用检测**（IP、设备指纹、速率限制）在服务端实现。

### 5.2 扩展侧最小契约（草案）

- `POST /v1/optimize`：body 与现有 `OptimizeRequest` **语义对齐**（`text`, `modes`, `context`, 可选 `preset_version`）。  
- 响应：`{ optimized_text, usage?, request_id? }`。  
- **不**在响应中返回任何 `api_key` 字段。

### 5.3 与「默认 N 套 prompt」的关系

- **内置 preset** 仍可打包在扩展内，减少首屏依赖；**云端**可下发 **增量/覆盖清单**（版本号 + URL + 签名或 hash），扩展校验后合并。  
- 用户自定义 mode：**默认仅存客户端**；若未来「云同步」，需单独 **加密与授权** 设计（非本稿范围）。

---

## 6. 配置与数据模型

### 6.1 顶层：`ConnectionProfile`（概念）

```text
activeProfile: "local" | "byok" | "cloud"
```

- **`local`**：沿用现有 `apiBaseUrl` + `/api/optimize`（见 `extension-config.ts` / `STORAGE_KEYS`）。  
- **`byok`**：`provider` + `baseUrl` + `apiKey` + `model` 等（见上文第 8 章）。  
- **`cloud`**：`auth`（refresh token 等）+ `endpoint`（固定为官方 BFF 域名）。

### 6.2 `chrome.storage.local` 键命名约定（建议）

| 键 | 用途 |
|----|------|
| `beforenter.activeProfile` | `"local"` \| `"byok"` \| `"cloud"` |
| `beforenter.localApiBaseUrl` | 本机 API 根（可与现有 `beforenter.apiBaseUrl` 合并迁移，见实现阶段） |
| `beforenter.byok.provider` | 如 `openai_compatible` |
| `beforenter.byok.baseUrl` | 如 `https://api.openai.com/v1` |
| `beforenter.byok.apiKey` | **敏感** |
| `beforenter.byok.model` | 默认模型 id |
| `beforenter.cloud.*` | 会话与端点（不含平台密钥） |
| `beforenter.optimizeModes` | 已存在：上次勾选的内置 mode id 列表 |
| `beforenter.customModes` | **新增**：用户自定义 mode 定义数组（JSON，见附录 A） |
| `beforenter.builtinPresetVersion` | 可选：记录已同步的内置包版本 |

### 6.3 内置 N 套 preset 的载体

**推荐**：扩展仓库内 `interfaces/browser_extension/src/presets/`（或 `assets/presets.json`），构建时 **打入 bundle**；字段结构与 Python `prompts/default.yaml` 中 `optimize_expression` 及 `mode_labels` **对齐子集**（同一 `mode` id 语义一致），避免两套叙事。

**版本**：`presetVersion: string`（semver 或日期 `2026.05.21`）；选项页显示「内置提示包版本」。

---

## 7. 运行时架构

```
[ChatGPT 页面]
    content script（无密钥）
        ↓ chrome.runtime.sendMessage({ kind: "OPTIMIZE", payload })
[service worker / background]
    路由 activeProfile
        P-A → fetch(localhost /api/optimize)   # 已有
        P-B → 读 storage.apiKey → fetch(用户 baseUrl /chat/completions)
        P-C → fetch(官方 BFF /v1/optimize)     # 带用户 token
    ← 返回 { ok, optimized_text | error }
    content / 浮层展示
```

**原则**：content **永不**接触 `apiKey`；所有带 Authorization 头的请求在 **background** 完成。

---

## 8. Provider 抽象与 OpenAI 兼容

### 8.1 接口（TypeScript 概念）

```typescript
type OptimizePayload = {
  text: string;
  modes: string[];       // 内置 id 或自定义 id
  context?: string;
  presetBundle: BuiltinPresetBundle;  // 内存中合并内置 + 用户自定义后的只读视图
};

interface LlmProvider {
  optimize(p: OptimizePayload): Promise<{ optimized_text: string }>;
}
```

### 8.2 实现类

- `LocalApiProvider`：现有逻辑。  
- `OpenAiCompatibleProvider`：组装 messages（system + user），与 Python `LLMClient.optimize_expression` **尽量同构**（温度、mode 标签拼接规则一致）。  
- `CloudBffProvider`：请求体与 Local 对齐，附加 `Authorization: Bearer <user_access_token>`。

### 8.3 错误映射

- HTTP 401/403 → 「密钥或权限无效」  
- 429 → 「请求过频，请稍后」  
- 5xx → 「服务暂不可用」  
- 网络错误 → 「无法连接；检查网络或端点」

---

## 9. 提示模式（内置 N 套 + 用户自定义）

### 9.1 内置 preset（N 套）

- **来源**：与 `prompts/default.yaml` 的 `optimize_expression`、`mode_labels` **对齐**（可复制 YAML 子树到 JSON，或构建脚本从 YAML 生成 `presets.json`）。  
- **N 的定义**：至少包含当前已有 `clarity`、`concise`；扩展可增加 `tone_formal`、`bulletize` 等，**每增一个**需：后端（若仍提供本机 optimize）与扩展 **同步文档** 或接受「仅远端路径可用」的分叉（需在选项页说明）。

### 9.2 用户自定义 mode

- **字段**：`id`（slug）、`label`、`systemTemplate`、`userTemplate`、可选 `temperature`、可选 `description`。  
- **占位符**：与现有设计一致建议 `${text}`、`${mode_instructions}`、`${context}`（与 `string.Template` 风格统一，避免与 JSON 花括号冲突）。  
- **优先级**：`customModes` 中 `id` 与内置冲突时，**明确策略二选一**（推荐：**用户覆盖内置**，并在 UI 标「已覆盖」；导出备份时含警告）。

### 9.3 合并规则（浮层内展示用）

1. 读内置 `BuiltinPresetBundle`。  
2. 读 `customModes`，按 `id` merge。  
3. `getSelectedModes()` 返回的 id 在合并表中解析；若缺失则回退默认 `clarity`+`concise` 并 toast 警告。

---

## 10. UX 与状态机

### 10.1 选项页（必须）

- **连接**：单选 `本机 / BYOK / 官方账号`。  
- **BYOK 表单**：Base URL、API Key（password 输入）、Model、Test connection 按钮。  
- **内置包版本**、**导入/导出自定义 modes**（JSON 文件）。  
- **隐私短链**：跳转北向星 / 本设计第 4 章摘要。

### 10.2 浮层（与现有方案 A 兼容）

1. **idle**：选内置 chip + 可选自定义 mode chip（分组展示）+「记住」+「开始整理」。  
2. **run**：根据 `activeProfile` 调用对应 `LlmProvider`。  
3. **done / error**：与现有一致；错误文案用第 8.3 节映射表。

### 10.3 未配置 BYOK 时的行为

- 若用户选中 **BYOK** 但未填 key：**禁止**请求；按钮禁用 + 引导打开选项页。

---

## 11. manifest 权限与网络

### 11.1 `host_permissions`

- **P-A**：维持 `http://127.0.0.1/*`、`http://localhost/*`。  
- **P-B**：无法静态列举所有用户自定义域名；采用 **`optional_host_permissions`** 或在选项页保存后 **动态申请**（Chrome `chrome.permissions.request`）对用户输入的 `baseUrl` 主机；**或** 限定首批「白名单 provider」子域（产品取舍）。  
- **P-C**：固定官方域名写入 manifest / optional。

### 11.2 其它权限

- 已有 `storage`；若 P-C 用 cookie 会话可能需 `cookies`（仅在与 BFF 同站策略需要时再加）。  

**原则**：权限 **最小化**；新增权限在 Changelog 与 README 明示。

---

## 12. 实现阶段与验收

### 阶段 0：文档与契约冻结（本文件）

- 评审附录 A Schema；与产品确认 **路径互斥** 与 **id 覆盖策略**。

### 阶段 1：选项页 + Profile 切换 + 存储迁移

- 实现 `activeProfile` 与表单；迁移现有 `apiBaseUrl` 键到 `beforenter.localApiBaseUrl`（保持向后兼容读取旧键一次）。  
- **验收**：三路径切换后浮层请求目标与 DevTools Network 一致；未配置 BYOK 不发外网。
- **实现状态（2026-05-20）**：`options.html` / `options.ts`；`beforenter.activeProfile`、`beforenter.localApiBaseUrl`；background 启动时 `migrateLegacyApiBaseUrlOnce`；浮层打开前 `BEFORENTER_GET_CONNECTION_INFO`（content **不**读 `apiKey`）。

### 阶段 2：BYOK + `OpenAiCompatibleProvider`

- 内置 `presets.json`（或 TS 常量）与现有 `clarity`/`concise` 行为 **抽样对照** Python 输出（非字节一致，语义接近）。  
- **验收**：仅 background 带 `Authorization`；content 无 key；错误映射可用。
- **实现状态（2026-05-20）**：内置模板在 `src/presets/builtin-optimize-presets.ts`（与 `prompts/default.yaml` optimize 子集对齐）；`src/llm/openai-compatible-optimize.ts` 调 `POST …/chat/completions`；选项页保存时 `permissions.request` 申请 BYOK `origin/*`；错误映射见 `map-optimize-http-error.ts`。

### 阶段 3：用户自定义 `customModes`

- CRUD UI 或 JSON 编辑 + 校验 + 导入导出。  
- **验收**：自定义 id 出现在浮层；与内置合并规则符合第 9.3 节。
- **实现状态（2026-05-20）**：`beforenter.customModes` 存 JSON 数组；选项页 **列表 + `<dialog>` 表单 CRUD** + 高级 JSON「应用到列表」+ 导入/导出（见 [202605221200](./202605221200-browser-extension-custom-modes-options-ui.md)）；保存前 `validateCustomModesArray`；`buildOptimizeModeChips` 合并展示（同 id 标「覆盖内置」）；BYOK 走 `buildOpenAiOptimizeMessagesForRequest` + `getCustomModes()`；本机路径对 `modes` 过滤为 `LOCAL_OPTIMIZE_MODE_IDS`，否则回退 `clarity`+`concise`。

### 阶段 4：官方云 `CloudBffProvider`（依赖后端）

- 合同固定 `/v1/optimize` 与鉴权；扩展无平台 key。  
- **验收**：无 key 响应体；鉴权失败可登出重登。

### 阶段 5（可选）：内置包远程增量

- 签名 URL + hash 校验；失败回退本地打包版本。

### 阶段 6（与 P4 对齐）：通用「长文本」宿主（次目标）

- **动机**：逐站 Adapter 覆盖所有 Chat 类产品成本高；**长文本输入框**（`textarea` / 多行 `contenteditable`）在 **翻译、表单、部分论坛** 等场景同样存在「想先整理再发送」的需求，但 **不作为主产品叙事**（主叙事仍为 Chat 类 Enter 前整理）。  
- **策略**：  
  - **Tier A（已有）**：白名单站点 + Adapter + 工具栏并列（最佳 UX）。  
  - **Tier B（本阶段）**：对 **未命中 Adapter** 的页面，用 **启发式** 扫描 DOM，锁定满足阈值的「长文本」可编辑元素（示例条件：`textarea` 且 `rows≥3` 或 CSS 高度/面积阈值；`contenteditable` 且可见区域大于阈值；排除 `type=password/search`、带 `readonly/disabled`、`role=searchbox` 等）。  
  - **挂载**：仅使用 **composer 回退浮标**（`fixed` 贴输入区一角），**不**强求与站点原生工具栏并列。  
  - **权限**：`content_scripts` 的 `matches` 从「少数域名」演进到 **可选「所有 URL」+ 默认关闭** 或 **用户勾选域名列表**；须在选项页 **强提示** 权限范围与性能影响。  
- **验收**：在 Google 翻译等 1～2 个未适配站点可稳定出现浮标；误报站点可通过黑名单关闭；无点击不产生网络请求。
- **实现状态（2026-05-20）**：`generic-longtext` + `long-text-detector`；**预置**翻译 / Gemini / DeepSeek 在 `manifest` 静态注入，可选 **`<all_urls>`** 时 `registerContentScripts` + **`excludeMatches`** 与静态互斥；`sync` 串行防 Duplicate script id；ChatGPT 域名早退；黑名单 `beforenter.genericHostBlacklist`。**已知**：扩展「重新加载」后未刷新的标签页可能报 `Extension context invalidated`，刷新即可；`tick` 已 `.catch` 减少未处理 Promise 噪音。
- **演进讨论（2026-05-24）**：试用反馈（论坛/Issue/翻译）见 [202605241000](./202605241000-browser-extension-generic-host-focus-and-broad-input.md) 与交付表 **GEN-***（焦点跟随、放宽检测、锚定当前框）。

---

## 13. 测试与可观测性

- **单元测试**：preset 合并、Template 渲染、Provider 请求体拼装（mock `fetch`）。  
- **E2E**：Playwright 或人工清单：切换 profile、错误码、记住模式、自定义 mode。  
- **遥测**（若允许）：仅 **匿名**事件 `optimize_success` / `optimize_fail`（不含正文）；默认关闭，与试用反馈文档一致。

---

## 14. 合规与 ToS

- **各 LLM 厂商 ToS**：浏览器扩展、自动化、存储用户 key 的条款需 **逐家核对**。  
- **ChatGPT 页面**：宿主 ToS 与注入 UI 的合规见 [191400 文档 4.3 节](./202605191400-browser-extension-enter-before-mvp.md)；默认 **仅用户显式触发** 请求。  
- **官方云**：隐私政策、数据留存、跨境、GDPR/个人信息主体权利单独成文。

---

## 15. 仓库映射

| 交付物 | 路径（仓库现状） |
|--------|----------------|
| 本设计稿 | `docs/designs/202605211800-browser-extension-remote-llm-byok-and-cloud.md` |
| 选项页 | `interfaces/browser_extension/src/options/`（`options.html` + `options.ts` + `custom-modes-ui.ts`） |
| manifest `options_ui` | `interfaces/browser_extension/src/manifest.json` |
| 内置 preset | `interfaces/browser_extension/src/presets/builtin-optimize-presets.ts`（含 `LOCAL_OPTIMIZE_MODE_IDS`） |
| 自定义 mode 校验 / map | `interfaces/browser_extension/src/presets/custom-mode.ts` |
| 浮层 chip 合并 | `interfaces/browser_extension/src/presets/merge-optimize-catalog.ts`（`buildOptimizeModeChips`） |
| Messages 拼装 | `interfaces/browser_extension/src/llm/build-optimize-messages.ts`（含 `buildOpenAiOptimizeMessagesForRequest`） |
| BYOK 请求 | `interfaces/browser_extension/src/llm/openai-compatible-optimize.ts` |
| 本机 optimize | `interfaces/browser_extension/src/background/local-optimize.ts` + `background.ts`（profile 分支） |
| storage 读取（含 customModes） | `interfaces/browser_extension/src/background/storage-read.ts` |
| 浮层 UI | `interfaces/browser_extension/src/ui/optimize-panel.ts` |
| 扩展配置键与归一化 | `interfaces/browser_extension/src/config/extension-config.ts` |
| 文档索引 | `docs/README.md` L2 表 |

---

## 附录 A：用户自定义 Mode JSON Schema（草案）

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "array",
  "items": {
    "type": "object",
    "required": ["id", "label", "systemTemplate", "userTemplate"],
    "properties": {
      "id": { "type": "string", "pattern": "^[a-z][a-z0-9_]{1,31}$" },
      "label": { "type": "string", "maxLength": 64 },
      "description": { "type": "string", "maxLength": 256 },
      "temperature": { "type": "number", "minimum": 0, "maximum": 2 },
      "systemTemplate": { "type": "string", "maxLength": 12000 },
      "userTemplate": { "type": "string", "maxLength": 12000 }
    },
    "additionalProperties": false
  },
  "maxItems": 32
}
```

**占位符白名单**（实现时强制）：`text`, `context`, `mode_instructions`（与现有 optimize 拼装一致时可扩展）。

---

## 附录 B：与本地 `/api/optimize` 的差异对照

| 维度 | 本机 P-A | BYOK P-B |
|------|----------|----------|
| 密钥 | `config.yaml` | `chrome.storage` 用户输入 |
| prompt 真源 | `prompts/*.yaml` + Python | 扩展 preset + 用户自定义（可与 YAML 对齐子集） |
| 计费 | 用户自有 Ollama 等 | 用户与云厂商账单 |
| CORS | 本机 CORS 已放开 | 依赖厂商是否允许扩展发起 |

---

## Changelog

| 日期 | 变更 |
|------|------|
| 2026-05-22 | 第 12 章：新增 **阶段 6**（P4 通用长文本宿主，与 191400 里程碑对齐）。 |
| 2026-05-20 | 阶段 6 实现状态段：预置 manifest、`excludeMatches`、串行 sync、热重载说明。 |
