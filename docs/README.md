# 文档与仓库分层说明

> **日期**：2026-05-19  
> **目的**：区分**全形态适用**的共识/原则文档 vs **某一交付形态**的专用文档；并说明 **Python `core/`** 与 **浏览器扩展（TS）** 的边界，避免把「共享」误解为「同一语言树内复用」。

---

## 1. 仓库形态层（代码放哪）

| 路径 | 语言 / 运行时 | 主要服务形态 | 说明 |
|------|----------------|--------------|------|
| **`core/`** | **Python** | **MVP-A（本地 Web）** 的主干引擎 | 检测、脱敏、LLM 调用、配置加载等；**不是**「与语言无关的 neutral core」——当前实现为 **Python 库**，随 Web 共演进。 |
| **`interfaces/web/`** | Python（FastAPI）+ 静态前端 | MVP-A | 本地 HTTP 入口与 UI。 |
| **`interfaces/browser_extension/`** | **TypeScript**（建议）+ MV3 | **MVP-B** | 与 `core/` **无源码级混编**；通过 **HTTP（本机 API）**、**Native Messaging** 或 **仅共享资源文件**（如 `prompts/*.yaml`）与 Python 侧协作。 |
| **`prompts/`** | YAML（语言无关） | 可两形态共用 | 提示与任务参数外置；扩展可读同一文件或拷贝 profile。 |

**结论（结构要不要改）**：  
- **不必**把 Chrome 插件写进 `core/`。  
- **建议**保持现状：`core/` = Python 引擎；扩展在 `interfaces/browser_extension/` 自建 `package.json` 与构建链。  
- **若**日后出现「多语言都要 import 的契约」（JSON Schema、OpenAPI 生成物），可再增加薄目录如 `contracts/` 或 `schemas/`（**可选**，等有第二份消费者再建，避免空壳过度设计）。

---

## 2. 文档层级（读文档的顺序）

### L0 — 产品共识与北向星（**各形态都应对齐**）

| 文档 | 内容侧重 |
|------|----------|
| [designs/202605161007-northstar-layering-and-local-policy.md](designs/202605161007-northstar-layering-and-local-policy.md) | 无云端业务服务器、Layer1/2 定义权、策略包定界、§7 类型校正方向等 |
| [designs/202605161002-trial-feedback-and-learning-loop.md](designs/202605161002-trial-feedback-and-learning-loop.md) | 试用痛点、误标反馈立场、审计/导出**愿景**与隐私边界（§4 多为「演进用」） |

### L1 — 能力与工程原则（**各形态参考，实现可分叉**）

| 文档 | 内容侧重 |
|------|----------|
| [designs/202605161001-core-optimization-directions.md](designs/202605161001-core-optimization-directions.md) | 能力 vs 易用双支柱、Skills/策略关系 |
| [designs/202605191200-configuration-and-prompt-assets.md](designs/202605191200-configuration-and-prompt-assets.md) | 配置分层、prompt 外置、`core/` 包布局与导入约定（**偏 Python 侧**） |

### L2 — 形态专用 MVP（**只约束该形态交付**）

| 文档 | 形态 |
|------|------|
| [designs/202605161000-mvp-technical-design.md](designs/202605161000-mvp-technical-design.md) | **MVP-A**：本地 Web、API、依赖与开发计划 |
| [designs/202605191400-browser-extension-enter-before-mvp.md](designs/202605191400-browser-extension-enter-before-mvp.md) | **MVP-B**：Chrome、Enter 前整理、与 A 平级 |
| [designs/202605201200-browser-extension-ui-toolbar-config-ddd.md](designs/202605201200-browser-extension-ui-toolbar-config-ddd.md) | **MVP-B 补充**：扩展 UI/配置 DDD、工具栏与浮层交互 |
| [designs/202605211800-browser-extension-remote-llm-byok-and-cloud.md](designs/202605211800-browser-extension-remote-llm-byok-and-cloud.md) | **MVP-B 远端路径**：BYOK、内置/自定义 mode、官方云代理；开发阶段与验收 |
| [designs/202605221200-browser-extension-custom-modes-options-ui.md](designs/202605221200-browser-extension-custom-modes-options-ui.md) | **MVP-B 补充**：选项页 `customModes` 可视化 CRUD、draft 与高级 JSON 边界 |
| [designs/202605231100-browser-extension-premium-ux-adapters-and-core-journey.md](designs/202605231100-browser-extension-premium-ux-adapters-and-core-journey.md) | **MVP-B 体验深化**：调性/适配/核心动线方向；与 `docs/project` 交付表同步 |
| [designs/202605241000-browser-extension-generic-host-focus-and-broad-input.md](designs/202605241000-browser-extension-generic-host-focus-and-broad-input.md) | **MVP-B 通用宿主 v2**：广覆盖输入、焦点跟随浮标、统一锚点（论坛/Issue 等） |

### L3 — 构思与探索（**非承诺路线图**）

| 入口 | 说明 |
|------|------|
| [ideas/202605161003-ideas-INDEX.md](ideas/202605161003-ideas-INDEX.md) | 想法时间线、source/analysis 文档索引 |
| [ideas/INDEX.md](ideas/INDEX.md) | 短索引 |

### 其它

| 路径 | 说明 |
|------|------|
| `docs/meta/` | 协作、过程元笔记（可选读）；含 [多 Agent 与 git worktree 实践](./meta/202605231200-parallel-agents-git-worktrees-and-handoff.md) |
| [project/README.md](project/README.md) | **交付与任务跟踪**：`delivery-tracker.csv` 使用说明；与 L2 设计稿交叉引用 |

---

## 3. 维护约定（简短）

- **改产品叙事 / 隐私 / Layer 优先级** → 先对 L0 文档打补丁，再改各形态实现。  
- **改某一形态的交互或技术栈** → 只改对应 L2 + 根 `README` 结构小节（必要时在 L0 加一句交叉引用）。  
- **新增第三种形态**（如 CLI）→ 新增 L2 设计稿 + 在本文 §1 表增一行。

---

## Changelog

| 日期 | 变更 |
|------|------|
| 2026-05-21 | L2 增补：`202605211800` 远端 LLM（BYOK/云）设计指南。 |
| 2026-05-23 | Meta：多 Agent 并行、`git worktree` 与 Cursor 实践笔记（`docs/meta/202605231200-…`）。 |
| 2026-05-24 | L2：`202605241000` 通用宿主 v2（焦点跟随、放宽检测）；交付表 GEN-* / PD-004。 |
| 2026-05-23 | L2：`202605231100` 调性/适配/核心动线方向稿；新增 `docs/project/delivery-tracker.csv` 交付跟踪表。 |
| 2026-05-22 | L2：`202605221200` customModes 选项页 UI（列表 + 对话框 + 高级 JSON）；扩展 manifest `0.0.9`。 |
| 2026-05-20 | 浏览器扩展：`202605211800` 阶段 3 自定义 `customModes`（选项页 JSON、浮层 chip、BYOK 模板拼装与本机 mode 过滤）。 |
