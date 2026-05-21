import {
  DEFAULT_API_BASE,
  STORAGE_KEYS,
  type ActiveProfile,
} from "../config/extension-config";
import { syncGenericLongtextContentScript } from "../background/sync-generic-script";
import { validateCustomModesArray } from "../presets/custom-mode";

let pendingClearByokKey = false;

function $(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`missing #${id}`);
  return el;
}

function setStatus(text: string, ok?: boolean): void {
  const s = $("status");
  s.textContent = text;
  (s as HTMLElement).style.color =
    ok === true ? "#0f766e" : ok === false ? "#b91c1c" : "inherit";
}

function parseBlacklistTextarea(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
}

async function load(): Promise<void> {
  const items = await chrome.storage.local.get([
    STORAGE_KEYS.activeProfile,
    STORAGE_KEYS.localApiBaseUrl,
    STORAGE_KEYS.apiBaseUrl,
    STORAGE_KEYS.byokBaseUrl,
    STORAGE_KEYS.byokModel,
    STORAGE_KEYS.genericHostEnabled,
    STORAGE_KEYS.genericHostBlacklist,
    STORAGE_KEYS.customModes,
  ]);

  const profile = (items[STORAGE_KEYS.activeProfile] as ActiveProfile | undefined) || "local";
  for (const r of Array.from(document.querySelectorAll<HTMLInputElement>('input[name="profile"]'))) {
    r.checked = r.value === profile;
  }

  const localBase =
    (typeof items[STORAGE_KEYS.localApiBaseUrl] === "string" &&
      (items[STORAGE_KEYS.localApiBaseUrl] as string)) ||
    (typeof items[STORAGE_KEYS.apiBaseUrl] === "string" && (items[STORAGE_KEYS.apiBaseUrl] as string)) ||
    DEFAULT_API_BASE;
  ( $("localBase") as HTMLInputElement).value = localBase;

  ( $("byokBase") as HTMLInputElement).value =
    typeof items[STORAGE_KEYS.byokBaseUrl] === "string"
      ? (items[STORAGE_KEYS.byokBaseUrl] as string)
      : "";
  ( $("byokModel") as HTMLInputElement).value =
    typeof items[STORAGE_KEYS.byokModel] === "string"
      ? (items[STORAGE_KEYS.byokModel] as string)
      : "";
  ( $("byokKey") as HTMLInputElement).value = "";

  ( $("genericOn") as HTMLInputElement).checked =
    items[STORAGE_KEYS.genericHostEnabled] === true;

  const bl = items[STORAGE_KEYS.genericHostBlacklist];
  const lines = Array.isArray(bl) && bl.every((x) => typeof x === "string") ? (bl as string[]) : [];
  ( $("blacklist") as HTMLTextAreaElement).value = lines.join("\n");

  const cmRaw = items[STORAGE_KEYS.customModes];
  const cmTa = $("customModes") as HTMLTextAreaElement;
  if (cmRaw === undefined || cmRaw === null) {
    cmTa.value = "[]";
  } else {
    const v = validateCustomModesArray(cmRaw);
    cmTa.value = v.ok ? JSON.stringify(v.modes, null, 2) : "[]";
  }
}

async function requestByokOriginIfNeeded(baseUrl: string): Promise<boolean> {
  const trimmed = baseUrl.trim();
  if (!trimmed) return true;
  let u: URL;
  try {
    u = new URL(trimmed);
  } catch {
    setStatus("BYOK Base URL 无效。", false);
    return false;
  }
  const originPat = `${u.origin}/*`;
  const has = await chrome.permissions.contains({ origins: [originPat] });
  if (has) return true;
  return new Promise((resolve) => {
    chrome.permissions.request({ origins: [originPat] }, (granted) => {
      resolve(granted === true);
    });
  });
}

$("clearByokKey").addEventListener("click", () => {
  pendingClearByokKey = true;
  ( $("byokKey") as HTMLInputElement).value = "";
  setStatus("已标记：下次点「保存」将清除已存储的 BYOK 密钥。", true);
});

$("save").addEventListener("click", () => {
  void (async () => {
    const profile = (
      document.querySelector<HTMLInputElement>('input[name="profile"]:checked') || {
        value: "local",
      }
    ).value as ActiveProfile;

    const localBase = ( $("localBase") as HTMLInputElement).value.trim() || DEFAULT_API_BASE;
    if (!/^https?:\/\//i.test(localBase)) {
      setStatus("本机 API 根地址必须以 http:// 或 https:// 开头。", false);
      return;
    }

    const byokBase = ( $("byokBase") as HTMLInputElement).value.trim().replace(/\/+$/, "");
    const byokModel = ( $("byokModel") as HTMLInputElement).value.trim();
    const byokKeyInput = ( $("byokKey") as HTMLInputElement).value;

    let genericDenied = false;
    let genericOn = ( $("genericOn") as HTMLInputElement).checked;
    if (genericOn) {
      const okAll = await new Promise<boolean>((resolve) => {
        chrome.permissions.request({ origins: ["<all_urls>"] }, (g) => resolve(g === true));
      });
      if (!okAll) {
        genericDenied = true;
        genericOn = false;
        ( $("genericOn") as HTMLInputElement).checked = false;
      }
    }

    if (profile === "byok" && byokBase) {
      const ok = await requestByokOriginIfNeeded(byokBase);
      if (!ok) {
        setStatus("已取消保存：需要 BYOK 端点的主机权限。", false);
        return;
      }
    }

    let customParsed: unknown;
    try {
      customParsed = JSON.parse(( $("customModes") as HTMLTextAreaElement).value);
    } catch {
      setStatus("自定义 modes：JSON 解析失败。", false);
      return;
    }
    const customVal = validateCustomModesArray(customParsed);
    if (!customVal.ok) {
      setStatus(`自定义 modes：${customVal.error}`, false);
      return;
    }

    const payload: Record<string, unknown> = {
      [STORAGE_KEYS.activeProfile]: profile === "byok" ? "byok" : "local",
      [STORAGE_KEYS.localApiBaseUrl]: localBase.replace(/\/+$/, ""),
      [STORAGE_KEYS.byokBaseUrl]: byokBase,
      [STORAGE_KEYS.byokModel]: byokModel,
      [STORAGE_KEYS.genericHostEnabled]: genericOn,
      [STORAGE_KEYS.genericHostBlacklist]: parseBlacklistTextarea(
        ( $("blacklist") as HTMLTextAreaElement).value
      ),
      [STORAGE_KEYS.customModes]: customVal.modes,
    };

    if (pendingClearByokKey) {
      payload[STORAGE_KEYS.byokApiKey] = "";
      pendingClearByokKey = false;
    } else if (byokKeyInput.trim().length > 0) {
      payload[STORAGE_KEYS.byokApiKey] = byokKeyInput.trim();
    }

    await chrome.storage.local.set(payload);
    await syncGenericLongtextContentScript();
    await load();
    if (genericDenied) {
      setStatus("未授予「所有网站」主机权限：已关闭通用宿主；其余已保存。", false);
    } else {
      setStatus("已保存。", true);
    }
  })();
});

$("exportCustomModes").addEventListener("click", () => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(( $("customModes") as HTMLTextAreaElement).value);
  } catch {
    setStatus("导出前请先修正 JSON。", false);
    return;
  }
  const v = validateCustomModesArray(parsed);
  if (!v.ok) {
    setStatus(`导出前校验失败：${v.error}`, false);
    return;
  }
  const blob = new Blob([JSON.stringify(v.modes, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "beforenter-custom-modes.json";
  a.click();
  URL.revokeObjectURL(a.href);
  setStatus("已生成下载。", true);
});

const importFile = $("importCustomModesFile") as HTMLInputElement;
$("importCustomModesPick").addEventListener("click", () => {
  importFile.value = "";
  importFile.click();
});
importFile.addEventListener("change", () => {
  const f = importFile.files?.[0];
  if (!f) return;
  void (async () => {
    try {
      const text = await f.text();
      const parsed: unknown = JSON.parse(text);
      const v = validateCustomModesArray(parsed);
      if (!v.ok) {
        setStatus(`导入文件校验失败：${v.error}`, false);
        return;
      }
      ( $("customModes") as HTMLTextAreaElement).value = JSON.stringify(v.modes, null, 2);
      setStatus("已从文件填入文本框；需点「保存」才会写入扩展存储。", true);
    } catch {
      setStatus("导入失败：无法读取或解析 JSON。", false);
    }
  })();
});

void load().catch((e) => setStatus(String(e), false));
