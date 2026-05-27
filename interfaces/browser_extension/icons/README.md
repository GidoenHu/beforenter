# Extension icons

| 文件 | 用途 |
|------|------|
| `icon.svg` | 设计源文件（品牌色 `#0f766e` / `#ecfdf5`，与 `src/ui/design-tokens.ts` 一致） |
| `icon-{16,32,48,128}.png` | Manifest 与 Chrome 工具栏；由 `scripts/generate-icons.py` 生成 |

重新生成：

```bash
cd interfaces/browser_extension
python3 scripts/generate-icons.py
npm run build
```

上架前可用矢量稿替换 PNG；尺寸须保留 16 / 32 / 48 / 128。
