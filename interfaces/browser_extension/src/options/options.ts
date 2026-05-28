import {
  DEFAULT_ACTIVE_PROFILE,
  DEFAULT_API_BASE,
  STORAGE_KEYS,
  type ActiveProfile,
} from "../config/extension-config";
import { unregisterLegacyGenericContentScript } from "../background/sync-generic-script";
import {
  migrateLegacyByokToEndpoints,
  validateByokEndpointsArray,
} from "../presets/byok-endpoint";
import { validateCustomModesArray } from "../presets/custom-mode";
import {
  initByokEndpointsSection,
  loadByokEndpointsFromChrome,
} from "./byok-endpoints-ui";
import { initCustomModesSection } from "./custom-modes-ui";
import { OPTIONS_HELP_COPY } from "./options-help-copy";
import { wireOptionsHelpTips } from "../ui/help-tip";

function $(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`missing #${id}`);
  return el;
}

function setStatus(text: string, ok?: boolean): void {
  const s = $("status");
  s.textContent = text;
  (s as HTMLElement).style.color =
    ok === true
      ? "var(--bn-status-ok, #0f766e)"
      : ok === false
        ? "var(--bn-status-err, #b91c1c)"
        : "inherit";
}

const customModesSection = initCustomModesSection({ setStatus });
const byokSection = initByokEndpointsSection({ setStatus });

function parseBlacklistTextarea(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
}

async function requestOrigins(origins: string[]): Promise<boolean> {
  for (const originPat of origins) {
    const has = await chrome.permissions.contains({ origins: [originPat] });
    if (has) continue;
    const ok = await new Promise<boolean>((resolve) => {
      chrome.permissions.request({ origins: [originPat] }, (g) => resolve(g === true));
    });
    if (!ok) return false;
  }
  return true;
}

async function load(): Promise<void> {
  await migrateLegacyByokToEndpoints();

  const items = await chrome.storage.local.get([
    STORAGE_KEYS.activeProfile,
    STORAGE_KEYS.localApiBaseUrl,
    STORAGE_KEYS.apiBaseUrl,
    STORAGE_KEYS.genericHostEnabled,
    STORAGE_KEYS.genericHostBlacklist,
    STORAGE_KEYS.customModes,
  ]);

  const profile = (items[STORAGE_KEYS.activeProfile] as ActiveProfile | undefined) ||
    DEFAULT_ACTIVE_PROFILE;
  for (const r of Array.from(document.querySelectorAll<HTMLInputElement>('input[name="profile"]'))) {
    r.checked = r.value === profile;
  }

  const localBase =
    (typeof items[STORAGE_KEYS.localApiBaseUrl] === "string" &&
      (items[STORAGE_KEYS.localApiBaseUrl] as string)) ||
    (typeof items[STORAGE_KEYS.apiBaseUrl] === "string" && (items[STORAGE_KEYS.apiBaseUrl] as string)) ||
    DEFAULT_API_BASE;
  ($("localBase") as HTMLInputElement).value = localBase;

  ($("genericOn") as HTMLInputElement).checked =
    items[STORAGE_KEYS.genericHostEnabled] !== false;

  const bl = items[STORAGE_KEYS.genericHostBlacklist];
  const lines = Array.isArray(bl) && bl.every((x) => typeof x === "string") ? (bl as string[]) : [];
  ($("blacklist") as HTMLTextAreaElement).value = lines.join("\n");

  customModesSection.loadFromStorageRaw(items[STORAGE_KEYS.customModes]);

  const { endpoints, activeId } = await loadByokEndpointsFromChrome();
  byokSection.loadFromStorage(endpoints, activeId);
}

$("save").addEventListener("click", () => {
  void (async () => {
    const profile = (
      document.querySelector<HTMLInputElement>('input[name="profile"]:checked') || {
        value: DEFAULT_ACTIVE_PROFILE,
      }
    ).value as ActiveProfile;

    const localBase = ($("localBase") as HTMLInputElement).value.trim() || DEFAULT_API_BASE;
    if (!/^https?:\/\//i.test(localBase)) {
      setStatus("本机 API 根地址必须以 http:// 或 https:// 开头。", false);
      return;
    }

    const genericOn = ($("genericOn") as HTMLInputElement).checked;

    const customVal = validateCustomModesArray(customModesSection.getDraft());
    if (!customVal.ok) {
      setStatus(`自定义 modes：${customVal.error}`, false);
      return;
    }

    const byokDraft = byokSection.getDraft();
    const byokVal = validateByokEndpointsArray(byokDraft);
    if (!byokVal.ok) {
      setStatus(`BYOK 连接：${byokVal.error}`, false);
      return;
    }

    let activeEndpointId = byokSection.getActiveId();
    if (!activeEndpointId || !byokVal.endpoints.some((e) => e.id === activeEndpointId)) {
      activeEndpointId = byokVal.endpoints[0]?.id ?? "";
    }

    if (profile === "byok" && byokVal.endpoints.length > 0) {
      const origins = byokSection.collectPermissionsOrigins();
      const ok = await requestOrigins(origins);
      if (!ok) {
        setStatus("已取消保存：需要各 BYOK 端点的主机权限。", false);
        return;
      }
    }

    await chrome.storage.local.set({
      [STORAGE_KEYS.activeProfile]: profile === "byok" ? "byok" : "local",
      [STORAGE_KEYS.localApiBaseUrl]: localBase.replace(/\/+$/, ""),
      [STORAGE_KEYS.genericHostEnabled]: genericOn,
      [STORAGE_KEYS.genericHostBlacklist]: parseBlacklistTextarea(
        ($("blacklist") as HTMLTextAreaElement).value
      ),
      [STORAGE_KEYS.customModes]: customVal.modes,
      [STORAGE_KEYS.byokEndpoints]: byokVal.endpoints,
      [STORAGE_KEYS.byokActiveEndpointId]: activeEndpointId,
    });

    await unregisterLegacyGenericContentScript();
    await load();
    setStatus("已保存。若刚改过 BYOK 或浮标开关，请刷新正在浏览的页面。", true);
  })();
});

wireOptionsHelpTips(OPTIONS_HELP_COPY);

void load().catch((e) => setStatus(String(e), false));
