/**
 * Tier B 浮标定位：右上对齐 padding、单行框外、多行 padding 储备防遮挡。
 * 设计：docs/designs/202605241000-browser-extension-generic-host-focus-and-broad-input.md §3.3
 */

import { FLOATING_MARKER_SIZE_PX } from "./design-tokens";

export const MARKER_GAP_PX = 4;
export const VIEWPORT_EDGE_PAD_PX = 8;
const MIN_MARKER_PX = 24;
const MAX_MARKER_PX = 40;

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function parsePx(value: string): number {
  const n = parseFloat(value);
  return Number.isFinite(n) ? n : 0;
}

export function measureFloatingMarkerSize(composer: HTMLElement): number {
  const cs = getComputedStyle(composer);
  const lh = parsePx(cs.lineHeight);
  if (lh > 0) {
    return clamp(Math.round(lh * 1.1), MIN_MARKER_PX, MAX_MARKER_PX);
  }
  const fs = parsePx(cs.fontSize);
  if (fs > 0) {
    return clamp(Math.round(fs * 1.75), MIN_MARKER_PX, MAX_MARKER_PX);
  }
  return FLOATING_MARKER_SIZE_PX;
}

export function readComposerPaddingPx(composer: HTMLElement): {
  top: number;
  right: number;
} {
  const cs = getComputedStyle(composer);
  const top =
    parsePx(cs.paddingBlockStart) || parsePx(cs.paddingTop) || 0;
  const right =
    parsePx(cs.paddingInlineEnd) || parsePx(cs.paddingRight) || 0;
  return { top, right };
}

/** 统一框内右上；单行靠半透明减轻遮挡（见 design-tokens 浮标样式）。 */
export function markerAnchorMode(_composer: HTMLElement): "inside" | "outside" {
  return "inside";
}

function clampToViewport(
  left: number,
  top: number,
  size: number
): { left: number; top: number } {
  const pad = VIEWPORT_EDGE_PAD_PX;
  const maxL = window.innerWidth - size - pad;
  const maxT = window.innerHeight - size - pad;
  return {
    left: clamp(left, pad, maxL),
    top: clamp(top, pad, maxT),
  };
}

export function computeMarkerFixedPosition(
  rect: DOMRect,
  padding: { top: number; right: number },
  size: number,
  gap: number,
  mode: "inside" | "outside"
): { left: number; top: number } {
  if (mode === "outside") {
    const left = rect.right - size - gap;
    const top = rect.top - size - gap;
    return clampToViewport(left, top, size);
  }
  const left = rect.right - padding.right - size - gap;
  const top = rect.top + padding.top + gap;
  return clampToViewport(left, top, size);
}

/**
 * 仅 native textarea：临时增加右侧 padding，避免文字被挡；不改 paddingTop（易破坏 CE 壳层布局）。
 */
export function mountPaddingReserve(
  composer: HTMLElement,
  size: number,
  gap: number
): () => void {
  if (!(composer instanceof HTMLTextAreaElement)) return () => {};

  const cs = getComputedStyle(composer);
  const padRight = parsePx(cs.paddingRight) || 0;
  const needRight = Math.max(0, size + gap - padRight);
  if (needRight <= 0) return () => {};

  const snapRight = composer.style.paddingRight;
  composer.style.paddingRight = `${padRight + needRight}px`;

  return () => {
    composer.style.paddingRight = snapRight;
  };
}
