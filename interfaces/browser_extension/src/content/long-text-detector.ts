/**
 * 可优化输入框检测（通用宿主 v2）。
 * 设计：docs/designs/202605241000-browser-extension-generic-host-focus-and-broad-input.md §3.1
 */

import { prefersOpenShadowPierce } from "../config/preset-generic-hosts";

const ALLOWED_INPUT_TYPES = new Set([
  "",
  "text",
  "search",
  "email",
  "url",
  "tel",
  "number",
]);

function parsePx(value: string): number {
  const n = parseFloat(value);
  return Number.isFinite(n) ? n : 0;
}

function area(el: HTMLElement): number {
  const r = el.getBoundingClientRect();
  return Math.max(0, r.width) * Math.max(0, r.height);
}

function isHiddenControl(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return true;
  const st = window.getComputedStyle(el);
  return (
    st.display === "none" ||
    st.visibility === "hidden" ||
    Number.parseFloat(st.opacity) === 0
  );
}

function visible(el: HTMLElement): boolean {
  if (isHiddenControl(el)) return false;
  const r = el.getBoundingClientRect();
  const minH = el instanceof HTMLInputElement ? 12 : 16;
  if (r.width < 20 || r.height < minH) return false;
  const st = window.getComputedStyle(el);
  if (st.visibility === "hidden" || st.display === "none") return false;
  if (st.pointerEvents === "none") return false;
  return true;
}

function inputTypeAllowed(input: HTMLInputElement): boolean {
  const t = (input.type || "text").toLowerCase();
  return ALLOWED_INPUT_TYPES.has(t);
}

function isReadonlyOrDisabled(el: HTMLElement): boolean {
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    if (el.disabled || el.readOnly) return true;
  }
  if (el.getAttribute("aria-disabled") === "true") return true;
  if (el.getAttribute("aria-readonly") === "true") return true;
  if (el.isContentEditable) {
    const ce = (el.getAttribute("contenteditable") || "").toLowerCase();
    if (ce === "false") return true;
  }
  return false;
}

/** 镜像 textarea / 不可见 input 旁的可视 contenteditable（GitHub Issue 等）。 */
function findVisibleContenteditablePartner(control: HTMLElement): HTMLElement | null {
  const shell =
    control.closest(
      'form, [role="form"], .comment-form, .CommentBox, [data-testid="issue-body"], [class*="Comment"], [class*="RichText"], [class*="reply"], [class*="Editor"], [class*="editor"]'
    ) ?? control.parentElement;
  if (!shell) return null;

  for (const node of shell.querySelectorAll(
    '[contenteditable="true"], [contenteditable=""], [contenteditable="plaintext-only"]'
  )) {
    if (!(node instanceof HTMLElement)) continue;
    if (node === control) continue;
    if (!node.isContentEditable) continue;
    if (isReadonlyOrDisabled(node)) continue;
    if (!visible(node)) continue;
    return node;
  }
  return null;
}

/** 嵌套 contenteditable 时取含当前焦点的最内层（避免 B 站等外壳顶出空白）。 */
function focusNestedContenteditableRoot(el: HTMLElement): HTMLElement {
  if (!el.isContentEditable) return el;
  let node = el;
  for (let depth = 0; depth < 12; depth++) {
    const active = document.activeElement;
    if (!(active instanceof Node) || !node.contains(active)) break;

    const candidates = [...node.querySelectorAll(
      '[contenteditable="true"], [contenteditable=""], [contenteditable="plaintext-only"]'
    )].filter(
      (c): c is HTMLElement =>
        c instanceof HTMLElement &&
        c !== node &&
        c.isContentEditable &&
        visible(c) &&
        (active === c || c.contains(active))
    );
    const deeper = candidates.find(
      (c) => !candidates.some((o) => o !== c && c.contains(o))
    );
    if (!deeper) break;
    node = deeper;
  }
  return node;
}

/** 将隐藏控件解析为可见的可编辑根。 */
export function preferVisibleEditableRoot(el: HTMLElement): HTMLElement {
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) {
    if (isHiddenControl(el) || area(el) < 400) {
      const partner = findVisibleContenteditablePartner(el);
      if (partner) return partner;
    }
  }
  return el;
}

/** 是否属于可挂 Tier B 浮标的可编辑控件（与是否聚焦无关）。 */
export function isOptimizableEditable(el: HTMLElement | null): el is HTMLElement {
  if (!el || !el.isConnected) return false;
  if (isReadonlyOrDisabled(el)) return false;
  if (!visible(el)) return false;

  if (el instanceof HTMLTextAreaElement) return true;

  if (el instanceof HTMLInputElement) {
    return inputTypeAllowed(el);
  }

  if (el.isContentEditable) {
    const ce = (el.getAttribute("contenteditable") || "").toLowerCase();
    if (ce === "false") return false;
    return true;
  }

  const role = (el.getAttribute("role") || "").toLowerCase();
  if (role === "textbox" && el.getAttribute("aria-multiline") === "true") {
    return true;
  }

  return false;
}

const EDITABLE_SELECTOR = [
  "textarea",
  'input:not([type=password]):not([type=hidden]):not([type=submit]):not([type=button])',
  '[contenteditable="true"]',
  '[contenteditable=""]',
  '[contenteditable="plaintext-only"]',
  '[role="textbox"][aria-multiline="true"]',
].join(", ");

/** 从事件目标或子节点向上解析可编辑根（含 contenteditable 宿主）。 */
export function resolveOptimizableEditableFromNode(
  node: EventTarget | null
): HTMLElement | null {
  if (!(node instanceof Element)) return null;

  if (node instanceof HTMLTextAreaElement || node instanceof HTMLInputElement) {
    if (!isOptimizableEditable(node) && !isReadonlyOrDisabled(node)) {
      const partner = findVisibleContenteditablePartner(node);
      if (partner && isOptimizableEditable(partner)) return partner;
    }
    if (isOptimizableEditable(node)) return preferVisibleEditableRoot(node);
    return null;
  }

  if (node instanceof HTMLElement && node.isContentEditable) {
    if (!isOptimizableEditable(node)) return null;
    const inner = focusNestedContenteditableRoot(node);
    return isOptimizableEditable(inner) ? inner : node;
  }

  const root = node.closest(EDITABLE_SELECTOR);
  if (!(root instanceof HTMLElement)) return null;

  let resolved = preferVisibleEditableRoot(root);
  if (resolved.isContentEditable) {
    resolved = focusNestedContenteditableRoot(resolved);
  }
  return isOptimizableEditable(resolved) ? resolved : null;
}

/** focus 事件：穿透 shadow 的 composedPath，取最贴近焦点的可编辑根。 */
export function resolveOptimizableEditableFromFocusEvent(
  event: FocusEvent
): HTMLElement | null {
  const direct = resolveOptimizableEditableFromNode(event.target);
  if (direct) return direct;

  for (const node of event.composedPath()) {
    const el = resolveOptimizableEditableFromNode(node);
    if (el) return el;
  }
  return null;
}

export type PierceShadowOptions = {
  pierceShadow?: boolean;
};

/** 预置站扫描 open shadow 内可编辑区（GEN-004 手测用；v2 主路径为 focus）。 */
export function collectOptimizableEditables(
  opts?: PierceShadowOptions
): HTMLElement[] {
  const hostname = typeof location !== "undefined" ? location.hostname : "";
  const pierce = opts?.pierceShadow ?? prefersOpenShadowPierce(hostname);
  const found: HTMLElement[] = [];

  const walk = (root: Document | ShadowRoot) => {
    for (const el of root.querySelectorAll(EDITABLE_SELECTOR)) {
      if (el instanceof HTMLElement) {
        const resolved = preferVisibleEditableRoot(el);
        if (isOptimizableEditable(resolved)) found.push(resolved);
      }
    }
    if (!pierce) return;
    const tree = root instanceof Document ? root.documentElement : root;
    if (!tree) return;
    for (const el of tree.querySelectorAll("*")) {
      if (el instanceof HTMLElement && el.shadowRoot) {
        walk(el.shadowRoot);
      }
    }
  };

  walk(document);
  return found;
}
