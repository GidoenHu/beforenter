import {
  DEFAULT_ACTIVE_PROFILE,
  DEFAULT_API_BASE,
  DEFAULT_OPTIMIZE_MODE,
  STORAGE_KEYS,
  resolveStoredOptimizeModeId,
  type ActiveProfile,
} from "../config/extension-config";
import {
  parseByokEndpointsFromStorage,
  type ByokEndpoint,
  endpointIsRunnable,
} from "../presets/byok-endpoint";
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

export async function migrateOptimizeModeIdOnce(): Promise<void> {
  const items = await chrome.storage.local.get([
    STORAGE_KEYS.optimizeModeId,
    STORAGE_KEYS.optimizeModes,
  ]);
  if (typeof items[STORAGE_KEYS.optimizeModeId] === "string") return;
  const legacy = items[STORAGE_KEYS.optimizeModes];
  const id = resolveStoredOptimizeModeId(legacy);
  await chrome.storage.local.set({ [STORAGE_KEYS.optimizeModeId]: id });
}

export async function getActiveProfile(): Promise<ActiveProfile> {
  const items = await chrome.storage.local.get(STORAGE_KEYS.activeProfile);
  const v = items[STORAGE_KEYS.activeProfile];
  if (v === "local" || v === "byok") return v;
  return DEFAULT_ACTIVE_PROFILE;
}

export async function getByokEndpoints(): Promise<ByokEndpoint[]> {
  const items = await chrome.storage.local.get(STORAGE_KEYS.byokEndpoints);
  return parseByokEndpointsFromStorage(items[STORAGE_KEYS.byokEndpoints]);
}

export async function getActiveByokEndpointId(): Promise<string> {
  const items = await chrome.storage.local.get(STORAGE_KEYS.byokActiveEndpointId);
  return typeof items[STORAGE_KEYS.byokActiveEndpointId] === "string"
    ? (items[STORAGE_KEYS.byokActiveEndpointId] as string).trim()
    : "";
}

export async function getActiveByokEndpoint(): Promise<ByokEndpoint | null> {
  return resolveByokEndpointForRequest();
}

/** 整理/BYOK 测试：优先 message.endpointId，否则 storage 活跃 id */
export async function resolveByokEndpointForRequest(
  endpointId?: string
): Promise<ByokEndpoint | null> {
  const endpoints = await getByokEndpoints();
  const preferred =
    (typeof endpointId === "string" && endpointId.trim()) ||
    (await getActiveByokEndpointId());
  if (preferred) {
    const found = endpoints.find((e) => e.id === preferred);
    if (found) return found;
  }
  return endpoints[0] ?? null;
}

/** @deprecated 使用 getActiveByokEndpoint */
export async function getByokSettings(): Promise<{
  baseUrl: string;
  apiKey: string;
  model: string;
}> {
  const ep = await getActiveByokEndpoint();
  if (!ep) return { baseUrl: "", apiKey: "", model: "" };
  return { baseUrl: ep.baseUrl, apiKey: ep.apiKey, model: ep.model };
}

export function byokEndpointIsRunnable(e: ByokEndpoint): boolean {
  return endpointIsRunnable(e);
}

export async function byokIsRunnable(): Promise<boolean> {
  const ep = await getActiveByokEndpoint();
  return ep !== null && byokEndpointIsRunnable(ep);
}

export async function getCustomModes(): Promise<CustomOptimizeMode[]> {
  const items = await chrome.storage.local.get(STORAGE_KEYS.customModes);
  return parseCustomModesFromStorage(items[STORAGE_KEYS.customModes]);
}

export async function getStoredOptimizeModeId(): Promise<string> {
  const items = await chrome.storage.local.get([
    STORAGE_KEYS.optimizeModeId,
    STORAGE_KEYS.optimizeModes,
  ]);
  const custom = await getCustomModes();
  return resolveStoredOptimizeModeId(
    items[STORAGE_KEYS.optimizeModeId] ?? items[STORAGE_KEYS.optimizeModes],
    custom.map((c) => c.id)
  );
}

export async function getStoredOptimizeModeIds(): Promise<string[]> {
  const id = await getStoredOptimizeModeId();
  return [id];
}

export { DEFAULT_OPTIMIZE_MODE };
