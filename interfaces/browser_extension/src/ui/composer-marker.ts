import {
  findToolbarInsertAnchor,
  type ComposerMountContext,
} from "../adapters/chatgpt-dom";

const HOST_ID = "beforenter-composer-marker-host";
const SIZE = 28;
const PAD = 10;

function mountShadow(host: HTMLElement): ShadowRoot {
  if (host.shadowRoot) return host.shadowRoot;
  const root = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = `
    button {
      all: unset;
      box-sizing: border-box;
      width: ${SIZE}px;
      height: ${SIZE}px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      font: 700 11px/1 ui-sans-serif, system-ui, sans-serif;
      color: #ecfdf5;
      background: linear-gradient(145deg, #0f766e, #14b8a6);
      box-shadow: 0 1px 4px rgba(0,0,0,.28);
      border: 1px solid rgba(255,255,255,.25);
    }
    button:hover { filter: brightness(1.07); }
    button:focus-visible { outline: 2px solid #5eead4; outline-offset: 2px; }
  `;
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

/** 与原生语音/发送同一工具栏行（主路径）。 */
function mountInToolbar(
  ctx: Extract<ComposerMountContext, { kind: "toolbar" }>,
  onActivate: () => void
): () => void {
  const host = document.createElement("div");
  host.id = HOST_ID;
  host.setAttribute("data-beforenter", "marker");
  Object.assign(host.style, {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: "0",
    width: `${SIZE}px`,
    height: `${SIZE}px`,
    margin: "0 4px 0 0",
    padding: "0",
    verticalAlign: "middle",
    position: "relative",
    zIndex: "2",
    pointerEvents: "auto",
  } as CSSStyleDeclaration);

  const shadow = mountShadow(host);
  bindActivate(shadow, onActivate);

  const insert = () => {
    if (!ctx.toolbar.isConnected || !ctx.send.isConnected) return;
    if (!ctx.toolbar.contains(ctx.send)) return;
    const anchor = findToolbarInsertAnchor(ctx.toolbar, ctx.send);
    if (!ctx.toolbar.contains(anchor)) return;
    const parent = anchor.parentNode;
    if (!parent) return;
    try {
      // insertBefore 要求 anchor 必须是 parent 的直接子节点；按钮常在 toolbar 的内层 flex 里。
      if (host.parentNode !== parent || host.nextElementSibling !== anchor) {
        parent.insertBefore(host, anchor);
      }
    } catch {
      /* DOM 结构异常时避免 MutationObserver 连环抛错 */
    }
  };
  insert();

  const mo = new MutationObserver(() => insert());
  mo.observe(ctx.toolbar, { subtree: true, childList: true });

  return () => {
    mo.disconnect();
    host.remove();
  };
}

/** 无法解析工具栏时的回退：相对 composer 视口右下角。 */
function mountComposerFallback(composer: HTMLElement, onActivate: () => void): () => void {
  const host = document.createElement("div");
  host.id = HOST_ID;
  host.setAttribute("data-beforenter", "marker-fallback");
  Object.assign(host.style, {
    position: "fixed",
    zIndex: "2147483646",
    width: `${SIZE}px`,
    height: `${SIZE}px`,
    pointerEvents: "auto",
    margin: "0",
    padding: "0",
    border: "none",
    background: "transparent",
  } as CSSStyleDeclaration);
  document.documentElement.appendChild(host);

  const shadow = mountShadow(host);
  bindActivate(shadow, onActivate);

  const position = () => {
    const r = composer.getBoundingClientRect();
    let left = r.right - SIZE - PAD;
    let top = r.bottom - SIZE - PAD;
    left = Math.max(PAD, Math.min(left, window.innerWidth - SIZE - PAD));
    top = Math.max(PAD, Math.min(top, window.innerHeight - SIZE - PAD));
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
    host.remove();
  };
}

export function mountComposerAction(
  ctx: ComposerMountContext,
  onActivate: () => void
): () => void {
  if (ctx.kind === "toolbar") return mountInToolbar(ctx, onActivate);
  return mountComposerFallback(ctx.composer, onActivate);
}
