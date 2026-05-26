import {
  findToolbarInsertAnchor,
  type ComposerMountContext,
} from "../adapters/chatgpt-dom";
import { applyToolbarMarkerHostVars } from "../adapters/toolbar-button-metrics";
import {
  FLOATING_MARKER_CSS,
  FLOATING_MARKER_SIZE_PX,
  TOOLBAR_MARKER_CSS,
} from "./design-tokens";
import { mountComposerAnchoredFloatingMarker } from "./fallback-anchor-marker";

const HOST_ID = "beforenter-composer-marker-host";

function mountShadow(host: HTMLElement, css: string): ShadowRoot {
  if (host.shadowRoot) return host.shadowRoot;
  const root = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = css;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.setAttribute("aria-label", "Beforenter：整理当前输入");
  btn.textContent = "B";
  root.append(style, btn);
  return root;
}

function bindActivate(shadow: ShadowRoot, onActivate: () => void): void {
  const btn = shadow.querySelector("button");
  btn?.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    onActivate();
  });
}

/** 与原生语音/发送同一工具栏行（主路径）；尺寸随参考钮量测。 */
function mountInToolbar(
  ctx: Extract<ComposerMountContext, { kind: "toolbar" }>,
  onActivate: () => void
): () => void {
  const host = document.createElement("div");
  host.id = HOST_ID;
  host.setAttribute("data-beforenter", "marker");
  host.setAttribute("data-beforenter-variant", "toolbar");

  const shadow = mountShadow(host, TOOLBAR_MARKER_CSS);
  bindActivate(shadow, onActivate);

  const syncMetrics = () => {
    if (!ctx.send.isConnected) return;
    applyToolbarMarkerHostVars(host, ctx.send);
  };

  const insert = () => {
    if (!ctx.toolbar.isConnected || !ctx.send.isConnected) return;
    if (!ctx.toolbar.contains(ctx.send)) return;
    const anchor = findToolbarInsertAnchor(ctx.toolbar, ctx.send);
    if (!ctx.toolbar.contains(anchor)) return;
    const parent = anchor.parentNode;
    if (!parent) return;
    try {
      if (host.parentNode !== parent || host.nextElementSibling !== anchor) {
        parent.insertBefore(host, anchor);
      }
      syncMetrics();
    } catch {
      /* DOM 结构异常时避免 MutationObserver 连环抛错 */
    }
  };

  insert();
  syncMetrics();

  const mo = new MutationObserver(() => insert());
  mo.observe(ctx.toolbar, { subtree: true, childList: true });

  const ro =
    typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(() => {
          syncMetrics();
        })
      : null;
  ro?.observe(ctx.send);

  return () => {
    mo.disconnect();
    ro?.disconnect();
    host.remove();
  };
}

export function mountComposerAction(
  ctx: ComposerMountContext,
  onActivate: () => void
): () => void {
  if (ctx.kind === "toolbar") return mountInToolbar(ctx, onActivate);
  return mountComposerAnchoredFloatingMarker(ctx.composer, onActivate);
}
