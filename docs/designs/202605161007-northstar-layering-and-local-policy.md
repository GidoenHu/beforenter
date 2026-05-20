# 双层检测优先级、治理配置与开发北向星

> **日期**：2026-05-16  
> **性质**：对近期讨论的有效结论作**可执行摘要**，作为后续开发的约定与回溯锚点（非法律承诺）。  
> **读者**：实现与产品决策；与 [202605161002-trial-feedback-and-learning-loop.md](./202605161002-trial-feedback-and-learning-loop.md)、[202605161001-core-optimization-directions.md](./202605161001-core-optimization-directions.md) 交叉阅读。

---

## 1. 隐私与产品形态（共识）

- **不设云端业务服务器**：用户内容**不上传**至产品方服务器；无从谈起由产品方「收集用户数据」做集中化利用。
- **「数据链条」含义**：在**用户本机**提供可选的导出、编排与**指南**，便于用户**自评、自调、自接**本地训练或评测管线；合规叙事为**工具与文档**，非托管训练服务。

---

## 2. Layer1 与 Layer2：职责、优先级与「定义权」

### 2.1 共识

| 层级 | 角色 | 优先级（产品语义上） |
|------|------|----------------------|
| **Layer2（LLM 语义）** | 处理语境类敏感：未公开策略、业务语义、能推人的表述等；对「表面像敏感、语义非敏感」有**更高定义权** | **主干**：产品核心价值所系 |
| **Layer1（规则 + NER）** | 稳定、低延迟、可解释：格式类 PII、模式类密钥等 | **必须保留**：作为高确定性护栏与补充，**不替代**语义主干 |

### 2.2 典型边界例（讨论中采纳）

- **虚构内容中的「个人信息」**（如小说桥段里虚拟角色的姓名、电话描写）：表征上可能触发 Layer1 或浅层模式；**是否构成「出站需治理的敏感」应由 Layer2 语义判定**（虚构 vs 真实语境、用户意图等）。  
- 即：**表征敏感 ≠ 产品定义下的敏感** 时，以 **Layer2** 的语义结论为纠偏与最终解释依据（实现上需约定与 Layer1 冲突时的合并规则，见 §3）。

### 2.3 与先前「体感方案」的校正

- **LLM 语义检测是核心能力**，不应被理解为「可选插件」。  
- **分段返回 / 进度反馈**仅为 **UX 与可观测性**，不等于把产品降级为「先 Layer1 即可交付」；除非产品定义主动收窄为「仅格式类敏感」。  
- **长期判断**：部分检测会**编译为逻辑与规则**（已知误报模式、稳定形态），但**开放域语义长尾**仍依赖灵活推理；预期是 **金字塔式分工**，而非 Layer1 独揽 80–90% 的全意图敏感。

---

## 3. 编排与语义纠偏（实现时单独设计）

- **分层必须做**（Layer1 + Layer2）与 **二者如何合并、冲突如何解决、如何向用户解释** 是**另一层编排问题**。  
- **Layer1 类型标签**与语义不一致时的处理，见 **§7**（语义校正），与「仅合并 span 几何」区分开。  
- 开发任务中应单列：**合并策略**（时间序、置信度、Layer2 覆盖 Layer1 等）、**用户可见的归因**（标签展示来自哪一层）。

---

## 4. 「策略包」的定界与落地方式（共识）

### 4.1 排除的狭义理解

- **不做**为主路径的「巨型穷举词表 / 宇宙 deny-list」：现实输入千奇百怪，长期后验打补丁，性价比差且难维护。

### 4.2 采用的广义理解（可称治理配置 / operator profile）

- **厚**：维度文案、反例、输出 JSON schema、保守档位、**可版本化与回滚**的提示与流程（与「把大模型设可靠」一体两面）。  
- **薄**：对试用中**已反复出现**的误报类，做**极小、高置信、可解释** 的规则或后处理（可先「标记」再「默认排除」），并与配置版本号绑定。  
- **反馈闭环**：用户「不脱敏」操作产生的本地记录，用于迭代提示词与薄规则（默认**元数据与最小必要片段**，全文落盘须单独开关与风险提示——见试用反馈文档 §4.3）。
- **Prompt 外置与配置分层**：长提示默认放在 **`prompts/default.yaml`**，主配置仅 `llm.prompts_file` 引用；与 `api_key` 等保密项分离；**不把控制流逻辑搬进 YAML**——详见 [202605191200-configuration-and-prompt-assets.md](./202605191200-configuration-and-prompt-assets.md)。

---

## 5. 审计、数据集链条与阶段节奏

- **阶段四类能力**（本地会话导出、评测集构造、对接用户自选训练流水线的指南）：**先做设计与方案**，待产品验证后再投入重开发（见讨论结论）。  
- 与 [202605161002-trial-feedback-and-learning-loop.md](./202605161002-trial-feedback-and-learning-loop.md) §4 的字段模型可继续作为**设计草案**，实现时须与本文 §1 隐私共识一致。

---

## 6. 开发跟进清单（北向星，可裁剪）

1. **编排**：明确 Layer1 / Layer2 **合并与冲突规则**，UI 上标注来源层。  
2. **观测**：检测耗时分层上报（或日志），支撑 UX 与后续优化，而非替代语义。  
3. **治理配置**：引入**版本化**载体（文件名待定：`policy.yaml` / `operator_profile` 等），先承载提示与少量高置信规则。  
4. **反馈**：脱敏路径上增加**默认无全文**的会话元数据落盘（字段级设计见试用反馈文档）。  
5. **阶段四**：单独产出「本地数据链条」设计一页纸，**不写重代码**直至产品验证通过。  
6. **Layer1 类型语义校正**：实现 **§7** 所选路径（与 Layer2 编排衔接），并做耗时与质量基线。

---

## 7. Layer1 实体「类型标签」的语义校正（方案，非硬编码补丁）

### 7.1 问题类

- Layer1 给出 **起止位置** 往往可用，但 **`entity_type` 与用户在语境中的理解不一致**（验证码被标 `DATE`、虚构对白中的姓名等）。  
- 若用 **逐 case 的代码分支** 修正，会随场景无限增长，**与 §4.1「排除穷举宇宙」一致否决**。

### 7.2 目标能力

- 在 **Layer2 拥有更高定义权**（见 §2）的前提下，增加一层 **对 Layer1 已检出 span 的语义重标或置信调整**：输出「是否仍采用该 `entity_type`」「建议更贴切的类型名（受控词表内）」或「降级为需用户确认」等**结构化结果**，再进入合并与占位符生成。  
- **新误标形态**：通过 **同一套接口与评测** 迭代提示与 schema，而非继续堆 `if`。

### 7.3 可选实现路径（按延迟与耦合度）

| 路径 | 做法 | 额外延迟 / 取舍 |
|------|------|------------------|
| **A. 独立校正调用** | Layer1（及现有 Layer2 语义敏感）之后，再发 **一次** LLM 请求：输入为「全文 + Layer1 span 列表（起止、原文、当前 type）」，输出 JSON 映射 `span_id → {final_type, action: keep\|relabel\|drop, reason}`。 | **多一次 RTT**；实现清晰、易单独评测与版本化。可与现有 Layer2 **并行**（见下）以换总墙钟。 |
| **B. 并入单次 Layer2** | 扩展当前语义检测 prompt/schema，使其在输出「语义敏感块」的同时，对 **给定的 Layer1 span** 做类型复核（同一响应内）。 | **不增加往返次数**；单次 token 变大、提示更复杂，需严控上下文长度与失败降级。 |
| **C. 惰性校正** | 仅对「用户点击质疑 / 低置信 / 类型属于高疑集合」的 span 再调 LLM。 | 平均延迟低，**最坏体验**仍差；适合作为 A/B 的第二阶段优化。 |

**建议的默认选型（可改）**：先 **A 或 B 二选一做 MVP**：A 利于观测与 AB；B 利于控总请求数。并行化：Layer2 语义敏感与 **A 的校正** 若模型端支持 **async** 且无强依赖，可并行请求再合并（总墙钟≈max 而非 sum，仍以实测为准）。

### 7.4 投入回报与观测

- **值得做**：占位符类型直接影响用户信任与后续还原/审计字段含义，**属于主路径质量**。  
- **风险**：额外 LLM 调用或更大 payload → **总耗时上升**；须配套 **分层耗时指标、超时、降级**（校正失败则回退为 Layer1 原标签并 UI 标明「未校正」）。  
- **验收前**：用固定 **黄金集**（含验证码、小说虚构、真 PII）跑 **类型一致率 + P95 延迟**，再决定是否默认开、是否走 B 合流。

### 7.5 与「薄规则」的边界

- §4.2 的「薄规则」仍可用于 **极高置信且已评测固化** 的少数模式；**不**承接「所有 DATE 误标」类无界问题。语义校正的主体在 **§7.2–7.3**。

### 7.6 实现状态（代码骨架）

- **路径 A（独立 LLM 调用）**已接入：`core/llm/client.py` 中 `LLMClient.refine_layer1_entity_types`；**与 Layer2 并行**：当 `use_llm` 且配置同时开启类型校正与 Layer2 时，`/api/analyze` 在 `ThreadPoolExecutor` 内并发执行 `refine_layer1_entity_types` 与 `detect_semantic_sensitivity`，再合并结果（语义与合并顺序与原先串行「先 refine 再 semantic」一致；墙钟近似 `max(两路)`，见响应 `timings_ms.llm_parallel_wall_ms`）。
- **JSON 合并契约**（无 HTTP、便于离线回归）：`core/detection/layer1_type_refine.py` 中 `apply_layer1_type_refine_rows`；黄金集见 `tests/fixtures/layer1_type_refinement/*.json`，本地执行 `python scripts/regress_layer1_type_refinement.py`。
- **实体类型定义**：`core/types.py` 中 `DetectedEntity`（供 `detector` / `llm` / `redactor` / 路由共用，避免轻量脚本依赖 Presidio）。
- **`AnalyzeResponse.timings_ms`**：`layer1_ms`、`llm_refine_ms`、`llm_semantic_ms`、二者并行时的 `llm_parallel_wall_ms`、`analyze_total_ms`（本地可观测，**不上传**）。
- **`layers_used`**：仍可能包含 `rule_ner`、`llm_layer1_types`、`llm_semantic`；任一路 LLM 失败时不追加对应层名（与原先静默降级一致）。
- **开关**：`detection.layer1_type_refinement_enabled`（默认 `true`）；**路径 B 占位**：`detection.layer1_type_refinement_combined_in_layer2`（默认 `false`，当前**不改变**运行时，见 §7.7）。
- **尚未做**：路径 B 的真实合流实现、路径 C、UI 上展示校正理由的细化。

### 7.7 路径 B（并入单次 Layer2）可行性草案

- **响应形态**：在现有 Layer2 JSON 数组之外，增加与 §7.3 一致的 `layer1_refine: [{id, action, final_type?, reason}]`（或等价嵌套对象），与 `items` 并列返回；解析器在一次 `json.loads` 后同时生成语义 span 列表与类型校正行，再调用 `apply_layer1_type_refine_rows`。
- **提示与 token**：单次 user 消息需同时携带全文、敏感维度说明、Layer1 span 列表；长文 + 多 span 时易逼近上下文上限，需**截断策略**或「仅传 span 周边窗口」的折中（会损失部分语境，与路径 A 全文语境不对等）。
- **失败与降级**：若 JSON 只解析出一半（仅语义块或仅 refine 块），应定义优先级（例如优先保留 Layer2 语义块，refine 回退为未校正）；与路径 A 分调用相比，**部分成功**的语义更复杂。
- **评测**：路径 B 落地后应与路径 A 共用同一套黄金集对 **merge 后实体列表** 对齐；占位配置 `layer1_type_refinement_combined_in_layer2` 预留给「合流 prompt + 单端点」切换，避免与并行 A 的开关语义混淆。

---

## 相关文档

| 文档 | 关系 |
|------|------|
| [202605161002-trial-feedback-and-learning-loop.md](./202605161002-trial-feedback-and-learning-loop.md) | 试用痛点、审计模型草案、隐私边界 |
| [202605161001-core-optimization-directions.md](./202605161001-core-optimization-directions.md) | 能力 vs 易用双支柱、Skills 与策略关系 |
| [202605191200-configuration-and-prompt-assets.md](./202605191200-configuration-and-prompt-assets.md) | 配置分层、prompt 独立文件、逻辑边界与更新计划 |
| [202605161000-mvp-technical-design.md](./202605161000-mvp-technical-design.md) | MVP-A：本地 Web 与 API |
| [202605191400-browser-extension-enter-before-mvp.md](./202605191400-browser-extension-enter-before-mvp.md) | MVP-B：浏览器扩展、Enter 前整理（与 Web 平级） |
| [docs/README.md](../README.md) | 文档 L0–L3 分层、仓库形态（Python `core/` vs TS 扩展）索引 |

---

## Changelog（完整变更记录）

| 日期 | 变更 |
|------|------|
| 2026-05-16 | 初版：沉淀多轮讨论——Layer2 优先级与定义权、Layer1 必留、策略广义定界、无云端共识、阶段四节奏、开发跟进清单。 |
| 2026-05-16 | 新增 **§7**：Layer1 类型标签的语义校正方案（拒硬编码补丁、A/B/C 路径、延迟与评测）；§6 增补对应开发项；§3 增补与 §7 编排衔接。 |
| 2026-05-16 | **§7.6**：记录路径 A 代码骨架（`refine_layer1_entity_types` + analyze 编排 + `layer1_type_refinement_enabled`）。 |
| 2026-05-19 | **§7.6**：JSON 合并见 `core/detection/layer1_type_refine.py`；`core/detection/`、`core/llm/` 分包；调用方显式子模块导入（无 `core.detector` 等 shim）。 |
| 2026-05-19 | 相关文档：MVP-B 浏览器扩展 [202605191400-browser-extension-enter-before-mvp.md](./202605191400-browser-extension-enter-before-mvp.md)；`interfaces/browser_extension/` 占位。 |
| 2026-05-19 | 相关文档：新增 [docs/README.md](README.md)（文档 L0–L3 与仓库形态层索引）。 |
