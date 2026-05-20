# MVP 技术设计：本地 Web UI

> **日期**：2026-05-16  
> **目标**：验证「贴入文本 → 识别敏感实体 → 高亮 → 脱敏 → 输出可用文本」的核心循环  
> **约束**：纯本地运行，不出站，Python 实现，接受手动成本  
> **平行线**：浏览器扩展（Enter 前整理、网页 Chat 宿主）见 [202605191400-browser-extension-enter-before-mvp.md](./202605191400-browser-extension-enter-before-mvp.md)，与本文 **MVP-A** 平级，代码入口为 `interfaces/browser_extension/`（与 `interfaces/web/` 并列）。**文档/仓库分层**（全形态 vs 各形态、Python/TS 边界）见 [docs/README.md](../README.md)。

---

## 1. 用户流程（MVP 最小闭环）

```
用户贴入原始文本
       ↓
系统自动检测敏感实体（PII、密钥、内部标识等）
       ↓
高亮展示：哪些片段被识别为什么类别
       ↓
用户确认/调整（可取消某些误判、手动标记遗漏）
       ↓
一键脱敏：敏感片段替换为占位符（如 [PERSON_1], [IP_ADDR_2]）
       ↓
输出脱敏后文本（用户复制去用）
       ↓
（可选）本地保留映射表，未来支持从回复中还原
```

---

## 2. 技术选型与理由

### 2.1 核心检测引擎：Microsoft Presidio

**选择理由**：
- 专为 PII 检测/脱敏设计，不需要从头造轮子
- 内置识别器：邮箱、电话、IP、信用卡、密钥模式等
- 支持自定义识别器（正则、deny-list、NLP-based）
- 支持多语言（通过 spaCy 模型，含中文）
- 开源（MIT），可审计——与产品叙事一致
- Python 原生，生态成熟

**备选（记录但不选）**：
- 纯正则：覆盖面窄，维护成本高，中文人名基本不可能
- spaCy 裸用：需自己写所有规则，Presidio 已封装
- 本地 LLM：MVP 阶段过重，延迟高，不确定性大

### 2.2 Web 框架：FastAPI

**选择理由**：
- 核心逻辑暴露为 API → 未来任何前端（插件、CLI、桌面端）都能复用
- 异步，性能好，自带 OpenAPI 文档
- 比 Flask 更现代，类型提示友好

**不选 Streamlit/Gradio 的原因**：
- 交互模型受限（需要逐条确认/取消的细粒度操作）
- 产出物不可复用为 API（它们是一体化应用，不是服务）
- UI 自由度低，难以验证「体验对不对」

### 2.3 前端：单 HTML 页面 + vanilla JS + 轻量 CSS

**选择理由**：
- MVP 只需一个页面，不需要框架
- 无构建步骤，改了刷新就生效
- FastAPI 直接 serve 静态文件，零额外配置
- 未来若需要更复杂 UI，迁移到 React/Vue 成本低（API 不变）

### 2.4 中文支持：spaCy zh_core_web_sm

- Presidio 通过 spaCy NLP engine 做 NER
- 中文人名、组织名识别需要中文模型
- `zh_core_web_sm` 够用于 MVP 验证；后续可换 `zh_core_web_trf`（transformer-based，更准）

---

## 3. 项目结构

```
beforenter/
├── docs/
│   ├── ideas/
│   └── designs/
├── prompts/                     # LLM 提示词 YAML（默认 default.yaml）
├── core/                        # 核心引擎，不绑定任何 UI
│   ├── __init__.py
│   ├── types.py                 # 共享领域类型（如 DetectedEntity）
│   ├── config.py                # 配置加载
│   ├── detection/               # Layer1：规则 + NER；Layer1.5 类型合并（无 HTTP）
│   │   ├── detector.py
│   │   └── layer1_type_refine.py
│   ├── llm/                     # Layer2/3：提示加载 + OpenAI 兼容客户端
│   │   ├── prompt_loader.py
│   │   └── client.py
│   ├── redactor.py              # 脱敏策略：占位符、掩码、哈希
│   └── mapper.py                # 占位符 ↔ 原文 的可逆映射
├── interfaces/                  # 各形态的薄壳/入口（MVP-A / MVP-B 平级）
│   ├── web/                     # MVP-A：本地 Web UI
│   └── browser_extension/       # MVP-B：Chrome 扩展（规划见 designs/202605191400-…）
│       ├── app.py               # FastAPI 入口
│       ├── routes.py            # API 路由
│       └── static/              # 前端静态文件
├── config.example.yaml          # 配置模板（可提交）；敏感项用本地 config.yaml
├── requirements.txt
├── .gitignore
└── README.md
```

**设计原则**：
- `core/` 是纯 Python 库，可被任何接口层导入
- `core/llm/client.py` 使用 OpenAI 兼容格式调用用户配置的端点（Ollama/vLLM/私有 API）
- LLM 提示与任务级温度默认自 **`prompts/default.yaml`** 加载，主配置 `llm.prompts_file` 指定路径（与密钥类配置分离）；见 [202605191200-configuration-and-prompt-assets.md](./202605191200-configuration-and-prompt-assets.md)
- `interfaces/` 下每种形态是独立入口，共享 `core/`
- 未来加 `interfaces/cli/`、`interfaces/gateway/` 不需要动 `core/`

---

## 4. 核心 API 设计

### POST /api/analyze

输入一段文本，返回检测到的所有敏感实体及其位置。

```json
// Request
{
  "text": "请联系张三 13812345678 或发邮件到 zhangsan@company.com",
  "language": "zh",
  "categories": ["PERSON", "PHONE_NUMBER", "EMAIL_ADDRESS"]  // 可选，不传则检测全部
}

// Response
{
  "entities": [
    {"text": "张三", "category": "PERSON", "start": 3, "end": 5, "score": 0.85},
    {"text": "13812345678", "category": "PHONE_NUMBER", "start": 6, "end": 17, "score": 0.95},
    {"text": "zhangsan@company.com", "category": "EMAIL_ADDRESS", "start": 23, "end": 43, "score": 0.99}
  ]
}
```

### POST /api/redact

基于 analyze 结果（或用户调整后的结果），执行脱敏并返回处理后文本。

```json
// Request
{
  "text": "请联系张三 13812345678 或发邮件到 zhangsan@company.com",
  "entities": [
    {"text": "张三", "category": "PERSON", "start": 3, "end": 5},
    {"text": "13812345678", "category": "PHONE_NUMBER", "start": 6, "end": 17},
    {"text": "zhangsan@company.com", "category": "EMAIL_ADDRESS", "start": 23, "end": 43}
  ],
  "strategy": "placeholder"  // placeholder | hash | mask
}

// Response
{
  "redacted_text": "请联系[PERSON_1] [PHONE_1] 或发邮件到 [EMAIL_1]",
  "mapping_id": "a1b2c3",  // 本地存储的映射 ID，用于未来还原
  "mapping": {
    "[PERSON_1]": "张三",
    "[PHONE_1]": "13812345678",
    "[EMAIL_1]": "zhangsan@company.com"
  }
}
```

---

## 5. 依赖清单（MVP 最小集）

```
presidio-analyzer>=2.2
presidio-anonymizer>=2.2
spacy>=3.7
fastapi>=0.110
uvicorn>=0.29
httpx>=0.27
pyyaml>=6.0
```

额外下载：
```bash
python -m spacy download zh_core_web_sm
python -m spacy download en_core_web_sm
```

本地 LLM（Layer 2 语义检测）：
```bash
ollama pull qwen2.5:7b
```

---

## 6. 开发计划（按天粒度，可弹性）

| 步骤 | 内容 | 预期耗时 |
|------|------|----------|
| 1 | 搭建 `core/detection/detector.py`：跑通 Presidio 检测中英文 PII | 半天 |
| 2 | 搭建 `core/redactor.py` + `mapper.py`：脱敏 + 映射 | 半天 |
| 3 | 搭建 `server/`：FastAPI 两个端点 | 2~3小时 |
| 4 | 搭建 `web/`：贴入、高亮、确认、输出的交互 | 半天~1天 |
| 5 | 端到端联调 + 自用测试 | 半天 |

**总计**：~3天（在 AI 辅助开发下可能更快）

---

## 7. 未来扩展点（记录但现在不做）

- 试用反馈中的演进方向（检测速度、误报类型、审计导出、用户排除落库）：见 [202605161002-trial-feedback-and-learning-loop.md](202605161002-trial-feedback-and-learning-loop.md)
- 自定义识别规则（用户添加正则、关键词黑名单）
- 还原功能（粘贴 AI 回复 → 自动将占位符替换回原文）
- 浏览器扩展（网页 Chat 内 Enter 前整理、与 Web MVP 平级）：见 [202605191400-browser-extension-enter-before-mvp.md](./202605191400-browser-extension-enter-before-mvp.md)；可复用本机 `/api/analyze` + `/api/redact` 或独立 L0 前端路径
- 策略配置持久化（保存为 YAML/JSON，可分享）
- 多轮会话上下文管理（超出 MVP）

---

## Changelog（完整变更记录）

| 日期 | 变更 |
|------|------|
| 2026-05-16 | 初版：流程、选型、结构、API、依赖与开发计划。 |
| 2026-05-16 | 文件名：`202605161000-mvp-technical-design.md`（约定 **`YYYYMMDDHHmm-slug.md`**，曾用 `2026-05-16-mvp-technical-design.md`）；§7 试用反馈链接与交叉引用随重命名更新；本 Changelog 建立。 |
| 2026-05-19 | 文首与 §3：标明 **MVP-A**；与 MVP-B 浏览器扩展设计 [202605191400-browser-extension-enter-before-mvp.md](./202605191400-browser-extension-enter-before-mvp.md) 交叉引用；§3 结构树含 `interfaces/browser_extension/`；§7 扩展点更新。 |
| 2026-05-19 | 文首：链至 [docs/README.md](../README.md)（文档分层与 Python/TS 仓库形态）。 |
