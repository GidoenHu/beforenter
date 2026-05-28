/**
 * 扩展侧「非秘密」默认值与 storage 键（仓库真源）。
 * 引擎密钥与 LLM 细节（本机路径）仍在 Python `config.yaml`；BYOK 密钥仅存 storage、仅 background 读取并用于请求。
 * 设计说明：docs/designs/202605201200-browser-extension-ui-toolbar-config-ddd.md
 */

export const DEFAULT_API_BASE = "http://127.0.0.1:8000";

export const DEFAULT_OPTIMIZE_MODE = "clarity" as const;
export const DEFAULT_OPTIMIZE_MODES = ["clarity", "concise"] as const;

/** 与 `prompts/default.yaml` optimize_expression.mode_labels 的 key 对齐；扩展侧展示文案可独立缩短。 */
export const OPTIMIZE_MODE_OPTIONS: readonly { id: string; label: string }[] = [
  { id: "clarity", label: "清晰（clarity）" },
  { id: "concise", label: "精简（concise）" },
];

/** 仅内置 chip id（与 OPTIMIZE_MODE_OPTIONS 一致） */
export const BUILTIN_CHIP_MODE_IDS = new Set(OPTIMIZE_MODE_OPTIONS.map((o) => o.id));

export function normalizeOptimizeModes(
  selected: readonly string[],
  extraAllowedIds?: readonly string[]
): string[] {
  const one = normalizeOptimizeModeId(
    selected[0] ?? DEFAULT_OPTIMIZE_MODE,
    extraAllowedIds
  );
  return [one];
}

/** 浮层单选：只保留一个合法 mode id */
export function normalizeOptimizeModeId(
  modeId: string,
  extraAllowedIds?: readonly string[]
): string {
  const allowed = new Set(BUILTIN_CHIP_MODE_IDS);
  for (const id of extraAllowedIds ?? []) {
    if (typeof id === "string" && id.length > 0) allowed.add(id);
  }
  return allowed.has(modeId) ? modeId : DEFAULT_OPTIMIZE_MODE;
}

export function resolveStoredOptimizeModeId(
  stored: unknown,
  extraAllowedIds?: readonly string[]
): string {
  if (typeof stored === "string" && stored.trim()) {
    return normalizeOptimizeModeId(stored.trim(), extraAllowedIds);
  }
  if (Array.isArray(stored)) {
    const first = stored.find((x) => typeof x === "string" && x.length > 0);
    if (typeof first === "string") {
      return normalizeOptimizeModeId(first, extraAllowedIds);
    }
  }
  return DEFAULT_OPTIMIZE_MODE;
}

/** 整理 LLM 路径：本机 / BYOK 互斥（官方云见 211800，后续再接）。 */
export type ActiveProfile = "local" | "byok";

/** 新安装或未设置时的默认：BYOK（云端或本机 OpenAI 兼容端点）。 */
export const DEFAULT_ACTIVE_PROFILE: ActiveProfile = "byok";

/** chrome.storage.local 键名 */
export const STORAGE_KEYS = {
  /** @deprecated 迁移至 localApiBaseUrl；读取时仍向后兼容 */
  apiBaseUrl: "beforenter.apiBaseUrl",
  localApiBaseUrl: "beforenter.localApiBaseUrl",
  activeProfile: "beforenter.activeProfile",
  /** @deprecated 迁移至 byokEndpoints */
  byokBaseUrl: "beforenter.byok.baseUrl",
  /** @deprecated */
  byokApiKey: "beforenter.byok.apiKey",
  /** @deprecated */
  byokModel: "beforenter.byok.model",
  byokEndpoints: "beforenter.byok.endpoints",
  byokActiveEndpointId: "beforenter.byok.activeEndpointId",
  /** `false` = 暂停全网浮标；未设置或 `true` = 开启（manifest 已静态注入） */
  genericHostEnabled: "beforenter.genericHostEnabled",
  /** URL 子串黑名单（JSON string[]）；命中任一则不注入通用宿主 */
  genericHostBlacklist: "beforenter.genericHostBlacklist",
  panelRect: "beforenter.optimizePanelRect",
  /** 上次用于整理的单一 mode id */
  optimizeModeId: "beforenter.optimizeModeId",
  /** @deprecated 迁移至 optimizeModeId（取数组首项） */
  optimizeModes: "beforenter.optimizeModes",
  /** 用户自定义 optimize mode（JSON 数组，见 211800 附录 A） */
  customModes: "beforenter.customModes",
} as const;

/** 无记忆时的浮层初始位置（像素，避免 right+left 混用） */
export const PANEL_DEFAULT_POSITION = (): { left: number; top: number } => {
  const w = typeof window !== "undefined" ? window.innerWidth : 1200;
  const h = typeof window !== "undefined" ? window.innerHeight : 800;
  const panelW = Math.min(360, w - 32);
  return { left: Math.max(16, w - panelW - 16), top: Math.max(16, h * 0.12) };
};
