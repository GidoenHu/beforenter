# 浏览器扩展：自定义整理模式（customModes）选项页 UI 与 CRUD

> **日期**：2026-05-22  
> **目的**：将「仅 JSON 文本框」升级为**可理解的默认路径**（列表 + 表单 + 校验反馈），同时保留 JSON 供高级用户与备份迁移；**存储契约与校验真源不变**（仍用 `validateCustomModesArray` + `beforenter.customModes`）。  
> **关联**：[202605211800-browser-extension-remote-llm-byok-and-cloud.md](./202605211800-browser-extension-remote-llm-byok-and-cloud.md)（附录 A、阶段 3）、[202605201200-browser-extension-ui-toolbar-config-ddd.md](./202605201200-browser-extension-ui-toolbar-config-ddd.md)（选项页边界）

---

## 1. 背景与问题

当前选项页以**单块 JSON** 为唯一编辑面，导致：

- 无结构、无字段级说明，新用户**无从下手**；
- 已配置内容缺乏**列表化呈现**，心理模型弱；
- 错误集中在「保存时一句报错」，**难以定位到行/字段**。

本稿定义**选项页内**的交互与实现拆分，不改变 background / 浮层 / `custom-mode.ts` 校验规则。

---

## 2. 目标与非目标

### 2.1 目标

| ID | 描述 |
|----|------|
| G1 | **默认路径**：用户通过「列表 + 添加/编辑/删除/复制 + 表单」完成 CRUD，**无需手写 JSON**。 |
| G2 | **可见**：打开选项页即可看到当前已配置的条数与每条摘要（label、id、temperature）。 |
| G3 | **可理解**：在编辑界面就地解释各字段含义，以及**允许的占位符**（与附录 A 一致）。 |
| G4 | **单一校验真源**：持久化前仍调用 `validateCustomModesArray`（与浮层、BYOK 路径一致）。 |
| G5 | **高级不丢**：保留 JSON 编辑 +「应用到列表」+ 导入/导出文件。 |

### 2.2 非目标（本稿不承诺）

- 不做独立弹窗页路由（仍为单页 `options.html`）。
- 不做云端同步、多设备合并。
- 不做拖拽排序（以 **上移 / 下移** 满足顺序诉求，避免引入 DnD 依赖）。

---

## 3. 信息架构

```
自定义整理模式（BYOK）
├── 简短说明（1 段 muted：本机仅内置 id、BYOK 才用模板等）
├── 统计行：已配置 N 条（最多 32）
├── [添加模式] [载入示例]
├── 列表区（卡片；空状态文案 + 引导按钮）
├── <details> 高级：JSON 源码
│     ├── textarea（等宽）
│     └── [将 JSON 应用到列表]（解析 + 全量校验 + 覆盖内存 draft）
├── [导出到文件] [从文件导入]
└── （页面底部既有）总「保存」——写入 storage 含 customModes
```

**与总「保存」的关系**：列表/表单/JSON 仅修改**内存中的 draft**；只有用户点击总「保存」且全表校验通过时，才 `chrome.storage.local.set`（与其它选项字段同一事务）。

---

## 4. 领域对象与数据流

### 4.1 数据模型

与附录 A 一致，运行时结构为 `CustomOptimizeMode[]`（见 `src/presets/custom-mode.ts`）。

### 4.2 内存 draft（单一真源）

- 选项页脚本内维护 `draftCustomModes: CustomOptimizeMode[]`。  
- **任何**列表增删改、编辑对话框确认、「载入示例」「从 JSON 应用」「从文件导入」均先更新 `draft`，再 `renderList()` + `syncJsonTextarea()`。  
- **总保存**：`validateCustomModesArray(draftCustomModes)` → `ok` 则写入 `STORAGE_KEYS.customModes`；`fail` 则在 `#status` 展示错误（与现有一致），**不**清空用户已编辑的 draft。

### 4.3 与「高级 JSON」的冲突策略

- JSON 区展示为 `JSON.stringify(draft, null, 2)` 的派生视图；用户改 JSON 后必须点 **「将 JSON 应用到列表」** 才回写 draft（避免 textarea 每次 keypress 解析）。  
- 若「应用」失败：draft 不变，`#status` 报错。

---

## 5. CRUD 行为规格

### 5.1 列表项（卡片）

每条展示至少：

- **label**（主标题）  
- **id**、`temperature`（副文案，无 temperature 则省略或显示「默认」）  
- 操作按钮：**编辑**、**删除**、**复制**、**上移**、**下移**

**空状态**：无条目时展示说明 + 「添加模式」「载入示例」重复入口（与顶部按钮一致即可）。

### 5.2 添加

打开编辑对话框，`editingIndex = null`（新增模式），表单项为默认值（见 §7 默认模板）。

### 5.3 编辑

`editingIndex = 0..length-1`，表单回填该条。

### 5.4 删除

`confirm` 二次确认后从 draft 删除；若长度为 0 进入空状态。

### 5.5 复制

在 draft 末尾追加副本：`id` 在合法前提下改为 `${原id}_copy`；若冲突则顺次 `_copy2`…或在对话框内提示用户改 id（实现任选其一，**必须**保证最终 `validateCustomModesArray` 可通过）。

### 5.6 顺序（上移 / 下移）

交换相邻元素；**顺序即 BYOK 多 mode 时的用户选择顺序语义**（与浮层 chip 选择顺序一致的设计取向；若将来浮层支持拖拽，选项页顺序仍代表「默认记忆外的唯一全序编辑点」——当前浮层未强制与选项页顺序同步，本稿不扩展该同步，仅提供编辑能力）。

---

## 6. 编辑对话框（表单字段）

使用原生 `<dialog>`（Chrome 目标版本已支持），字段与校验对齐 `custom-mode.ts`：

| 字段 | 控件 | 说明文案（建议就地展示） |
|------|------|-------------------------|
| id | 单行文本 | 小写字母开头，2～32 字符，仅 `[a-z0-9_]`；与内置 id 同名则**覆盖内置**（浮层 chip 会标注）。 |
| label | 单行文本 | 浮层与列表展示名；1～64 字符。 |
| temperature | `number` 或空 | 空表示不写该字段（使用拼接逻辑默认）；0～2。 |
| description | 可空多行 | 可选；≤256 字符（当前校验器限制）。 |
| systemTemplate | 大文本 | 填入 OpenAI 请求的 **system** 消息片段模板。 |
| userTemplate | 大文本 | 填入 **user** 消息片段模板。 |

**占位符工具条**（两模板框共用或分开展示均可）：

- 三个按钮插入：`${text}`、`${context}`、`${mode_instructions}`  
- 旁注：**仅允许**以上三种占位符名称（与校验器一致）。

**对话框动作**：

- **取消**：关闭且不写 draft。  
- **保存到列表**：组装临时对象写入 draft（新增 append / 编辑 replace），对整个 draft 执行 `validateCustomModesArray`；失败则在对话框内展示 `error` 字符串，不关对话框；成功则关对话框并刷新列表与 JSON 区。

---

## 7. 默认与示例内容

### 7.1 新增默认模板（代码常量）

新建一条时预填合法模板，降低空白恐惧，例如：

- `systemTemplate`：含 `${mode_instructions}` 与 `${text}` 的简短说明角色句。  
- `userTemplate`：`${text}`。

`id` / `label` 预填占位字符串（如 `my_mode` / `我的模式`），用户可改；保存前必须通过 id 正则与重复检查。

### 7.2 「载入示例」

用一份**固定、已校验**的 `CustomOptimizeMode[]`（1 条即可）整体**替换**当前 draft，并提示「未写入扩展存储，需点总保存」。若需避免误触覆盖，可实现为 `confirm`（可选，产品取舍；**本实现采用 confirm**）。

---

## 8. 导入 / 导出（与现有一致）

- **导出**：对当前 draft `validateCustomModesArray` 通过后下载 JSON。  
- **导入**：读文件 → 校验通过则 **替换 draft** 并刷新列表与 JSON 区；提示需总保存。

---

## 9. 实现映射（仓库路径）

| 职责 | 路径 |
|------|------|
| 本设计稿 | `docs/designs/202605221200-browser-extension-custom-modes-options-ui.md` |
| 选项页结构 | `interfaces/browser_extension/src/options/options.html` |
| 总保存与其它选项逻辑 | `interfaces/browser_extension/src/options/options.ts` |
| customModes UI + draft + 列表/对话框逻辑 | `interfaces/browser_extension/src/options/custom-modes-ui.ts`（新建） |
| Schema / 校验真源 | `interfaces/browser_extension/src/presets/custom-mode.ts`（不改规则，仅消费） |

构建：`options.ts` 作为 entry 已由 esbuild 打包，`custom-modes-ui.ts` 作为其依赖一并打入 `dist/options.js`，**无需**改 `build.mjs`。

---

## 10. 分阶段验收（本迭代范围）

| 阶段 | 内容 | 验收 |
|------|------|------|
| **M1** | 列表 + 空状态 + 添加/编辑/删除 + 对话框表单 + 占位符插入 + 总保存走 draft | 无 JSON 也能完成增删改；非法 id/占位符在对话框或 status 可见错误 |
| **M2** | 复制 + 上移/下移 + 载入示例 + 高级 JSON「应用到列表」 | 顺序可调；JSON 与列表双向一致（应用后） |
| M3（后续） | 拖拽排序、从内置 preset 派生 | 可选 |
| M4（后续） | 单条字段级 async 校验提示优化 | 可选 |

**本迭代交付**：完成 **M1 + M2**。

---

## 11. Changelog

| 日期 | 变更 |
|------|------|
| 2026-05-22 | **M1+M2 已实现**：列表、空状态、`<dialog>` 编辑、复制、上移/下移、载入示例、高级 JSON「应用到列表」、导入/导出；总保存仍走 `validateCustomModesArray`。代码：`options.html`、`options.ts`、`custom-modes-ui.ts`。 |
| 2026-05-22 | 初稿：选项页 customModes 可视化 CRUD、draft 数据流、实现路径与 M1/M2 验收。 |

---

## 12. 关联文档修订

- **211800**：阶段 3「实现状态」增加指向本文（选项页 UX 细化）。  
- **201200**：§6 或 Changelog 增加「customModes 选项页：列表 + 对话框 + 高级 JSON」一句。
