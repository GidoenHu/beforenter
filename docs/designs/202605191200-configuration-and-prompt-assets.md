# 配置分层、Prompt 外置与实现原则

> **日期**：2026-05-19  
> **性质**：对近期讨论的**结论摘要 + 落地约定 + 更新计划**（非法律承诺）。  
> **读者**：实现与运维；与 [202605161007-northstar-layering-and-local-policy.md](./202605161007-northstar-layering-and-local-policy.md) §4「策略包」、§6 清单交叉阅读。

---

## 1. 结论：配置与配置不同

| 维度 | 说明 | 对落地的含义 |
|------|------|----------------|
| **保密性** | 如 `api_key`、内网 `base_url`、组织专有策略 | 宜放在 **gitignored 的 `config.yaml`** 或环境变量，**不**与可公开分享的模板混在同一保密等级文件中 |
| **改动频率** | 端点、超时、开关相对稳定；提示词、反例、维度说明迭代快 | **高频项单独成文件**，避免每次改一句 prompt 都去动主配置或代码 |
| **体量与内聚** | Prompt 往往**大段、相对独立** | 使用**独立 prompt 资源文件**（本仓库为 `prompts/*.yaml`），主配置只保留 **路径引用**（如 `llm.prompts_file`） |

---

## 2. 结论：Prompt 单独文件

- **载体**：默认 `prompts/default.yaml`（可提交、可 review、可 diff）；部署或实验可复制为 `prompts/experimental.yaml` 再在 `config.yaml` 里改路径。
- **占位符**：对用户/实体 JSON 等动态片段使用 **`string.Template` 风格**（`${text}`、`${entities_json}` 等），避免与 JSON 中的 `{` `}` 与 Python `str.format` 冲突；若 prompt 正文需字面量 `$`，按 `string.Template` 约定写成 `$$`。
- **逻辑仍在代码**：JSON 解析、span 合并、超时与降级、**输出契约**（字段名、数组形态）仍在 `core/` 中实现；**配置文件只承载可调的叙述与参数**（如各阶段 `temperature`）。

---

## 3. 结论：可配置 ≠ 把逻辑塞进配置

- **要做**：从流程中抽出**可安全外置、可频繁迭代**的要素（提示正文、温度、维度列表等）。
- **不做**：用配置去表达复杂控制流、分支 DSL，导致「行为难测、只剩少数人敢改」——与过度泛化权衡一致（见下节）。
- **边界**：配置提取的是**逻辑中的可配置部分**，**不能本末倒置**把业务逻辑搬进 YAML。

---

## 4. 与「过度泛化」的权衡（共识）

- 优先 **少量固定阶段**（组消息 → 调模型 → 解析 → 合并）+ **每阶段可替换的模板/标量参数**。
- 新流程（如路径 B 合流）优先 **新模块或显式代码路径** 扩展，而不是用万能配置语言模拟 Turing-complete 流程。

---

## 5. 实现状态（随代码更新）

- **已落地**：`llm.prompts_file`（默认 `prompts/default.yaml`，相对**仓库根目录**解析）；`core/llm/prompt_loader.py` 加载并与仓库内默认 YAML 深度合并；`LLMClient`（`core/llm/client.py`）从 `LLMPrompts` 读取三处模板与温度。
- **主配置**：`config.example.yaml` / `config.yaml` 仅增加路径引用，**不**内嵌长 prompt。

---

## 6. 更新计划（可追溯）

| 阶段 | 内容 | 状态 |
|------|------|------|
| P0 | 本文档 + 北向星 §4 交叉引用 | 随本提交完成 |
| P1 | `prompts/default.yaml` + `core/llm/prompt_loader.py` + `LLMConfig.prompts_file` | 随本提交完成 |
| P2 | `LLMClient` 改为使用已加载模板 | 随本提交完成 |
| P3 | 按阶段拆服务类（如 `SemanticDetectionStep`）、缓存与评测钩子 | 未做；待 prompt 迭代压力上升时再做 |

---

## 8. `core/` 目录布局（方案 A）

- **`core/detection/`**：`detector.py`（Presidio）、`layer1_type_refine.py`（纯合并逻辑）。轻量脚本应 **`from core.detection.layer1_type_refine import …`**，避免导入 `detector` 时拉起 Presidio；Web 等全量应用使用 **`from core.detection.detector import detect`**。
- **`core/llm/`**：`prompt_loader.py`（`LLMPrompts`、`load_llm_prompts`）、`client.py`（`LLMClient`）。`core.config` 仅从 **`core.llm.prompt_loader`** 拉取提示加载，避免与 `client`→`config` 循环依赖；调用 LLM 处使用 **`from core.llm.client import LLMClient`**。

---

## 7. 相关文档

| 文档 | 关系 |
|------|------|
| [202605161007-northstar-layering-and-local-policy.md](./202605161007-northstar-layering-and-local-policy.md) | 策略包、版本化与 §7 类型校正 |
| [202605161000-mvp-technical-design.md](./202605161000-mvp-technical-design.md) | API 与模块边界 |

---

## Changelog

| 日期 | 变更 |
|------|------|
| 2026-05-19 | 初版：配置分层、prompt 独立文件、逻辑边界、过度泛化权衡、实现状态与 P0–P3 计划。 |
| 2026-05-19 | P0–P2 落地：`prompts/default.yaml`、`core/llm/prompt_loader.py`、`llm.prompts_file`、`LLMClient` 外置三处提示与温度。 |
| 2026-05-19 | 代码路径：`core/llm/`、`core/detection/` 分包；调用方显式 `core.detection.detector` / `core.detection.layer1_type_refine` / `core.llm.client`，无顶层 shim。 |
| 2026-05-19 | 新增 **§8**：`core/` 分包与导入约定（含避免 Presidio 与避免 config 循环依赖）。 |
