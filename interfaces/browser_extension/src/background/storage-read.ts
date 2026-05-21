import {
  DEFAULT_API_BASE,
  STORAGE_KEYS,
  type ActiveProfile,
} from "../config/extension-config";
import {
  parseCustomModesFromStorage,
  type CustomOptimizeMode,
} from "../presets/custom-mode";

export async function getLocalApiBaseUrl(): Promise<string> {
  const items = await chrome.storage.local.get([
    STORAGE_KEYS.localApiBaseUrl,
    STORAGE_KEYS.apiBaseUrl,
  ]);
  const primary = items[STORAGE_KEYS.localApiBaseUrl];
  if (typeof primary === "string" && /^https?:\/\//i.test(primary.trim())) {
    return primary.trim().replace(/\/$/, "");
  }
  const legacy = items[STORAGE_KEYS.apiBaseUrl];
  if (typeof legacy === "string" && /^https?:\/\//i.test(legacy.trim())) {
    return legacy.trim().replace(/\/$/, "");
  }
  return DEFAULT_API_BASE;
}

export async function migrateLegacyApiBaseUrlOnce(): Promise<void> {
  const items = await chrome.storage.local.get([
    STORAGE_KEYS.localApiBaseUrl,
    STORAGE_KEYS.apiBaseUrl,
  ]);
  if (typeof items[STORAGE_KEYS.localApiBaseUrl] === "string") return;
  const legacy = items[STORAGE_KEYS.apiBaseUrl];
  if (typeof legacy === "string" && /^https?:\/\//i.test(legacy.trim())) {
    await chrome.storage.local.set({
      [STORAGE_KEYS.localApiBaseUrl]: legacy.trim().replace(/\/$/, ""),
    });
  }
}

export async function getActiveProfile(): Promise<ActiveProfile> {
  const items = await chrome.storage.local.get(STORAGE_KEYS.activeProfile);
  const v = items[STORAGE_KEYS.activeProfile];
  if (v === "byok") return "byok";
  return "local";
}

export async function getByokSettings(): Promise<{
  baseUrl: string;
  apiKey: string;
  model: string;
}> {
  const items = await chrome.storage.local.get([
    STORAGE_KEYS.byokBaseUrl,
    STORAGE_KEYS.byokApiKey,
    STORAGE_KEYS.byokModel,
  ]);
  const baseUrl =
    typeof items[STORAGE_KEYS.byokBaseUrl] === "string"
      ? (items[STORAGE_KEYS.byokBaseUrl] as string).trim().replace(/\/$/, "")
      : "";
  const apiKey =
    typeof items[STORAGE_KEYS.byokApiKey] === "string"
      ? (items[STORAGE_KEYS.byokApiKey] as string).trim()
      : "";
  const model =
    typeof items[STORAGE_KEYS.byokModel] === "string"
      ? (items[STORAGE_KEYS.byokModel] as string).trim()
      : "";
  return { baseUrl, apiKey, model };
}

export function byokIsRunnable(s: {
  baseUrl: string;
  apiKey: string;
  model: string;
}): boolean {
  if (!s.baseUrl) return false;
  const isHttps = /^https:\/\//i.test(s.baseUrl);
  const isLocalHttp = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/i.test(
    s.baseUrl
  );
  if (!isHttps && !isLocalHttp) return false;
  if (!s.apiKey) return false;
  if (!s.model) return false;
  return true;
}

export async function getCustomModes(): Promise<CustomOptimizeMode[]> {
  const items = await chrome.storage.local.get(STORAGE_KEYS.customModes);
  return parseCustomModesFromStorage(items[STORAGE_KEYS.customModes]);
}
