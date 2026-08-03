# MILESTONE-02 — Web 主叙事与产品形态收敛

起床就能看懂的阶段说明。阶段 1（`fyp-01` / `cloudagent/fyp-dissertation-deliverables-8cdc` @ `068eb9c`）只读；本文件只描述阶段 2（`fyp-02`）。

## 一句话

**内核不变；主交付面收成「Web 审查台」；扩展降为同核延伸；系统级拦截写进论文未来形态，不实现。**

## 产品叙事（已定，勿再摇摆）

```
core（EN/ZH 检测 · 可见审查 · 可逆脱敏 · 评测证据链）
    │
    ├─★ Web review console  ← 本项目主交付 / HTTPS 演示面
    │     Landing → Review → Restore
    │
    ├─  Browser extension   ← 同核 before-Enter 延伸（成熟度低于 Web）
    │     PII detect→review→redact 为主；optimise 降权
    │
    └─  OS / mobile / desktop global intercept
          ← 论文 future form；本阶段 out of scope
```

## 本阶段做了什么

| 项 | 结果 |
|---|---|
| 分支 | 从 fyp-01 tip `068eb9c` 拉出 `cloudagent/fyp-02-web-primary-product-narrative-8cdc`；**不基于 main** |
| 论文 | Abstract / Aim / Objectives / Rationale / Architecture / UI / Implementation / Conclusions / Future work 统一为「Web 主、扩展延伸、全局未来」 |
| Web | 最小三视图壳：Landing + Review（强化提示与 Restore 导流）+ Restore 闭环 UI（原先仅有 API） |
| Extension | README + 选项页帮助文案改为 PII-first；optimise / BYOK 标为次要 |
| 文档 | 根 README、演示脚本、幻灯提纲与论文一致 |
| 评测 | Layer1 回归 + offline 数字与论文 Chapter 6 对齐（见下） |
| Git | 作者 Jacky；无 AI/Cursor co-author；**不开 PR 进 main** |

## 起床验收清单

- [ ] `git log -1 --oneline cloudagent/fyp-dissertation-deliverables-8cdc` 仍是 `068eb9c`（阶段 1 未被动）
- [ ] 当前工作在 `cloudagent/fyp-02-web-primary-product-narrative-8cdc`
- [ ] 打开 Web：先见 Landing；Review 可检测/脱敏；Restore 可用 mapping ID 还原
- [ ] README / 论文 / 演示脚本都说「Web 主、扩展延伸」
- [ ] `main` 未被本阶段提交改动

## 明确不做

- 不多页 SaaS 后台 / Gantt / 第二套同等成熟的扩展产品
- 不实现系统级 / 移动 / 桌面全局拦截
- 不 merge / 不 force-push `main`
- 不往 fyp-01 分支再提交

## 与阶段 1 的关系

阶段 1 交付：评测体系 + Layer1 改进 + 论文初稿 + `deliveries/` 骨架。  
阶段 2 在其上**收敛产品形态与主演示面**，评测数字沿用阶段 1 证据链，不重写评测方法论。
