# Microsoft Edge Add-ons (optional)

Edge accepts **the same Chromium MV3 zip** built for Chrome in most cases.

## Steps

1. [Microsoft Partner Center](https://partner.microsoft.com/dashboard) → Edge extensions.  
2. **Submit new extension** → upload the same `beforenter-extension-<version>.zip`.  
3. Reuse listing copy from [listing-descriptions.md](./listing-descriptions.md) (English primary).  
4. Privacy policy URL: same HTTPS page as Chrome.  
5. Permissions narrative: reuse [chrome-host-permissions.md](./chrome-host-permissions.md) (Edge review asks similar questions for broad host access).

## Differences vs Chrome

| Topic | Edge notes |
|-------|------------|
| Review time | Often similar; policies align with Chromium extension rules. |
| `host_permissions` | Same `<all_urls>` justification required. |
| Store branding | Separate dashboard; screenshots/icons re-uploaded. |
| Chrome-only APIs | This extension uses MV3 `storage`, `declarativeNetRequest`, `scripting` — supported on Edge. |
| Side-by-side install | Users may install both; separate `chrome.storage` profiles per browser. |

## Testing on Edge

`edge://extensions` → Developer mode → **Load unpacked** → `dist/` — run the same smoke tests as [packaging-checklist.md](./packaging-checklist.md).

No code fork required unless Edge review requests a narrower `matches` pattern (unlikely if generic host toggle/blacklist is documented).
