# 项目交付与任务跟踪（MVP-B 扩展等）

本目录用于把散落在 `docs/designs/` 各稿里的**进度与下一步**抽成一张表，便于一览、排序和给非技术读者看（如在 GitHub 网页上打开 CSV）。

---

## 1. 主文件

| 文件 | 用途 |
|------|------|
| [delivery-tracker.csv](./delivery-tracker.csv) | **主表**：在 GitHub / VS Code / Excel 中打开；UTF-8 编码。 |

### 1.1 列说明

| 列名 | 含义 |
|------|------|
| `编号` | 稳定 id（如 `UX-001`），便于在 PR、聊天里引用。 |
| `主线` | `调性与视觉` \| `适配与图标` \| `产品与场景` \| `通用宿主` \| `BYOK配置` \| `整理模式` \| `工程管理`。 |
| `标题` | 可执行的一条任务或交付物。 |
| `状态` | 建议取值：`未开始` \| `进行中` \| `阻塞` \| `完成`。 |
| `优先级` | `P0`（马上）～`P3`（可排后）。 |
| `负责人` | 人名或 `待定`。 |
| `关联文档或路径` | L2 设计稿路径或代码目录，避免孤儿任务。 |
| `备注` | 验收提示、依赖说明。 |
| `更新日期` | `YYYY-MM-DD`，状态变更时随手改。 |

**并行开发与多 Agent（Git `worktree`、分支、Cursor 多窗口）**：[202605231200-parallel-agents-git-worktrees-and-handoff.md](../meta/202605231200-parallel-agents-git-worktrees-and-handoff.md)。

---

## 2. 与产品方向文档的关系

方向、原则与讨论见：

- [202605231100-browser-extension-premium-ux-adapters-and-core-journey.md](../designs/202605231100-browser-extension-premium-ux-adapters-and-core-journey.md)（调性、适配、核心动线）

**约定**：大方向写在 231100；**拆出来的具体活**写在 `delivery-tracker.csv`，并在 `关联文档` 列链回对应稿。

---

## 3. 维护习惯（简短）

1. 开工某条：把 `状态` 改为 `进行中`，更新 `更新日期`。  
2. 做完：改为 `完成`，并在关联 L2 稿里补一句「实现状态」或 Changelog（避免表与文档打架）。  
3. 新增主线任务：追加一行，**不要**随意改旧 `编号`，便于历史 PR 检索。

---

## Changelog

| 日期 | 变更 |
|------|------|
| 2026-05-23 | 初建 `delivery-tracker.csv` 与本 README；与 231100 方向稿挂钩；链至 `docs/meta/202605231200` 并行开发笔记。 |
| 2026-05-26 | 新增主线 `BYOK配置`（多套 endpoint）、`整理模式`（浮层单选）；按 P0 优先重排表内顺序。 |
