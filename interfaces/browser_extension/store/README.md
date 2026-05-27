# Chrome Web Store / Edge Add-ons 上架材料

本目录为 **Beforenter 浏览器扩展** 上架清单与可复制文案，真源实现见 `../src/`、`../README.md` 与设计稿 `docs/designs/202605191400-*.md` 等。

## 建议执行顺序

| 步 | 缺口 | 产物 / 动作 | 状态 |
|----|------|-------------|------|
| 1 | Manifest 图标与展示名 | `icons/` + `src/manifest.json`（已去 `(MVP)`） | 已做占位 PNG，可换正式稿 |
| 2 | 隐私政策 URL | 发布 [privacy-policy.md](./privacy-policy.md) 到可公开 HTTPS（GitHub Pages / 仓库 raw 不推荐作长期 URL） | 草稿就绪 |
| 3 | 单一用途 + 权限说明 | [chrome-single-purpose.md](./chrome-single-purpose.md)、[chrome-host-permissions.md](./chrome-host-permissions.md) → 粘贴到 CWS「隐私」表单 | 草稿就绪 |
| 4 | 商店文案 | [listing-descriptions.md](./listing-descriptions.md) 中英摘要 + 详细说明 | 草稿就绪 |
| 5 | 截图与宣传图 | [assets-spec.md](./assets-spec.md) 按规格制图 | 待你本地截图 |
| 6 | 打包与自检 | [packaging-checklist.md](./packaging-checklist.md) → `beforenter-extension.zip` | 待执行 |
| 7 | 开发者账号与提交 | [Chrome 开发者控制台](https://chrome.google.com/webstore/devconsole) 上传 zip、填类目「Productivity」等 | 人工 |
| 8 | （可选）Edge | [edge-addons.md](./edge-addons.md) 同一 zip + Partner Center | 人工 |

## 快速链接

| 文档 | 用途 |
|------|------|
| [privacy-policy.md](./privacy-policy.md) | 商店「隐私政策」必填链接 |
| [chrome-single-purpose.md](./chrome-single-purpose.md) | CWS 单一用途声明 |
| [chrome-host-permissions.md](./chrome-host-permissions.md) | `<all_urls>` / 主机权限理由 |
| [listing-descriptions.md](./listing-descriptions.md) | 短描述、详细说明（中/英） |
| [assets-spec.md](./assets-spec.md) | 图标、截图、宣传图尺寸 |
| [packaging-checklist.md](./packaging-checklist.md) | zip 与加载解压 smoke test |
| [edge-addons.md](./edge-addons.md) | Edge 与 Chrome 差异 |

## 版本

与 `src/manifest.json` 的 `version` 字段一致提交（当前 **0.0.19**）。
