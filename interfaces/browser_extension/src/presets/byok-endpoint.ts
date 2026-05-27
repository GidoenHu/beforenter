/**
 * BYOK 多套连接（OpenAI 兼容 / Ollama 等）。
 * 设计：docs/designs/202605261200-browser-extension-byok-endpoints-and-single-mode.md
 */

import { STORAGE_KEYS } from "../config/extension-config";

export const MAX_BYOK_ENDPOINTS = 24;

export type ByokEndpoint = {
  id: string;
  label: string;
  baseUrl: string;
  model: string;
  apiKey: string;
  /** 是否在整理浮层下拉中展示 */
  enabledInPanel: boolean;
};

export type ByokEndpointExport = Omit<ByokEndpoint, "apiKey"> & {
  apiKey?: string;
};

const ID_RE = /^[a-z][a-z0-9_-]{1,31}$/;

export function isLocalOpenAiCompatibleBase(baseUrl: string): boolean {
  return /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/i.test(baseUrl.trim());
}

export function formatByokEndpointSubtitle(e: Pick<ByokEndpoint, "baseUrl" | "model">): string {
  try {
    const host = new URL(e.baseUrl).host;
    return `${e.model} · ${host}`;
  } catch {
    return e.model;
  }
}

export function endpointIsRunnable(e: Pick<ByokEndpoint, "baseUrl" | "apiKey" | "model">): boolean {
  const baseUrl = e.baseUrl.trim().replace(/\/+$/, "");
  if (!baseUrl || !e.model.trim()) return false;
  const isHttps = /^https:\/\//i.test(baseUrl);
  const isLocal = isLocalOpenAiCompatibleBase(baseUrl);
  if (!isHttps && !isLocal) return false;
  if (!e.apiKey.trim() && !isLocal) return false;
  return true;
}

export function validateByokEndpointsArray(
  raw: unknown
): { ok: true; endpoints: ByokEndpoint[] } | { ok: false; error: string } {
  if (!Array.isArray(raw)) return { ok: false, error: "应为 JSON 数组" };
  if (raw.length > MAX_BYOK_ENDPOINTS) {
    return { ok: false, error: `最多 ${MAX_BYOK_ENDPOINTS} 条连接` };
  }
  const endpoints: ByokEndpoint[] = [];
  const ids = new Set<string>();
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!item || typeof item !== "object") {
      return { ok: false, error: `第 ${i + 1} 条不是对象` };
    }
    const o = item as Record<string, unknown>;
    const id = typeof o.id === "string" ? o.id.trim() : "";
    const label = typeof o.label === "string" ? o.label.trim() : "";
    const baseUrl =
      typeof o.baseUrl === "string" ? o.baseUrl.trim().replace(/\/+$/, "") : "";
    const model = typeof o.model === "string" ? o.model.trim() : "";
    const apiKey = typeof o.apiKey === "string" ? o.apiKey.trim() : "";
    const enabledInPanel = o.enabledInPanel !== false;

    if (!ID_RE.test(id)) {
      return { ok: false, error: `id「${id}」无效（小写字母开头，2～32 字符）` };
    }
    if (ids.has(id)) return { ok: false, error: `id「${id}」重复` };
    ids.add(id);
    if (!label || label.length > 64) {
      return { ok: false, error: `「${id}」label 须 1～64 字符` };
    }
    if (!baseUrl || !/^https?:\/\//i.test(baseUrl)) {
      return { ok: false, error: `「${id}」baseUrl 须以 http(s):// 开头` };
    }
    if (!model) return { ok: false, error: `「${id}」model 不能为空` };

    endpoints.push({ id, label, baseUrl, model, apiKey, enabledInPanel });
  }
  return { ok: true, endpoints };
}

export function parseByokEndpointsFromStorage(raw: unknown): ByokEndpoint[] {
  const v = validateByokEndpointsArray(raw);
  return v.ok ? v.endpoints : [];
}

export function exportEndpointsForFile(endpoints: readonly ByokEndpoint[]): ByokEndpointExport[] {
  return endpoints.map((e) => {
    const row: ByokEndpointExport = {
      id: e.id,
      label: e.label,
      baseUrl: e.baseUrl,
      model: e.model,
      enabledInPanel: e.enabledInPanel,
    };
    if (e.apiKey) row.apiKey = "__REDACTED__";
    return row;
  });
}

/** 导入：__REDACTED__ / 空 key 保留现有 storage 中的密钥 */
export function mergeImportedEndpoints(
  existing: readonly ByokEndpoint[],
  imported: readonly ByokEndpointExport[]
): { ok: true; endpoints: ByokEndpoint[] } | { ok: false; error: string } {
  const asFull: ByokEndpoint[] = imported.map((row) => {
    const prev = existing.find((e) => e.id === row.id);
    let apiKey = "";
    if (typeof row.apiKey === "string" && row.apiKey && row.apiKey !== "__REDACTED__") {
      apiKey = row.apiKey.trim();
    } else if (prev) {
      apiKey = prev.apiKey;
    }
    return {
      id: row.id,
      label: row.label,
      baseUrl: row.baseUrl.replace(/\/+$/, ""),
      model: row.model,
      apiKey,
      enabledInPanel: row.enabledInPanel !== false,
    };
  });
  return validateByokEndpointsArray(asFull);
}

export function newEndpointId(): string {
  return `ep_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export const BYOK_ENDPOINT_PRESETS: readonly Omit<ByokEndpoint, "id">[] = [
  {
    label: "Ollama（本机）",
    baseUrl: "http://127.0.0.1:11434/v1",
    model: "llama3.2",
    apiKey: "ollama",
    enabledInPanel: true,
  },
  {
    label: "DeepSeek",
    baseUrl: "https://api.deepseek.com/v1",
    model: "deepseek-chat",
    apiKey: "",
    enabledInPanel: true,
  },
];

export async function migrateLegacyByokToEndpoints(): Promise<void> {
  const items = await chrome.storage.local.get([
    STORAGE_KEYS.byokEndpoints,
    STORAGE_KEYS.byokBaseUrl,
    STORAGE_KEYS.byokApiKey,
    STORAGE_KEYS.byokModel,
    STORAGE_KEYS.byokActiveEndpointId,
  ]);
  if (Array.isArray(items[STORAGE_KEYS.byokEndpoints])) return;

  const baseUrl =
    typeof items[STORAGE_KEYS.byokBaseUrl] === "string"
      ? (items[STORAGE_KEYS.byokBaseUrl] as string).trim().replace(/\/+$/, "")
      : "";
  const model =
    typeof items[STORAGE_KEYS.byokModel] === "string"
      ? (items[STORAGE_KEYS.byokModel] as string).trim()
      : "";
  const apiKey =
    typeof items[STORAGE_KEYS.byokApiKey] === "string"
      ? (items[STORAGE_KEYS.byokApiKey] as string).trim()
      : "";

  const endpoints: ByokEndpoint[] = [];
  if (baseUrl && model) {
    const id = "default";
    endpoints.push({
      id,
      label: "默认 BYOK",
      baseUrl,
      model,
      apiKey,
      enabledInPanel: true,
    });
    await chrome.storage.local.set({
      [STORAGE_KEYS.byokEndpoints]: endpoints,
      [STORAGE_KEYS.byokActiveEndpointId]: id,
    });
  } else {
    await chrome.storage.local.set({
      [STORAGE_KEYS.byokEndpoints]: [],
      [STORAGE_KEYS.byokActiveEndpointId]: "",
    });
  }
}
