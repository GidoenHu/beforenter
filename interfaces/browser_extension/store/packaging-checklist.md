# Packaging & smoke test checklist

## Build

```bash
cd interfaces/browser_extension
npm install
python3 scripts/generate-icons.py   # if icons changed
npm run build
```

Output directory: **`dist/`** (must contain `manifest.json`, `icons/`, `background.js`, content scripts, `options.html`, etc.).

## Create upload zip

Zip **contents of `dist/`**, not the `dist` folder itself.

```bash
cd interfaces/browser_extension/dist
zip -r ../beforenter-extension-0.0.19.zip . -x "*.DS_Store"
```

Verify archive root lists `manifest.json` at top level (not `dist/manifest.json`).

```bash
unzip -l ../beforenter-extension-0.0.19.zip | head -20
```

## Unpacked load smoke test (Chrome)

1. `chrome://extensions` → Developer mode → **Load unpacked** → select `dist/`.
2. Confirm **no errors** on card; version **0.0.19**; name **Beforenter**; icons visible.
3. Pin toolbar icon → click → **options** opens.
4. **ChatGPT** tab: refresh page → toolbar **B** or fallback marker → panel opens → (optional) local optimize with API running.
5. **Generic site** (e.g. github.com new issue): focus textarea → **B** appears → blacklist / generic off in options works.
6. **BYOK:** save test endpoint → **Test connection** → optimize once.
7. **Reload extension** → refresh open tabs (avoid `Extension context invalidated`).
8. Re-zip from fresh `npm run build` before store upload.

## Pre-submit manifest sanity

- [ ] `manifest_version`: 3  
- [ ] `icons` 16 / 48 / 128 present under `icons/`  
- [ ] `version` bumped if releasing new package  
- [ ] Description language matches primary store locale  
- [ ] No dev-only files in zip (`*.map`, `node_modules`, `src/`, tests)

## Chrome Web Store upload

1. [Developer Dashboard](https://chrome.google.com/webstore/devconsole) → New item → upload zip.  
2. Privacy: link to hosted **privacy-policy.md**.  
3. Paste **single purpose** and **host permission** text from `store/chrome-*.md`.  
4. Declare: **Does not sell user data**; limited use if using Google API scopes (none beyond extension APIs).  
5. **Remote code:** No (all logic bundled).  
6. Submit for review; expect questions on `<all_urls>` — use `chrome-host-permissions.md`.

## Do not include

- `tocheck.txt` or other scratch files  
- `src/`, `node_modules/`, `.env`, API keys

## 与 monorepo 的关系

上架 zip **仅含 `dist/` 构建产物**（MV3 扩展）。仓库中的 `interfaces/web/`、`core/`、`prompts/` **不会**进入商店包；审核与用户安装后也**看不到**这些源码，除非你在商店描述里主动说明「可选本机完整服务」。
