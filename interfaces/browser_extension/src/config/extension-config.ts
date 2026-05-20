/**
 * 扩展侧「非秘密」默认值与 storage 键（仓库真源）。
 * 引擎密钥与 LLM 细节仍在 Python `config.yaml`，扩展不读取。
 * 设计说明：docs/designs/202605201200-browser-extension-ui-toolbar-config-ddd.md
 */

export const DEFAULT_API_BASE = "http://127.0.0.1:8000";

export const DEFAULT_OPTIMIZE_MODES = ["clarity", "concise"] as const;

/** 与 `prompts/default.yaml` optimize_expression.mode_labels 的 key 对齐；扩展侧展示文案可独立缩短。 */
export const OPTIMIZE_MODE_OPTIONS: readonly { id: string; label: string }[] = [
  { id: "clarity", label: "清晰（clarity）" },
  { id: "concise", label: "精简（concise）" },
];

export function normalizeOptimizeModes(selected: readonly string[]): string[] {
  const allowed = new Set(OPTIMIZE_MODE_OPTIONS.map((o) => o.id));
  const out = selected.filter((m) => allowed.has(m));
  return out.length > 0 ? out : [...DEFAULT_OPTIMIZE_MODES];
}

/** chrome.storage.local 键名 */
export const STORAGE_KEYS = {
  apiBaseUrl: "beforenter.apiBaseUrl",
  panelRect: "beforenter.optimizePanelRect",
  /** 上次用于整理的 `modes`（字符串 id 列表） */
  optimizeModes: "beforenter.optimizeModes",
} as const;

/** 无记忆时的浮层初始位置（像素，避免 right+left 混用） */
export const PANEL_DEFAULT_POSITION = (): { left: number; top: number } => {
  const w = typeof window !== "undefined" ? window.innerWidth : 1200;
  const h = typeof window !== "undefined" ? window.innerHeight : 800;
  const panelW = Math.min(360, w - 32);
  return { left: Math.max(16, w - panelW - 16), top: Math.max(16, h * 0.12) };
};
