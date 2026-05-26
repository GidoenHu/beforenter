# 浏览器扩展：通用宿主 v2（广覆盖输入框 + 焦点跟随浮标）

> **日期**：2026-05-24  
> **性质**：产品方向与工程方案（**§7、§8 已确认**；**GEN-001～003、UNIV-001 已落地**，见 manifest、`generic-longtext.ts`、`long-text-detector.ts`）。  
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
**搜索框**同样可整理（如「按 GitHub 搜索语法优化关键词」）——属于合法场景，由用户在 **自定义 mode** 里自行配置 prompt，**不做内置 preset / 不列入开发计划**，见 §7.3。

---

## 2. 实现状态（真源）

| 模块 | 状态 |
|------|------|
| 注入 | **§8**：manifest 静态 `<all_urls>` + `all_frames: true`；ChatGPT `excludeMatches` |
| 交互 | focusin/out + pointerdown + selectionchange；单实例浮标 |
| 检测 | `isOptimizableEditable`；隐藏 textarea → 可见 CE |
| 定位 | 右上 + padding 储备 / 单行框外 |
| 待办 | closed shadow、站点解析适配（GEN-004/005）、FocusSession 抽模块（可选） |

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

### 3.3 浮标位置（统一 UI，已确认）

1. 相对 **当前聚焦控件的 `getBoundingClientRect()`**，锚在 **右上角**（框内右上，与站点文字区对齐，见下）。  
2. `position: fixed`，`scroll` / `resize` / 控件 `ResizeObserver` 时重算。  
3. **禁止**用「全页最大框」代替「当前焦点框」。  
4. 样式基线：`design-tokens` 的 **FLOATING_MARKER**（品牌圆 B）；尺寸与间距见 §3.3.1。

#### 3.3.1 视觉对齐（与输入框文字区一致）

目标：浮标看起来像在控件的 **padding 沟槽** 里，而不是贴在 border 外缘或压在字形上。

| 量 | 做法 |
|----|------|
| **水平/垂直偏移** | 读取宿主 `getComputedStyle(composer)` 的 `paddingTop`、`paddingRight`（逻辑方向用 `paddingBlockStart` / `paddingInlineEnd` 回退），再加统一 `gap`（如 4px）。锚点：`left = rect.right - paddingRight - size - gap`，`top = rect.top + paddingTop + gap`。 |
| **图标尺寸** | 默认 `FLOATING_MARKER_SIZE_PX`（32px）；若控件 `line-height` 与 `font-size` 可测且稳定，可将 **按钮高度钳在 `[24, 40]`** 并贴近 `line-height`（与 ChatGPT 工具栏量测思路一致，见 `toolbar-button-metrics.ts`），避免 B 比一行字高出一截。 |
| **与 Tier A 差异** | 白名单工具栏走「量测原生 send 钮」；Tier B 走「量测当前输入框排版」，不混用同一套魔法数。 |

实现归属：**GEN-003**（`fallback-anchor-marker.ts` 或抽 `floating-marker-layout.ts`）。

#### 3.3.2 长文换行时右上角被挡（已识别，v2 一并处理）

**现象**：浮标叠在可编辑区 **内容区** 上时，多行文本最后一行/右上角字符会被 B 遮住（试用反馈）。

**原则**：优先 **让文字躲开图标**，其次才接受 **框外浮标**；不在 v2 做「拖曳浮标」除非后续单独立项。

**推荐方案（按控件分档，实现时组合）**

| 档位 | 控件 | 策略 |
|------|------|------|
| **A. 预留沟槽（主方案）** | `textarea`、`contenteditable`、多行感强的框 | 挂载期间对 **当前聚焦控件** 临时增加右上 **padding 储备**（仅当现有 padding 不足以容纳 `size + gap` 时补足差额）。`unmount` 时恢复原 inline padding（用 `dataset` 记快照）。文字自然换行避开图标，不依赖站点 CSS。 |
| **B. 框外锚定（回退）** | padding 被 `!important` / 子元素撑满、或 A 导致布局异常 | 将 host 放在 **border-box 外** 右上：`top = rect.top - size - gap`（或 `rect.top + gap` 且 `translateY(-100%)`），`left` 仍贴 `rect.right - size - gap`。不占内容区，但可能贴近页眉/标签，需 viewport 钳制。 |
| **C. 单行 input / search** | `input` 单行 | 以 **框外右上（B）** 为主：单行无换行遮挡问题；若框很矮，优先 C 而非强行加大 padding。 |

**非目标（v2）**：改站点全局样式表、在 `contenteditable` 内插占位节点、用户手动拖浮标。

验收：GitHub Issue 描述框、论坛多行回复、翻译大框 — 聚焦且有长文时，**首行/末行右上角可读**；失焦后 padding 完全恢复。

### 3.4 技术注意

- Shadow DOM：预置站继续 `pierceShadow`；B 站/GitHub 手测（GEN-004）。  
- ChatGPT：`isDedicatedChatHost()` **早退**，仅走 toolbar（GEN-005）。  
- iframe：**`all_frames: true`** 已开；跨域 iframe 仍受浏览器隔离限制。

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
| 站点顶栏 **搜索框** | 聚焦搜索框也出现 B（搜索优化文案由用户 **自定义 mode** 配置） |
| bilibili.com 评论回复 | 聚焦回复框出现；失焦消失 |
| github.com/new issue | 标题框 / 描述框 **切换焦点时 B 跟随** |
| ChatGPT | 工具栏 B，行为不变 |

---

## 6. 交付表

[delivery-tracker.csv](../project/delivery-tracker.csv) — **UNIV-001**、**GEN-001～006**、**PD-004**。

---

## 8. 全网注入（2026-05-26，已确认）

| 项 | 决策 |
|----|------|
| 权限 | 安装时 **`host_permissions: ["<all_urls>"]`**（与 Grammarly 类扩展同类路径） |
| content_scripts | 单条 `generic-longtext.js`：`matches: <all_urls>`，`excludeMatches` ChatGPT，`all_frames: true` |
| 不再依赖 | 按域名预置注入、选项里再 `request` / 动态 `registerContentScripts` |
| 用户关闭 | `beforenter.genericHostEnabled === false` 暂停浮标；URL 黑名单仍生效 |
| Tier A | ChatGPT 仍仅 `chatgpt.js`；generic 脚本在 ChatGPT 域名被 exclude |

---

## 7. 产品决策记录（2026-05-24，已确认）

| # | 问题 | 决策 |
|---|------|------|
| 7.1 | 非白名单站，无焦点时是否显示 B？ | **否**。 |
| 7.2 | 聚焦空框是否显示 B？ | **是**。 |
| 7.3 | 搜索框、单行 input 是否排除？ | **否**；与 textarea 同等对待（仍排除 password 等 §3.1）。搜索优化等场景由用户 **自定义 mode** 配置，**不做内置 preset、不列入交付表**。 |
| 7.4 | 浮标在框内哪一角？ | **右上角**（§3.3）。 |
| 7.5 | 与文字/边框的视觉关系？ | 偏移对齐宿主 **padding**；尺寸可与 **line-height** 协调（§3.3.1）。 |
| 7.6 | 长文换行被图标挡住？ | v2 用 **padding 储备（主）+ 框外锚定（回退）+ 单行框外（§3.3.2）**，见 GEN-003。 |
| 8.1 | 全网是否靠预置域名才能用？ | **否**；静态 `<all_urls>` + all_frames（§8）。 |
| 8.2 | 安装权限 | 接受安装时授予所有网站（与同类产品一致）。 |

---

## Changelog

| 日期 | 变更 |
|------|------|
| 2026-05-24 | 初稿。 |
| 2026-05-24 | §7 确认：无焦点不显示；聚焦空框显示；搜索框与单行 input 纳入。 |
| 2026-05-26 | §3.3.1～3.3.2：右上对齐、防遮挡方案；§7.4～7.6；搜索场景仅自定义 mode，移除 preset 计划。 |
| 2026-05-26 | §8：manifest 静态全站注入 + all_frames；移除预置域名门闩。 |
