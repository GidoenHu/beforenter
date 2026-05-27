# Store listing copy (Chrome / Edge)

**Extension name in package:** `Beforenter`  
**Suggested store display name:** Beforenter — Refine before you send  
**Category:** Productivity  
**Language:** Publish English listing first; add Chinese locale in dashboard if supported.

---

## Short description (≤ 132 characters)

### English

Refine text before you send: focus “B” on inputs, ChatGPT toolbar, local API or your own LLM (BYOK). No Beforenter cloud.

### 中文

发送前整理文案：任意站聚焦浮标、ChatGPT 工具栏、本机 API 或自配 LLM（BYOK）。无 Beforenter 云端。

---

## Detailed description

### English

**Send clearer text—before you hit Enter.**

Beforenter is a browser extension that helps you polish drafts in web input fields: AI chat prompts, forum replies, GitHub comments, translation boxes, and more.

**How it works**

1. Focus an editable field (or use ChatGPT’s composer toolbar **B**).
2. Open the panel, pick an **optimize mode**, and tap **Start**.
3. Review the suggestion and **replace** text in place.

**Your data stays yours**

- No Beforenter cloud server receives your drafts.
- **Local mode:** calls your machine (`http://127.0.0.1:8000` by default) via the Beforenter Web API you run yourself.
- **BYOK mode:** sends requests only to **endpoints and API keys you configure** (OpenAI-compatible APIs, Azure, local Ollama, etc.). Keys are stored in `chrome.storage.local`.

**Control**

- Turn off the generic focus marker for all sites, or blacklist URLs, in **Options** (click the extension icon).
- ChatGPT uses a dedicated integration; other sites use the generic host when enabled.

**Permissions in plain language**

- Access to sites: inject UI on pages you visit when generic host is on; never scrape in the background.
- Storage: save your preferences and BYOK settings locally.

Open source. Privacy policy: *(host your published URL to `store/privacy-policy.md` here before submit).*

---

### 中文

**在按 Enter / 发送之前，把话说清楚。**

Beforenter 在网页输入框旁提供「发送前整理」：AI 对话、论坛回复、GitHub 评论、翻译框等。

**使用方式**

1. 聚焦可编辑输入框（或在 ChatGPT 工具栏点 **B**）。
2. 打开浮层，选择**整理模式**，点击**开始整理**。
3. 审阅建议后**替换**回输入框。

**数据在你这边**

- 草稿**不会**发往 Beforenter 运营的云端业务服务器。
- **本机模式：** 调用你电脑上运行的 Beforenter Web API（默认 `http://127.0.0.1:8000`）。
- **BYOK：** 仅向你配置的 OpenAI 兼容端点发送请求；密钥保存在浏览器本地存储。

**可控性**

- 选项页可**关闭任意网站浮标**或设置 **URL 黑名单**。
- ChatGPT 为专用适配；其它站点在开启通用宿主后可用聚焦浮标。

开源。隐私政策：*(提交前填写已发布的 HTTPS 链接)*。

---

## Permission justification (short, for dashboard fields)

| Field | English snippet |
|-------|-----------------|
| Host access | Inject focus marker and panel only; user can disable generic host or blacklist sites; optimization only on explicit user action. |
| Storage | Local preferences and optional BYOK API keys. |
| Remote code | N/A — bundled extension only. |

---

## Keywords (suggested)

English: `prompt`, `ChatGPT`, `writing`, `edit`, `local`, `BYOK`, `OpenAI`, `productivity`  
中文: `提示词`, `整理`, `ChatGPT`, `本地`, `写作`
