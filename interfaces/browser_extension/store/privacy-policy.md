# Beforenter Browser Extension — Privacy Policy

**Last updated:** 2026-05-27  
**Applies to:** Beforenter Chrome extension (Manifest V3), version 0.0.19 and later.

## Summary

Beforenter helps you refine text in web input fields before you send or submit. **We do not operate a Beforenter cloud service that receives your drafts.** Network requests go only to endpoints **you configure** (your machine or your chosen API provider).

## What the extension does with your data

### On web pages you visit

- Content scripts run on pages matched by the extension manifest so it can show a **focus marker** and an **optimize panel** when you interact with editable fields (for example chat prompts, text areas, or comment boxes).
- **No page content is sent to Beforenter.** The extension does not phone home to a Beforenter server.

### When you choose to optimize

- Optimization runs **only after you explicitly start it** (select a mode and confirm in the panel).
- Depending on your settings in the extension options page:
  - **Local profile:** text is sent to **`http://127.0.0.1` / `http://localhost`** (or another base URL you set) on **your computer**, typically your own Beforenter Web API (`/api/optimize`). We do not host that API.
  - **BYOK (bring your own key) profile:** text is sent from the extension **background service worker** to the **OpenAI-compatible endpoint URL you configure** (for example OpenAI, Azure OpenAI, or local Ollama). You are responsible for that provider’s terms and privacy policy.

### Stored on your device

The extension uses **`chrome.storage.local`** on your browser for:

- Preferences (active profile, optimize mode, panel position, generic-host on/off, URL blacklist).
- **BYOK credentials** (API keys and endpoint URLs you enter). Keys stay in local extension storage; **content scripts do not read API keys.**

Import/export of BYOK settings is optional; exported JSON **redacts API keys by default** unless you choose otherwise.

### What we do not collect

- We do **not** collect analytics, advertising identifiers, or usage telemetry to Beforenter servers (there is no such server in this product path).
- We do **not** sell your data.

## Permissions (why they exist)

| Permission | Purpose |
|------------|---------|
| `storage` | Save your settings and BYOK configuration locally. |
| `scripting` | One-time migration cleanup of legacy dynamic script registration. |
| `declarativeNetRequest` | Remove the `Origin` header on requests from this extension to **localhost / 127.0.0.1** so local Ollama and similar endpoints work without extra server configuration. |
| `host_permissions` (`<all_urls>`, localhost) | Inject UI on pages where you use editable fields; call your local API or configured remote API from the background worker. |

You can **disable the generic focus marker** for all sites or add **URL substring blacklist** entries in the options page. ChatGPT uses a dedicated script; other sites use the generic script only when enabled.

## Third parties

If you use **BYOK**, your draft text and API key are transmitted **directly from your browser to the third-party endpoint you configured**. That relationship is between you and that provider. Review their privacy policy before use.

## Children

The extension is not directed at children under 13, and we do not knowingly collect personal information from children.

## Changes

We may update this policy when the extension’s behavior or permissions change. The “Last updated” date will change accordingly. Continued use after an update constitutes acceptance of the revised policy.

## Contact

For privacy questions about this extension, open an issue or contact the maintainer listed in the open-source repository for Beforenter (see repository `README`).

---

# Beforenter 浏览器扩展 — 隐私政策

**更新日期：** 2026-05-27  
**适用范围：** Beforenter Chrome 扩展（Manifest V3），0.0.19 及后续版本。

## 概要

Beforenter 帮助你在网页输入框里、在发送或提交之前整理文案。**我们不运营会接收你草稿内容的 Beforenter 云端业务服务器。** 网络请求仅发往**由你配置**的端点（本机或你自选的 API 服务商）。

## 扩展如何处理你的数据

### 在你访问的网页上

- 为在可编辑输入框旁显示**聚焦浮标**与**整理浮层**，扩展会在 manifest 匹配的页面上运行 content script。
- **页面内容不会发送给 Beforenter。** 扩展不会向 Beforenter 服务器回传数据（本产品路径下无此类服务器）。

### 当你主动发起整理时

- 仅在你**明确操作**后才会请求整理（在浮层中选择模式并确认「开始整理」）。
- 根据选项页配置：
  - **本机模式：** 文案发往你电脑上的 **`http://127.0.0.1` / `http://localhost`**（或你填写的 API 根），通常为自建的 Beforenter Web API（`/api/optimize`）。该 API 不由我们托管。
  - **BYOK 模式：** 由扩展 **background** 向你配置的 **OpenAI 兼容端点** 发起请求（如 OpenAI、Azure OpenAI、本机 Ollama）。你须遵守该服务商的用户协议与隐私政策。

### 保存在本机浏览器

扩展使用 **`chrome.storage.local`** 保存：

- 偏好（当前配置档、整理模式、浮层位置、全网浮标开关、URL 黑名单等）。
- **BYOK 凭据**（你填写的 API 地址与密钥）。密钥仅存本地；**content script 不读取 API 密钥。**

BYOK 支持可选导入/导出；导出 JSON **默认对 apiKey 脱敏**，除非你自行在文件中写入明文再导入。

### 我们不收集的内容

- **不**向 Beforenter 服务器收集分析、广告标识或遥测（无此类服务器）。
- **不出售**你的数据。

## 权限说明

| 权限 | 用途 |
|------|------|
| `storage` | 本地保存设置与 BYOK 配置。 |
| `scripting` | 一次性清理旧版动态注册的 content script。 |
| `declarativeNetRequest` | 对本扩展发往 **localhost / 127.0.0.1** 的请求移除 `Origin` 头，便于本机 Ollama 等端点无需额外环境变量。 |
| `host_permissions`（`<all_urls>`、localhost） | 在可编辑区域注入 UI；由 background 调用本机或你配置的远端 API。 |

你可在选项页**关闭任意网站的聚焦浮标**，或配置 **URL 子串黑名单**。ChatGPT 使用专用脚本；其它站点在开启通用宿主时才注入通用脚本。

## 第三方

使用 **BYOK** 时，草稿与 API 密钥会**直接从你的浏览器**发往**你配置的第三方端点**。该关系存在于你与第三方之间；使用前请阅读其隐私政策。

## 儿童

本扩展不面向 13 岁以下儿童，我们亦不会故意收集儿童个人信息。

## 变更

当扩展行为或权限变更时，我们可能更新本政策并修改文首「更新日期」。更新后继续使用即视为接受修订版。

## 联系

有关本扩展隐私的问题，请通过 Beforenter 开源仓库中的 issue 或 README 所列维护者联系。
