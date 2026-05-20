/** 启发式：锁定「长文本」可编辑区（与 211800 阶段 6 / 191400 P4 对齐）。 */

import { isPresetGenericHostname } from "../config/preset-generic-hosts";

const MIN_AREA_DEFAULT = 1600;
const MIN_AREA_PRESET = 1100;
const MIN_AREA_PRESET_RELAXED = 720;
const MIN_TEXTAREA_ROWS = 2;
const MIN_TEXTAREA_HEIGHT = 40;
const MIN_CONTENTEDITABLE_HEIGHT = 44;

function visible(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  if (r.width < 20 || r.height < 16) return false;
  const st = window.getComputedStyle(el);
  if (st.visibility === "hidden" || st.display === "none") return false;
  if (st.pointerEvents === "none") return false;
  return true;
}

function area(el: HTMLElement): number {
  const r = el.getBoundingClientRect();
  return Math.max(0, r.width) * Math.max(0, r.height);
}

/**
 * 排除真搜索框/密码框。
 * 注意：部分聊天站点的 `<textarea name="search">` 是主输入区，**不能**用 name 误杀。
 */
function looksLikeSearchOrPassword(el: HTMLElement): boolean {
  if (el instanceof HTMLInputElement) {
    const t = (el.type || "").toLowerCase();
    if (t === "password" || t === "search" || t === "hidden") return true;
    const id = (el.id || "").toLowerCase();
    const name = (el.getAttribute("name") || "").toLowerCase();
    if (id.includes("search") || name.includes("search")) return true;
  }

  if (el instanceof HTMLTextAreaElement) {
    const role = (el.getAttribute("role") || "").toLowerCase();
    if (role === "searchbox") return true;
    const lab = `${el.getAttribute("aria-label") || ""} ${el.getAttribute("placeholder") || ""}`.toLowerCase();
    if (
      (lab.includes("search") && !lab.includes("message")) ||
      lab.includes("搜索")
    ) {
      return true;
    }
    return false;
  }

  const role = (el.getAttribute("role") || "").toLowerCase();
  if (role === "searchbox") return true;
  const lab = `${el.getAttribute("aria-label") || ""} ${el.getAttribute("placeholder") || ""}`.toLowerCase();
  if (lab.includes("search") || lab.includes("搜索")) return true;
  const id = (el.id || "").toLowerCase();
  const name = (el.getAttribute("name") || "").toLowerCase();
  if (id.includes("search") || name.includes("search")) return true;
  return false;
}

function textareaIsLongText(el: HTMLTextAreaElement, minArea: number): boolean {
  if (el.disabled || el.readOnly) return false;
  if (looksLikeSearchOrPassword(el)) return false;
  if (!visible(el)) return false;

  const vlen = el.value.trim().length;
  const effMin = vlen >= 20 ? Math.min(minArea, 720) : minArea;
  if (area(el) < effMin) return false;

  const r = el.getBoundingClientRect();
  const rowsOk = el.rows >= MIN_TEXTAREA_ROWS;
  const hOk = r.height >= MIN_TEXTAREA_HEIGHT;
  const scrollRich = el.scrollHeight >= 48;
  const textLong = vlen >= 36;
  if (!rowsOk && !hOk && !scrollRich && !textLong) return false;
  return true;
}

function contentEditableIsLongText(el: HTMLElement, minArea: number): boolean {
  if (!el.isContentEditable) return false;
  const ce = (el.getAttribute("contenteditable") || "").toLowerCase();
  if (ce === "false") return false;
  if (el.getAttribute("aria-readonly") === "true") return false;
  if (looksLikeSearchOrPassword(el)) return false;
  if (!visible(el)) return false;
  if (area(el) < minArea) return false;
  if (el.getBoundingClientRect().height < MIN_CONTENTEDITABLE_HEIGHT) return false;
  return true;
}

function score(el: HTMLElement): number {
  return area(el) + (el.scrollHeight || 0) * 0.5;
}

function collectCandidatesFromRoot(
  root: Document | ShadowRoot,
  minArea: number,
  candidates: HTMLElement[],
  pierceShadow: boolean
): void {
  for (const el of Array.from(root.querySelectorAll("textarea"))) {
    if (!(el instanceof HTMLTextAreaElement)) continue;
    if (textareaIsLongText(el, minArea)) candidates.push(el);
  }

  for (const el of Array.from(root.querySelectorAll("[contenteditable]"))) {
    if (!(el instanceof HTMLElement)) continue;
    if (!el.isContentEditable) continue;
    if (contentEditableIsLongText(el, minArea)) candidates.push(el);
  }

  if (!pierceShadow) return;

  const tree = root instanceof Document ? root.documentElement : root;
  if (!tree) return;
  const all = tree.querySelectorAll("*");
  for (let i = 0; i < all.length; i++) {
    const el = all[i];
    if (el instanceof HTMLElement && el.shadowRoot) {
      collectCandidatesFromRoot(el.shadowRoot, minArea, candidates, true);
    }
  }
}

export type FindLongTextOptions = {
  pierceShadow?: boolean;
};

export function findBestLongTextEditable(opts?: FindLongTextOptions): HTMLElement | null {
  const hostname = typeof location !== "undefined" ? location.hostname : "";
  const preset = isPresetGenericHostname(hostname);
  const minArea = preset ? MIN_AREA_PRESET : MIN_AREA_DEFAULT;
  const pierce = opts?.pierceShadow ?? preset;

  const candidates: HTMLElement[] = [];
  collectCandidatesFromRoot(document, minArea, candidates, pierce);

  if (candidates.length === 0 && preset) {
    const relaxed: HTMLElement[] = [];
    collectCandidatesFromRoot(document, MIN_AREA_PRESET_RELAXED, relaxed, pierce);
    if (relaxed.length === 0) return null;
    relaxed.sort((a, b) => score(b) - score(a));
    return relaxed[0] ?? null;
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => score(b) - score(a));
  return candidates[0] ?? null;
}
