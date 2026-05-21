import { OPTIMIZE_MODE_OPTIONS } from "../config/extension-config";
import type { CustomOptimizeMode } from "./custom-mode";

export type OptimizeModeChip = {
  id: string;
  label: string;
  /** 与内置 id 重名且来自自定义列表 */
  overridesBuiltin: boolean;
};

/**
 * 内置 chip 在前；同 id 用户定义覆盖内置文案；其余自定义 id 排在后面（211800 §9.3）。
 */
export function buildOptimizeModeChips(customs: readonly CustomOptimizeMode[]): OptimizeModeChip[] {
  const customById = new Map(customs.map((c) => [c.id, c] as const));
  const builtinIds = new Set(OPTIMIZE_MODE_OPTIONS.map((o) => o.id));
  const out: OptimizeModeChip[] = [];

  for (const o of OPTIMIZE_MODE_OPTIONS) {
    const c = customById.get(o.id);
    out.push({
      id: o.id,
      label: c ? `${c.label}（覆盖内置）` : o.label,
      overridesBuiltin: Boolean(c),
    });
  }

  for (const c of customs) {
    if (!builtinIds.has(c.id)) {
      out.push({ id: c.id, label: c.label, overridesBuiltin: false });
    }
  }
  return out;
}
