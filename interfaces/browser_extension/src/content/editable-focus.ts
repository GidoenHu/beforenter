import {
  isOptimizableEditable,
  resolveOptimizableEditableFromNode,
} from "./long-text-detector";

/** 穿透 open shadow 链，取真实 focused 节点。 */
export function getDeepActiveElement(doc: Document = document): Element | null {
  let el: Element | null = doc.activeElement;
  while (el instanceof HTMLElement && el.shadowRoot) {
    const inner = el.shadowRoot.activeElement;
    if (!inner || inner === el) break;
    el = inner;
  }
  return el;
}

/** 当前焦点下的可优化输入根（供 focusin 补检与 pointerdown 回退）。 */
export function resolveFocusedOptimizableEditable(): HTMLElement | null {
  const el = resolveOptimizableEditableFromNode(getDeepActiveElement());
  if (!el || !isOptimizableEditable(el)) return null;
  return el;
}
