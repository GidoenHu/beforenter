# Store assets specification

## Already in repo

| Asset | Path | Notes |
|-------|------|--------|
| Extension icon (manifest) | `icons/icon-{16,32,48,128}.png` | Teal **B** placeholder; replace before marketing launch if desired |
| SVG source | `icons/icon.svg` | Export final PNGs at exact pixel sizes |

## Chrome Web Store — required / common

| Asset | Size | Format | Content ideas |
|-------|------|--------|----------------|
| **Store icon** | **128×128** | PNG (no alpha issues on some UIs) | Same as `icon-128.png` |
| **Screenshot** | **1280×800** or **640×400** | PNG/JPEG | At least **1**, recommend **3–5** |
| Small promo tile | 440×280 | PNG | Optional |
| Marquee promo | 1400×560 | PNG | Optional |
| Large promo | 920×680 | PNG | Optional |

### Screenshot storyboard (recommended shots)

1. **ChatGPT toolbar** — composer with **B** in native toolbar row; caption: “Integrated on ChatGPT”.
2. **Generic site** — forum or GitHub issue textarea with focus **B** (top-right); caption: “Works on editable fields you focus”.
3. **Optimize panel** — mode chips + “Start” visible (blur any private text).
4. **Options — Local** — API base URL field; caption: “Local API on your machine”.
5. **Options — BYOK** — endpoint list + “Test connection”; caption: “Your keys stay in the browser”.

Use light and dark page themes if possible; avoid real API keys in pixels.

## Edge Add-ons

Generally accepts the same **128×128** icon and similar screenshots; see [edge-addons.md](./edge-addons.md).

## Localization

- Chrome: add **English (United States)** first; duplicate listing fields for **Chinese (Simplified)** if you want `listing-descriptions.md` 中文 block live.
- Screenshots can stay English UI with bilingual caption in description, or capture Chinese options page.

## Checklist before upload

- [ ] 128×128 icon crisp at 1:1 zoom  
- [ ] No “(MVP)” in any image text  
- [ ] Screenshots match **current** version UI (v0.0.19)  
- [ ] Privacy policy URL live and matches `privacy-policy.md`
