# 浏览器扩展 MVP：Enter 前内容整理（与本地 Web MVP 平级）

> **日期**：2026-05-19  
> **性质**：与 [202605161000-mvp-technical-design.md](./202605161000-mvp-technical-design.md)（本地 Web MVP）**平行的第二条 MVP 线**——产品重心偏向「发送前整理与回复质量」，而非单一敏感检测闭环。  
> **读者**：实现、产品与合规；与 [202605161007-northstar-layering-and-local-policy.md](./202605161007-northstar-layering-and-local-policy.md) §1 隐私共识、[202605161001-core-optimization-directions.md](./202605161001-core-optimization-directions.md) 支柱 B 交叉阅读。

---

## 0. 与现有 MVP 的关系（仓库结构）

| 维度 | **MVP-A：本地 Web**（已有） | **MVP-B：浏览器扩展**（本稿） |
|------|------------------------------|--------------------------------|
| **入口形态** | `interfaces/web/`：用户主动贴入文本 | `interfaces/browser_extension/`：嵌入 ChatGPT / DeepSeek / Gemini 等**网页版**输入流 |
| **核心价值** | 出站前**识别 + 脱敏**闭环，可审计映射 | **Enter 前**内容整理：澄清意图、压缩冗余、对齐策略、**可选**敏感自检——提升模型**回复质量** |
| **与 `core/`** | **Python** 引擎深度嵌入：检测、脱敏、LLM、配置 | **不共享源码语言**：复用 **契约与资源**（如 `prompts/*.yaml`、OpenAPI/HTTP 若走 L1）、产品叙事与 L0 文档；**不强求**扩展内跑 Presidio；可选本机调用现有 Python API |
| **部署** | 本机 Python + 浏览器访问 localhost | Chrome（Manifest V3）；TypeScript 工程置于 `interfaces/browser_extension/`；与 Python 通过 §4.2 耦合级别连接 |

**目录约定（与 Web 平级）**：

```text
beforenter/
├── core/                              # Python：MVP-A 主干引擎（非「语言中立 core」）
├── interfaces/
│   ├── web/                           # MVP-A
│   └── browser_extension/             # MVP-B：TS + MV3（独立 package.json，见 docs/README.md §1）
├── prompts/                           # YAML：两形态可共用或分 profile
└── docs/
    ├── README.md                      # 文档/仓库分层索引（L0–L3）
    └── designs/
```

`interfaces/browser_extension/`：独立 `package.json` + MV3 构建（见该目录 `README.md`）；本设计文档为**规划真源**，随实现更新 §6 状态表。

---

## 1. 产品目标（MVP-B 要证明什么）

1. **习惯位**：用户在常用网页 Chat 里，**不打断心流**地完成「发送前一拍」整理。  
2. **质量位**：整理后的 prompt 更**清晰、可执行、少歧义**，减少模型追问与胡编。  
3. **信任位（可选）**：与 MVP-A 叙事兼容——可提示「仍建议在出站前做脱敏」或轻量本地规则扫描，但**不以脱敏为唯一主叙事**，避免与「质量助手」定位打架。

---

## 2. 用户旅程（草案）

1. 用户在目标站点输入框撰写内容。  
2. 扩展在输入区附近提供 **「整理 / 优化 / 自检」**（具体文案与按钮级交互待 UX 收敛）。  
3. 调用侧：优先 **页内轻逻辑**（模板、字数、结构检查）；需要模型时走 **用户已有会话的模型供应商**（见 §4 合规）或 **用户本机已配置的 LLM**（与 `core` 对齐的 OpenAI 兼容端点）。  
4. 将建议以 **diff / 副面板 / 一键替换** 等形式写回输入框，用户确认后发送。

---

## 3. 与 `core/` 的共享边界（务实拆分）

**语言边界**：`core/` 为 **Python**（随 MVP-A 演进）；扩展为 **TypeScript**。下表「共享」指 **文档原则、YAML、HTTP API、评测思路**，不是把插件逻辑并入 `core/`。

| 共享 | 说明 |
|------|------|
| **概念与契约** | 敏感维度、策略包版本化、[配置与 prompt 外置](./202605191200-configuration-and-prompt-assets.md) 的原则 |
| **可移植逻辑** | 表达优化类 prompt、JSON 输出 schema 思想；若 **L1 本机 HTTP**，由 Python 侧执行现有 `LLMClient`；扩展内可另写 TS 客户端调用同一 OpenAI 兼容端点 |
| **类型与评测** | 与黄金集类似的「整理前后」样本（**默认不落原文**，见北向星隐私节） |

| 首期不强求 | 说明 |
|------------|------|
| **浏览器内 Presidio** | 需 WASM / 远程服务 / 本机桥，复杂度高；MVP-B 可先以「LLM + 轻规则」或「仅调本机 `core` API」二选一 |

---

## 4. 技术规划（分阶段）

### 4.1 宿主与注入策略

- **Chrome Manifest V3**：`content_scripts` 匹配目标域名；`service_worker` 负责消息与存储。  
- **多站点适配**：按主机拆分 **Adapter**（选择器、输入事件、是否与 SPA 路由同步）；**版本化**各站 DOM 契约，避免一处改版全网挂。  
- **首期站点**：ChatGPT、Gemini、DeepSeek 网页版（**具体 URL 模式与维护策略**在实现 issue 中列出）。  
- **次目标（扩展兼容面）**：在 **非主叙事**（仍以 Chat 类站点为主产品）前提下，增加 **「长文本可编辑区」启发式宿主**——对未单独适配的页面，用 **面积 / 多行 / 可见性** 等条件识别 `textarea` 或 `contenteditable`（排除密码、搜索框等），挂载 **回退浮标**（见 [202605201200](./202605201200-browser-extension-ui-toolbar-config-ddd.md) 中 composer-fallback 思路）；典型附带场景如 **Google 翻译** 源文框。**不**追求与原生工具栏并列（未知 DOM），以降低误报与维护成本；用户 **显式点击** 后才请求整理。

### 4.2 能力与本地 `core` 的三种耦合强度（择一路做 MVP，再演进）

| 级别 | 做法 | 优点 | 代价 |
|------|------|------|------|
| **L0 纯前端** | 扩展内 TS + 可选调用用户配置的云端 API（用户自有 key） | 无本机依赖 | 与「纯本地」叙事弱一致；密钥在扩展内存储需硬化 |
| **L1 本机 HTTP** | 扩展调 `http://127.0.0.1:PORT`（复用或轻量 fork FastAPI 仅暴露整理/检测子集） | 与 `core` 最大化复用 | 用户需起服务；CORS/权限需设计 |
| **L2 Native Messaging** | 扩展 ↔ 本机 Python 宿主进程 | 最强能力复用 | 安装与更新链路重 |

**建议默认路径**：先 **L0 或 L1** 做通闭环，再视需求上 L2。

### 4.3 合规与产品边界（必读）

- **各站 ToS 与自动化**：注入、自动填写、爬取可能受限；实现前做 **逐站合规清单**，默认保守（仅用户显式触发、不模拟机器人批量发帖）。  
- **隐私**：延续北向星 **§1**——**不设产品方云端业务服务器**；扩展默认**不上传**用户全文至产品方；若走第三方模型，遵循**用户与该平台既有协议**。  
- **数据落盘**：与试用反馈文档一致，全文/片段落盘须**单独开关与风险提示**。

---

## 5. 里程碑（可裁剪）

| 阶段 | 交付 | 验收信号 |
|------|------|----------|
| **P0 探针** | 单站点（如 ChatGPT）只读挂载 + 输入框检测 | 稳定识别输入区，无干扰 |
| **P1 最小整理** | 一键「压缩冗余 / 列要点」侧栏或浮层 | 用户可对比原文与建议，手动采纳 |
| **P2 策略对齐** | 与 `prompts/` 或本机 API 对齐的 profile 切换 | 同一策略在 Web MVP 与扩展侧表现可对照 |
| **P3 敏感协作** | 可选：调用本机检测或轻量规则，**不抢「质量主叙事」** | 误报率与打断率可控 |
| **P4 通用长文本宿主（次目标）** | `content_scripts` 扩大匹配或 **可选全站 + 白/黑名单**；**启发式**锁定「长文本」输入区，**仅回退浮标** + 现有整理浮层；**非**主产品叙事（翻译框、长评论等属附带） | 在 2～3 个未适配站点上误报可接受；用户未点击不出现网络请求；选项页可关闭「通用探测」 |

---

## 6. 实现状态（随代码更新）

| 项 | 状态 |
|----|------|
| `interfaces/browser_extension/` 目录与 README | 已有 |
| 站点 Adapter 与 MV3 骨架 | **工具栏并列 B** + 回退浮标；**P1**：磨砂可拖浮层、`storage` 记忆、**两阶段整理**（chip +「开始整理」+ 可选记住）+ `/api/optimize`（L1）；**手测通过**（本地 Chrome + ChatGPT） |
| 与 `core` 的 L0/L1 桥接方案定稿 | L1：HTTP 调本机 FastAPI；引擎配置仍在 `config.yaml`（见 [202605201200](./202605201200-browser-extension-ui-toolbar-config-ddd.md)） |
| **P4 通用长文本宿主** | **已实现**：预置静态注入（翻译 / Gemini / DeepSeek）+ 可选 `<all_urls>` + 黑名单；启发式（含 open shadow、`name=search` 的 textarea 不误杀）；**仅回退浮标**；选项页、`activeProfile` 本机/BYOK、热重载后需刷新页面（见 README / 211800） |

---

## 7. 相关文档

| 文档 | 关系 |
|------|------|
| [202605161000-mvp-technical-design.md](./202605161000-mvp-technical-design.md) | MVP-A 本地 Web |
| [202605161007-northstar-layering-and-local-policy.md](./202605161007-northstar-layering-and-local-policy.md) | 隐私与 Layer 定义权 |
| [202605191200-configuration-and-prompt-assets.md](./202605191200-configuration-and-prompt-assets.md) | Prompt 与配置分层 |
| [202605201200-browser-extension-ui-toolbar-config-ddd.md](./202605201200-browser-extension-ui-toolbar-config-ddd.md) | 扩展 UI/配置 DDD、工具栏挂载、浮层交互与 storage |
| [202605211800-browser-extension-remote-llm-byok-and-cloud.md](./202605211800-browser-extension-remote-llm-byok-and-cloud.md) | BYOK、内置/自定义 optimize mode、官方云代理（无裸密钥）；与本机路径对照与分阶段验收 |

---

## Changelog

| 日期 | 变更 |
|------|------|
| 2026-05-19 | 初版：MVP-B 定位、与 MVP-A 关系、技术路线、合规与里程碑。 |
| 2026-05-19 | §0、§3、目录树：明确 `core/` 为 Python/MVP-A 主干；扩展为 TS；共享以契约/资源/本机 API 为主；指向 `docs/README.md` 仓库分层。 |
| 2026-05-22 | §4.1 / §5 / §6：增加 **P4 通用长文本宿主**（启发式、次目标）；与逐站 Adapter 并存。 |
| 2026-05-21 | §6：**P4** 与预置站点、BYOK/选项、`Extension context invalidated` 说明与手测收敛。 |
