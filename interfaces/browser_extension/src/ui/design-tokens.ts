/**
 * Beforenter 扩展 UI 共享 token（浮层、浮标、选项页应对齐）。
 * 设计：docs/designs/202605231100-browser-extension-premium-ux-adapters-and-core-journey.md §1
 */

import { HELP_TIP_BUTTON_CSS } from "./help-tip";

/** 品牌强调色（浮标回退、主按钮等） */
export const BRAND = {
  teal: "#0f766e",
  tealLight: "#14b8a6",
  tealFocus: "#5eead4",
  onBrand: "#ecfdf5",
} as const;

/** 浮层 / 选项页共用的表面与文字（深色磨砂浮层为主） */
export const SURFACE = {
  panelBg: "rgba(28, 25, 23, 0.62)",
  panelBorder: "rgba(255, 255, 255, 0.1)",
  panelText: "#e7e5e4",
  panelTextMuted: "#a8a29e",
  panelHeading: "#fafaf9",
  chipBg: "rgba(68, 64, 60, 0.45)",
  chipOn: "rgba(15, 118, 110, 0.45)",
  primaryBtn: "rgba(15, 118, 110, 0.92)",
} as const;

/** 工具栏「B」：尺寸/圆角由宿主 CSS 变量注入（见 composer-marker） */
export const TOOLBAR_MARKER_CSS = `
  button {
    all: unset;
    box-sizing: border-box;
    width: var(--bn-size, 32px);
    height: var(--bn-height, var(--bn-size, 32px));
    border-radius: var(--bn-radius, 9999px);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    font: 600 var(--bn-font-size, 12px)/1 ui-sans-serif, system-ui, sans-serif;
    letter-spacing: -0.02em;
    color: var(--bn-fg, CanvasText);
    background: var(--bn-bg, color-mix(in srgb, CanvasText 10%, transparent));
    border: var(--bn-border, 1px solid color-mix(in srgb, CanvasText 18%, transparent));
    transition: background 0.15s ease, border-color 0.15s ease;
  }
  button:hover {
    background: var(--bn-bg-hover, color-mix(in srgb, CanvasText 16%, transparent));
  }
  button:focus-visible {
    outline: 2px solid var(--bn-focus, ${BRAND.tealFocus});
    outline-offset: 2px;
  }
`;

/** 回退浮标：保留品牌识别，与站点工具栏解耦 */
export const FLOATING_MARKER_CSS = `
  button {
    all: unset;
    box-sizing: border-box;
    width: var(--bn-size, 32px);
    height: var(--bn-size, 32px);
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    font: 700 11px/1 ui-sans-serif, system-ui, sans-serif;
    color: ${BRAND.onBrand};
    background: linear-gradient(145deg, ${BRAND.teal}, ${BRAND.tealLight});
    box-shadow: 0 1px 4px rgba(0,0,0,.28);
    border: 1px solid rgba(255,255,255,.25);
    opacity: var(--bn-marker-opacity, 0.88);
  }
  button:hover {
    opacity: 1;
    filter: brightness(1.07);
  }
  button:focus-visible {
    outline: 2px solid ${BRAND.tealFocus};
    outline-offset: 2px;
  }
`;

export const FLOATING_MARKER_SIZE_PX = 32;

/** 整理浮层 Shadow DOM 样式（与 SURFACE / BRAND 同步） */
export function buildOptimizePanelCss(): string {
  const s = SURFACE;
  const b = BRAND;
  return `
    ${HELP_TIP_BUTTON_CSS}
    .wrap {
      font: 14px/1.45 ui-sans-serif, system-ui, sans-serif;
      color: ${s.panelText};
      background: ${s.panelBg};
      backdrop-filter: blur(16px) saturate(1.2);
      -webkit-backdrop-filter: blur(16px) saturate(1.2);
      border: 1px solid ${s.panelBorder};
      border-radius: 14px;
      box-shadow: 0 12px 40px rgba(0, 0, 0, 0.45);
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      max-height: inherit;
      box-sizing: border-box;
    }
    .panel-head h2.drag-handle {
      font-size: 15px;
      font-weight: 600;
      color: ${s.panelHeading};
      cursor: grab;
      user-select: none;
    }
    .panel-head h2.drag-handle:active { cursor: grabbing; }
    .muted { color: ${s.panelTextMuted}; font-size: 12px; }
    .modes-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .chip {
      font: inherit;
      cursor: pointer;
      border-radius: 999px;
      padding: 6px 12px;
      border: 1px solid rgba(255,255,255,.15);
      background: ${s.chipBg};
      color: ${s.panelText};
    }
    .chip[aria-pressed="true"],
    .chip[aria-checked="true"] {
      border-color: rgba(45, 212, 191, 0.65);
      background: ${s.chipOn};
      color: ${b.onBrand};
    }
    .route-static,
    .route-picker-summary {
      font-size: 11px;
      font-weight: 600;
      padding: 4px 10px;
      border-radius: 999px;
      border: 1px solid rgba(255,255,255,.14);
      background: rgba(255,255,255,.06);
      color: #d6d3d1;
      white-space: nowrap;
      max-width: min(168px, 42vw);
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .route-static.warn,
    .route-picker.warn .route-picker-summary {
      border-color: rgba(251, 191, 36, 0.55);
      color: #fde68a;
      background: rgba(251, 191, 36, 0.12);
    }
    .route-picker {
      position: relative;
      flex-shrink: 0;
    }
    .route-picker-summary {
      list-style: none;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      cursor: pointer;
      user-select: none;
    }
    .route-picker-summary::-webkit-details-marker { display: none; }
    .route-picker-summary::marker { content: ""; }
    .route-picker-label {
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .route-picker-chevron {
      font-size: 10px;
      opacity: 0.75;
      transition: transform 0.15s ease;
    }
    .route-picker[open] .route-picker-chevron {
      transform: rotate(180deg);
    }
    .route-picker-menu {
      position: absolute;
      right: 0;
      top: calc(100% + 6px);
      z-index: 2;
      min-width: max(100%, 200px);
      max-width: min(280px, 88vw);
      padding: 4px;
      border-radius: 10px;
      border: 1px solid rgba(255,255,255,.12);
      background: rgba(28, 25, 23, 0.96);
      box-shadow: 0 10px 28px rgba(0,0,0,.45);
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .route-picker-item {
      all: unset;
      box-sizing: border-box;
      display: block;
      width: 100%;
      text-align: left;
      font: inherit;
      font-size: 12px;
      padding: 8px 10px;
      border-radius: 8px;
      cursor: pointer;
      color: ${s.panelText};
    }
    .route-picker-item:hover {
      background: rgba(255,255,255,.08);
    }
    .route-picker-item[aria-selected="true"] {
      background: ${s.chipOn};
      color: ${b.onBrand};
    }
    .route-picker-item:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
    .remember {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      color: ${s.panelTextMuted};
      user-select: none;
    }
    .remember input { cursor: pointer; }
    .box {
      background: rgba(41, 37, 36, 0.55);
      border-radius: 8px;
      padding: 8px;
      white-space: pre-wrap;
      word-break: break-word;
      overflow: auto;
      max-height: 28vh;
      border: 1px solid rgba(255,255,255,.06);
      min-height: 2.5em;
    }
    .row { display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
    button.action {
      font: inherit;
      cursor: pointer;
      border-radius: 8px;
      padding: 8px 12px;
      border: 1px solid rgba(255,255,255,.12);
      background: rgba(68, 64, 60, 0.75);
      color: ${s.panelHeading};
    }
    button.primary { background: ${s.primaryBtn}; border-color: rgba(13, 148, 136, 0.9); }
    button:disabled { opacity: .55; cursor: not-allowed; }
    code { font-size: 11px; background: rgba(0,0,0,.2); padding: 1px 4px; border-radius: 4px; }
  `;
}
