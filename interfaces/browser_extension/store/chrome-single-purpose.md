# Chrome Web Store — Single purpose statement

**Copy the English block below into the Chrome Web Store “Single purpose” / privacy practices form.** Adjust only if product behavior changes.

---

## English (recommended for review)

**Single purpose:** Help users **refine and structure text in web input fields before they send or submit** it (for example AI chat prompts, forum replies, issue comments, or long-form text areas).

All extension features serve this one purpose:

- Show a small **“B” control** when the user **focuses** an editable field (or, on ChatGPT, in the composer toolbar), so they can open the optimize panel without leaving the page.
- Let the user **choose an optimize mode** and **explicitly start** an optimization request.
- **Replace or insert** the suggested text back into the same field after user review.
- Store **only user preferences and optional BYOK settings** locally (`chrome.storage.local`).
- Send draft text **only** to (a) the user’s **local API** on localhost, or (b) an **API endpoint the user configured** (BYOK)—never to a Beforenter-operated cloud backend.

The extension does **not** provide unrelated features such as ad blocking, coupon finding, cryptocurrency mining, or passive surveillance of browsing history.

---

## 中文（内部对照 / 若控制台支持中文可改写）

**单一用途：** 帮助用户在网页可编辑输入框中、在**发送或提交之前**整理与结构化文案（例如 AI 对话、论坛回复、Issue 评论、长文本框）。

全部能力均服务该用途：聚焦时显示「B」入口、用户显式发起整理、审阅后写回输入框；偏好与 BYOK 仅存本机；草稿仅发往用户本机 API 或用户自配的兼容端点，**不**发往 Beforenter 运营的云端业务服务器。不提供与「发送前整理」无关的功能（如广告拦截、优惠券、挖矿、被动浏览监控等）。
