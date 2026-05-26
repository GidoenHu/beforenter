# 多 Agent 并行开发与 Git：分支、`worktree`、与 Cursor 实践

> **日期**：2026-05-23  
> **目的**：澄清 **分支** 与 **`git worktree`** 在 Git 里都是**实体机制**（非抽象口号）；说明在 **Cursor** 下如何并行、如何查看各分支修改；并汇总「任务粒度 + 文件范围强约束 + 编排」的可复用工作流。  
> **读者**：单人 + 多 Agent；也适用于小团队。

---

## 1. 分支（branch）是什么——实体，不是模糊概念

在 Git 里，**分支**是一个 **指向某次提交的「可移动指针」**（实现上是指向 commit 的 ref，如 `refs/heads/feat/foo`）。

- 你在某分支上**改文件**，改的是**当前工作目录里的那份工作区文件**；  
- **`git commit`** 后，该分支指针移到新提交上。  
- **同一时刻**，在一个**工作目录**里通常只能 **checkout 一个分支**（切换分支会换工作区内容）。

所以：**「多分支同时改同一目录」**在经典单工作区模型下是**做不到的**——切换分支会覆盖工作区文件。要并行改两条线，需要 **多条工作区** 或 **多台克隆**，见 §3。

---

## 2. `git worktree` 是什么——Git 内置的「多工作目录」

**`git worktree`** 是 Git 自带的子命令：在**同一个仓库对象库**（`.git` 里的 object database）上，再挂出**一个或多个额外的工作目录**。

每个 worktree：

- 磁盘上是一个**真实文件夹**（例如 `../beforenter-wt-feature-a`）；  
- 可以 **checkout 不同分支**；  
- **共享**同一套提交历史与对象存储（不是 `git clone` 出第二份完整 `.git` 的笨重拷贝，但磁盘上仍多一个目录）。

常用命令示例（在仓库根执行，路径仅作示意）：

```bash
# 从当前仓库新增一个 worktree，检出分支 feat/ui（分支须已存在或加 -b 创建）
git worktree add ../beforenter-wt-feat-ui feat/ui

# 列出所有 worktree
git worktree list

# 用完后移除（先关闭在该目录打开的编辑器）
git worktree remove ../beforenter-wt-feat-ui
```

官方文档概念：**Secondary working trees**（附加工作树）。

---

## 3. 在「一个 IDE」里多 Agent、多分支同时改——现实是怎样的？

### 3.1 Cursor / VS Code 与「一个窗口 = 一个根文件夹」

常见模型是：**一个 Cursor 窗口**打开 **一个文件夹**（一个 worktree 路径就是一个文件夹）。

- 要在**不同分支上同时**改代码，通常做法是：  
  - **多个 Cursor 窗口**，每个窗口 **File → Open Folder** 打开**不同的 worktree 目录**；  
  - 每个窗口里开一个 Agent 会话（或 Composer），各自在自己的分支上工作。

**不是**在同一个窗口里「魔法地」让两个 Agent 各改各分支——除非产品显式支持多根工作区且你清楚自己在操作哪一侧（多根也容易晕）。

### 3.2 和你之前理解的差别

- **「worktree」不是抽象进度概念**，而是 **`git worktree` 命令所管理的、磁盘上的第二个（第三个…）项目目录** + 对应检出分支。  
- **「并行开发」**在 Git 层面 = **多个 worktree（或多个 clone）各自 checkout 不同分支**。

---

## 4. 怎么查看「不同分支下的修改」？

分几层说：

### 4.1 在当前 worktree 里：我还没提交，改了啥？

```bash
git status
git diff
```

### 4.2 当前分支相对 `main` 多了啥提交、改了啥文件？

```bash
git log main..HEAD --oneline
git diff main...HEAD
```

### 4.3 **两个分支之间**（不切换分支）直接比

在**任一** worktree 里都可以（因为共享对象库）：

```bash
git diff main..feat/ui
git diff main...feat/ui   # 三点：常用于看「从分叉点起 feat/ui 的变更」
```

### 4.4 在 IDE 里

- 打开 **对应 worktree 的窗口** → 左侧 Source Control 看的是**该目录当前分支**的 diff。  
- 要对比另一分支：用 **Git Graph / Compare** 类扩展，或终端 `git diff` / `git merge-base` 组合。

---

## 5. 与「多 Agent 并行」配套的工作流（可复用）

本节汇总多轮讨论中的共识，便于迁移到其他项目。

### 5.1 强约束指什么

- **任务粒度**：一条任务一个可验收目标。  
- **文件范围**：明确 **允许修改的路径（glob/目录）** 与 **禁止触碰的路径**；子 Agent 的说明里**第一段就贴范围**。  
- **突破范围**：必须先输出「申请：拟改 `path`，理由…」，由**人**或**编排角色**批准后再改（避免静默越界）。

### 5.2 为什么 Cursor 里没有「内置中央控制 Agent」

多会话之间**没有**产品级的共享任务总线与锁；**中央控制**要靠：

1. **物化到仓库**：任务表（如 CSV）、`TASK-xxx.md`、handoff 模板；  
2. **Git 隔离**：分支 + `worktree`，减少同文件并行编辑；  
3. **轻量「编排」会话**：偶发开一个 Chat，只产出**子任务 brief + 分支名 + 允许路径**，你复制到各子会话——不必全程盯实现细节。

### 5.3 推荐并行度

- **2～3 条文件边界清晰**的线并行，往往优于「很多会话抢同一文件」。  
- **合并顺序**写进任务包（谁先合进 `main`、谁要 rebase/merge main）。

### 5.4 与本仓库的衔接

- 交付行项：`docs/project/delivery-tracker.csv` + `docs/project/README.md`。  
- 体验与拆分方向：`docs/designs/202605231100-browser-extension-premium-ux-adapters-and-core-journey.md`。

---

## 6. 可选下一步（落到仓库）

- 增加 `docs/meta/parallel-agent-handoff.template.md`：子 Agent 开工必贴块（分支、允许路径、禁止路径、验收链接）。  
- 在 `delivery-tracker.csv` 增加 **`允许路径`**（或 `scope`）列，与 handoff 模板一致。  
- 在 `.cursor/rules` 中为特定目录加「默认不跨目录修改」提醒（仍服从每次任务中更细的 scope）。

---

## 7. Changelog

| 日期 | 变更 |
|------|------|
| 2026-05-23 | 初稿：分支与 worktree 实体说明、Cursor 多窗口实践、`git diff` 查看方式、多 Agent 工作流汇总。 |
