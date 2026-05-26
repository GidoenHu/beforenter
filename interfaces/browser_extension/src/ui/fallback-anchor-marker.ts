import {
  FLOATING_MARKER_CSS,
} from "./design-tokens";
import {
  MARKER_GAP_PX,
  computeMarkerFixedPosition,
  markerAnchorMode,
  measureFloatingMarkerSize,
  mountPaddingReserve,
  readComposerPaddingPx,
} from "./floating-marker-layout";

const HOST_ID = "beforenter-composer-marker-host";

function mountShadow(host: HTMLElement, size: number): ShadowRoot {
  if (host.shadowRoot) return host.shadowRoot;
  const root = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = FLOATING_MARKER_CSS;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.setAttribute("aria-label", "Beforenter：整理当前输入");
  btn.textContent = "B";
  root.append(style, btn);
  host.style.setProperty("--bn-size", `${size}px`);
  return root;
}

function bindActivate(shadow: ShadowRoot, onActivate: () => void): void {
  const btn = shadow.querySelector("button");
  if (!btn) return;
  /** 防止点击浮标时输入框先 blur，导致 focusout 拆掉 host、click 丢失 */
  btn.addEventListener("mousedown", (e) => {
    e.preventDefault();
    e.stopPropagation();
  });
  btn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
  });
  btn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    onActivate();
  });
}

/**
 * 相对当前聚焦可编辑区：右上锚定（对齐 padding；多行预留沟槽；单行框外）。
 */
export function mountComposerAnchoredFloatingMarker(
  composer: HTMLElement,
  onActivate: () => void
): () => void {
  const size = measureFloatingMarkerSize(composer);
  const gap = MARKER_GAP_PX;
  const mode = markerAnchorMode(composer);
  const releasePadding = mountPaddingReserve(composer, size, gap);

  const host = document.createElement("div");
  host.id = HOST_ID;
  host.setAttribute("data-beforenter", "marker-fallback");
  host.setAttribute("data-beforenter-anchor", mode);
  Object.assign(host.style, {
    position: "fixed",
    zIndex: "2147483646",
    width: `${size}px`,
    height: `${size}px`,
    pointerEvents: "auto",
    margin: "0",
    padding: "0",
    border: "none",
    background: "transparent",
  } as CSSStyleDeclaration);
  document.documentElement.appendChild(host);

  const shadow = mountShadow(host, size);
  bindActivate(shadow, onActivate);

  const position = () => {
    if (!composer.isConnected) return;
    const r = composer.getBoundingClientRect();
    const padding = readComposerPaddingPx(composer);
    const { left, top } = computeMarkerFixedPosition(
      r,
      padding,
      size,
      gap,
      mode
    );
    host.style.left = `${left}px`;
    host.style.top = `${top}px`;
  };
  position();

  let raf = 0;
  const schedule = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(position);
  };
  window.addEventListener("resize", schedule);
  document.addEventListener("scroll", schedule, true);
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(schedule) : null;
  ro?.observe(composer);

  return () => {
    window.removeEventListener("resize", schedule);
    document.removeEventListener("scroll", schedule, true);
    ro?.disconnect();
    cancelAnimationFrame(raf);
    releasePadding();
    host.remove();
  };
}
