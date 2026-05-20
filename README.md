# BeforEnter

在发送给 AI 之前，看清你正在暴露什么。

本地运行的敏感数据检测与脱敏工具。通过规则引擎 + LLM 语义分析双层检测，在内容出站前完成治理。

## 快速开始

```bash
# 创建虚拟环境
python -m venv .venv
source .venv/bin/activate

# 安装依赖
pip install -r requirements.txt

# 下载语言模型（NER 用）
python -m spacy download zh_core_web_sm
python -m spacy download en_core_web_sm

# 确保本地 LLM 可用（如 Ollama）
# ollama pull qwen2.5:7b

# 启动
uvicorn interfaces.web.app:app --reload --port 8000
```

打开 http://localhost:8000

## 配置

仓库内只跟踪 **`config.example.yaml`**（无密钥、可公开）。本地复制后修改：

```bash
cp config.example.yaml config.yaml
```

`config.yaml` 已在 `.gitignore` 中，可安全写入 `api_key`、内网 `base_url` 等。未创建 `config.yaml` 时，程序会自动读取 `config.example.yaml`。

也可通过环境变量指定任意路径：`export BEFORENTER_CONFIG=/path/to/private.yaml`

可配置项：LLM 端点、检测层级开关、敏感维度、脱敏策略等。

## 项目结构

```
core/           核心引擎（检测、脱敏、LLM、配置）— MVP-A / MVP-B 共用
interfaces/     各形态入口
  web/          MVP-A：本地 Web UI
  browser_extension/   MVP-B：浏览器扩展（见 docs/designs/202605191400-browser-extension-enter-before-mvp.md）
docs/           设计文档 + **分层索引** [`docs/README.md`](docs/README.md)；构思见 `docs/ideas/…`
config.example.yaml   配置模板（提交）
config.yaml           本地覆盖（不提交，见 .gitignore）
```

## 检测层级

- **Layer 1**（规则 + NER）：格式化 PII（邮箱、电话、IP、密钥等），无需 LLM
- **Layer 2**（LLM 语义）：商业机密、内部项目名、未公开策略等语义敏感内容

## 状态

MVP 阶段：MVP-A 验证本地 Web 核心交互与双层检测；MVP-B（浏览器扩展、Enter 前整理）见设计文档 `docs/designs/202605191400-browser-extension-enter-before-mvp.md`。
