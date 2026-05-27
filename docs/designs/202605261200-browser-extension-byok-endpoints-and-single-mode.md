# 浏览器扩展：BYOK 多套连接 + 整理模式单选

> **日期**：2026-05-26  
> **状态**：已实现（v0.0.18 起含测试连接与 endpointId）  
> **关联**：[211800](./202605211800-browser-extension-remote-llm-byok-and-cloud.md)、交付表 `BYOK-*` / `MODE-*`。

---

## 1. 产品决策（已确认）

| # | 决策 |
|---|------|
| 1 | Ollama 等本地 OpenAI 兼容端点 **仅放在 BYOK 连接列表**，不并入本机 `/api/optimize` 路径。 |
| 2 | **选项页**：完整连接列表 + **启用/禁用**（`enabledInPanel`），类似 Cursor Models 设置。 |
| 3 | **整理浮层**：下拉仅展示 **已启用** 的连接，**单选**当前 active；切换写 `beforenter.byok.activeEndpointId`。 |
| 4 | **整理模式**：浮层 **单选** 一种 mode；请求层不再拼接多段 system。 |
| 5 | **导入/导出**：JSON；导出 **默认脱敏 apiKey**（`__REDACTED__`）；导入合并按 `id`，脱敏项保留原密钥。 |

---

## 2. 数据模型

```typescript
type ByokEndpoint = {
  id: string;
  label: string;
  baseUrl: string;
  model: string;
  apiKey: string;           // 仅 chrome.storage.local；background 读取
  enabledInPanel: boolean;  // 是否在浮层下拉展示
};
```

Storage 键：

- `beforenter.byok.endpoints` — `ByokEndpoint[]`
- `beforenter.byok.activeEndpointId` — 当前选用 id
- 旧键 `beforenter.byok.baseUrl` 等 — 一次性迁移后不再写入

---

## 3. 安全

- 密钥 **不** 进入 content script 消息体；浮层仅见 label/model/就绪态。
- 导出 **禁止** 默认带出明文 key；用户若手动在 JSON 里写 key 再导入，属显式行为。
- 本机 `http://127.0.0.1` / `localhost` 的 OpenAI 兼容端点 **允许空 apiKey**（Ollama 常见）。

---

## 4. 测试连接与请求路由（v0.0.18）

| 能力 | 说明 |
|------|------|
| `BEFORENTER_TEST_BYOK` | 选项页 → background；`draft` 或 `endpointId`；先 GET `/models`，必要时 POST 极简 chat |
| 错误透传 | 401/403 等附带响应体摘要（最多约 240 字） |
| `endpointId` on optimize | 浮层整理消息携带当前下拉 id，background 优先于 storage，避免竞态 |
| 选项页 UI | 列表行「测试」、开关样式、编辑弹窗「测试连接」「清除密钥」、草稿与保存文案区分 |

### 本机 Ollama 与 403

扩展后台 fetch 会带 `Origin: chrome-extension://…`。Ollama 默认拒绝跨域，常返回 **403** 且 **空响应体**（非 API Key 问题）。

**扩展侧（v0.0.19+）**：`declarativeNetRequest` 对发往 `127.0.0.1` / `localhost` 的本扩展请求 **移除 Origin**，一般无需用户改环境变量。

**本机兜底**：菜单栏 Ollama **不读** `.zshrc`；若仍 403，需 `launchctl setenv OLLAMA_ORIGINS '*'` 后完全退出再开 Ollama，或终端 `OLLAMA_ORIGINS="*" ollama serve`。日志：`~/.ollama/logs/server.log`。

---

## Changelog

| 日期 | 变更 |
|------|------|
| 2026-05-26 | 初稿：多套 BYOK + 浮层启用列表 + 单选 mode。 |
| 2026-05-26 | v0.0.18：测试连接、401 体透传、optimize 带 endpointId、选项页 BYOK UI 打磨。 |
| 2026-05-27 | v0.0.19：DNR 移除本机 Ollama 请求的 Origin，免配置 OLLAMA_ORIGINS。 |
