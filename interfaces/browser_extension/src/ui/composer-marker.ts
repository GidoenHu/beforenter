const HOST_ID = "beforenter-composer-marker-host";
const SIZE = 28;
const PAD = 10;

function ensureHost(): HTMLElement {
  let host = document.getElementById(HOST_ID) as HTMLElement | null;
  if (!host) {
    host = document.createElement("div");
    host.id = HOST_ID;
    host.setAttribute("data-beforenter", "marker");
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
  }
  return host;
}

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

function positionHost(host: HTMLElement, composer: HTMLElement): void {
  const r = composer.getBoundingClientRect();
  let left = r.right - SIZE - PAD;
  let top = r.bottom - SIZE - PAD;
  left = Math.max(PAD, Math.min(left, window.innerWidth - SIZE - PAD));
  top = Math.max(PAD, Math.min(top, window.innerHeight - SIZE - PAD));
  host.style.left = `${left}px`;
  host.style.top = `${top}px`;
}

/**
 * 在输入框视口右下角附近挂载小圆钮（Grammarly 式）；随滚动/缩放更新位置。
 */
export function mountComposerMarker(
  composer: HTMLElement,
  onActivate: () => void
): () => void {
  const host = ensureHost();
  const shadow = mountShadow(host);
  const btn = shadow.querySelector("button");
  btn?.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    onActivate();
  });

  const update = () => positionHost(host, composer);
  update();

  let raf = 0;
  const schedule = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(update);
  };

  window.addEventListener("resize", schedule);
  document.addEventListener("scroll", schedule, true);

  let ro: ResizeObserver | null = null;
  if (typeof ResizeObserver !== "undefined") {
    ro = new ResizeObserver(schedule);
    ro.observe(composer);
  }

  return () => {
    window.removeEventListener("resize", schedule);
    document.removeEventListener("scroll", schedule, true);
    ro?.disconnect();
    cancelAnimationFrame(raf);
    host.remove();
  };
}
