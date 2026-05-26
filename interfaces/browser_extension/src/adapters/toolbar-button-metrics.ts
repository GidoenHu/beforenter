/**
 * 从宿主站点工具栏按钮读取尺寸与样式，供 Beforenter「B」与原生并列时对齐。
 * 设计：docs/designs/202605231100-browser-extension-premium-ux-adapters-and-core-journey.md §2
 */

export type ToolbarButtonMetrics = {
  width: number;
  height: number;
  borderRadius: string;
  fontSizePx: number;
};

const MIN = 24;
const MAX = 48;

export function measureToolbarButton(el: HTMLElement): ToolbarButtonMetrics {
  const r = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  const w = Math.round(r.width) || 32;
  const h = Math.round(r.height) || 32;
  const width = Math.max(MIN, Math.min(MAX, w));
  const height = Math.max(MIN, Math.min(MAX, h));
  const borderRadius =
    cs.borderRadius && cs.borderRadius !== "0px" && cs.borderRadius !== "0"
      ? cs.borderRadius
      : width === height
        ? "9999px"
        : cs.borderRadius || "8px";
  const fontSizePx = Math.max(10, Math.min(14, Math.round(Math.min(width, height) * 0.38)));
  return { width, height, borderRadius, fontSizePx };
}

/** 将量测结果与参考钮的 computed 样式写入 host，供 Shadow 内 button 使用 CSS 变量。 */
export function applyToolbarMarkerHostVars(host: HTMLElement, ref: HTMLElement): void {
  const m = measureToolbarButton(ref);
  const cs = getComputedStyle(ref);

  host.style.setProperty("--bn-size", `${m.width}px`);
  host.style.setProperty("--bn-height", `${m.height}px`);
  host.style.setProperty("--bn-radius", m.borderRadius);
  host.style.setProperty("--bn-font-size", `${m.fontSizePx}px`);
  host.style.setProperty("--bn-fg", cs.color || "CanvasText");

  const border =
    cs.borderWidth && cs.borderWidth !== "0px"
      ? cs.border
      : `1px solid color-mix(in srgb, ${cs.color || "CanvasText"} 22%, transparent)`;
  host.style.setProperty("--bn-border", border);

  const bg =
    cs.backgroundColor &&
    cs.backgroundColor !== "rgba(0, 0, 0, 0)" &&
    cs.backgroundColor !== "transparent"
      ? `color-mix(in srgb, ${cs.backgroundColor} 72%, transparent)`
      : `color-mix(in srgb, ${cs.color || "CanvasText"} 12%, transparent)`;
  host.style.setProperty("--bn-bg", bg);
  host.style.setProperty(
    "--bn-bg-hover",
    `color-mix(in srgb, ${cs.color || "CanvasText"} 18%, transparent)`
  );
  host.style.setProperty("--bn-focus", "#5eead4");

  host.style.width = `${m.width}px`;
  host.style.height = `${m.height}px`;
  host.style.margin = "0";
  host.style.padding = "0";
  host.style.flexShrink = "0";
  host.style.display = "inline-flex";
  host.style.alignItems = "center";
  host.style.justifyContent = "center";
  host.style.verticalAlign = "middle";
  host.style.position = "relative";
  host.style.zIndex = "2";
  host.style.pointerEvents = "auto";
}
