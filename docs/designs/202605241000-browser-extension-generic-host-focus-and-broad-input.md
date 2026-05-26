# 浏览器扩展：通用宿主 v2（广覆盖输入框 + 焦点跟随浮标）

> **日期**：2026-05-24  
> **性质**：产品方向与工程方案（**§7 产品决策已确认**，实现前以本文 + 交付表 GEN-* 为准）。  
> **关联**：[231100](./202605231100-browser-extension-premium-ux-adapters-and-core-journey.md) Tier B；[211800](./202605211800-browser-extension-remote-llm-byok-and-cloud.md) 阶段 6。  
> **触发**：试用反馈（论坛回复、GitHub Issue、翻译页等）。

---

## 1. 产品边界

### 1.1 叙事与场景（已确认）

| 维度 | 结论 |
|------|------|
| 对外主叙事 | 仍为 **「发送前整理」**（接收方不限于 AI，含论坛回复、Issue、评论等）。 |
| Tier A | Chat 类等 **工具栏/站点适配** 继续投入（与本文并行）。 |
| Tier B（非白名单站） | **统一浮标行为**：聚焦可优化输入框时出现 B，失焦消失；不做逐站皮肤。 |

### 1.2 扩展场景示例

除 Chat prompt 外，实测有效场景包括：论坛回复、GitHub Issue/评论、翻译框等。  
**搜索框**同样可整理（如「按 GitHub 搜索语法优化关键词」）——属于合法场景，可通过 **自定义 mode / 未来内置 preset** 表达，见 §7.3。

---

## 2. 当前实现差距（真源）

`generic-longtext.ts` + `long-text-detector.ts`：

- 用 **面积/行数/字数** 过滤 + **`findBestLongTextEditable` 全页只选一个最大框** → 多框站点常挂错框或 **不出现**。  
- 浮标锚在 **该框右下角**，不随 **当前焦点** 移动 → 翻译等页「位置不合理」。  
- 代码中 **`looksLikeSearchOrPassword` 排除 search** → 与产品决策冲突，v2 实现时 **删除对 search 的排除**（仅保留 password/hidden 等，见 §3.1）。

---

## 3. 目标行为 v2（工程共识）

### 3.1 谁可以挂浮标（检测）

**原则：聚焦即可显示（含空框）；仅排除「不应优化」的类型。**

| 纳入（聚焦时） | 排除 |
|----------------|------|
| `textarea` | `type=password`、hidden |
| `contenteditable`（非 false） | disabled、readonly（含 aria-readonly） |
| `input` 常见文本类型：`text`、`search`、`email`、`url`、`tel` 等（**含搜索框**） | `type=submit/button/checkbox/...` |
| 预置站 / 用户开启 `<all_urls>` 的通用宿主 | 不可见（display/visibility/零尺寸） |

**明确取消**：

- 「长文本」**面积/行数门槛**作为准入条件（不再用 `MIN_AREA_*` 决定「有没有 B」）。  
- 对 **search / 搜索框** 的启发式排除（搜索优化是正当场景）。

### 3.2 何时显示（交互，已确认 — 仅 Tier B / 非白名单）

| 规则 | 说明 |
|------|------|
| **无焦点** | **不显示** B。 |
| **聚焦且 §3.1 纳入** | **显示** B，**即使框内尚无文字**。 |
| **失焦** | 立即 teardown，不在其它框预挂。 |
| **单页单实例** | 全局一个 `HOST_ID`，切换焦点时换锚定目标，不 N 框 N 图标。 |

实现：`focusin` / `focusout`（capture）+ `activeElement` 判定为主；`scroll`/`resize` 更新位置。

### 3.3 浮标位置（统一 UI）

1. 相对 **当前聚焦控件的 `getBoundingClientRect()`**，默认 **右上内边距**（规范写死，全站一致）。  
2. `position: fixed`，滚动与布局变化时重算。  
3. **禁止**用「全页最大框」代替「当前焦点框」。  
4. 样式：`design-tokens` 的 **FLOATING_MARKER**（品牌圆 B）。

### 3.4 技术注意

- Shadow DOM：预置站继续 `pierceShadow`；B 站/GitHub 手测（GEN-004）。  
- ChatGPT：`isDedicatedChatHost()` **早退**，仅走 toolbar（GEN-005）。  
- iframe：本阶段不承诺；若编辑器在 iframe 内则列为已知限制。

---

## 4. 非目标

- 逐站 Adapter（B 站/GitHub/翻译除外非目标，除非 ROI 证明）。  
- closed shadow 内挂载。  
- 未聚焦框上显示 B（**已确认**）。

---

## 5. 验收场景

| 站点 | 期望 |
|------|------|
| Google 翻译 | 聚焦主输入框即出现 B（可无字）；贴框右上角；失焦消失 |
| 站点顶栏 **搜索框** | 聚焦搜索框也出现 B（可选：用自定义 mode 测搜索优化文案） |
| bilibili.com 评论回复 | 聚焦回复框出现；失焦消失 |
| github.com/new issue | 标题框 / 描述框 **切换焦点时 B 跟随** |
| ChatGPT | 工具栏 B，行为不变 |

---

## 6. 交付表

[delivery-tracker.csv](../project/delivery-tracker.csv) — **GEN-001～006**、**PD-004**。

---

## 7. 产品决策记录（2026-05-24，已确认）

| # | 问题 | 决策 |
|---|------|------|
| 7.1 | 非白名单站，无焦点时是否显示 B？ | **否**。 |
| 7.2 | 聚焦空框是否显示 B？ | **是**。 |
| 7.3 | 搜索框、单行 input 是否排除？ | **否**；与 textarea 同等对待（仍排除 password 等 §3.1）。搜索优化可作为 **自定义 mode** 或后续内置 preset 场景（如「GitHub 搜索语法」），不在 v2 工程里硬编码文案。 |

---

## Changelog

| 日期 | 变更 |
|------|------|
| 2026-05-24 | 初稿。 |
| 2026-05-24 | §7 确认：无焦点不显示；聚焦空框显示；搜索框与单行 input 纳入。 |
