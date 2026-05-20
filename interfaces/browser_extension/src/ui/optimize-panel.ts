import {
  DEFAULT_OPTIMIZE_MODES,
  PANEL_DEFAULT_POSITION,
  STORAGE_KEYS,
} from "../config/extension-config";
import type { BeforenterOptimizeMessage, BeforenterOptimizeResponse } from "../messages";

const PANEL_ID = "beforenter-optimize-panel-host";

function readComposerPlainText(el: HTMLElement): string {
  if (el instanceof HTMLTextAreaElement) return el.value;
  return el.innerText?.replace(/\u00a0/g, " ") ?? "";
}

function writeComposerPlainText(el: HTMLElement, text: string): void {
  if (el instanceof HTMLTextAreaElement) {
    el.value = text;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    return;
  }
  el.focus();
  const sel = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(el);
  sel?.removeAllRanges();
  sel?.addRange(range);
  document.execCommand("insertText", false, text);
}

function removePanel(): void {
  document.getElementById(PANEL_ID)?.remove();
}

function clampPanelPosition(
  host: HTMLElement,
  left: number,
  top: number
): { left: number; top: number } {
  const pad = 8;
  const rect = host.getBoundingClientRect();
  const w = rect.width || Math.min(360, window.innerWidth - 32);
  const h = rect.height || 200;
  const maxL = window.innerWidth - w - pad;
  const maxT = window.innerHeight - h - pad;
  return {
    left: Math.min(Math.max(pad, left), Math.max(pad, maxL)),
    top: Math.min(Math.max(pad, top), Math.max(pad, maxT)),
  };
}

async function loadSavedPanelPosition(): Promise<{ left: number; top: number }> {
  const def = PANEL_DEFAULT_POSITION();
  try {
    const items = await chrome.storage.local.get(STORAGE_KEYS.panelRect);
    const raw = items[STORAGE_KEYS.panelRect] as unknown;
    if (
      raw &&
      typeof raw === "object" &&
      typeof (raw as { left?: unknown }).left === "number" &&
      typeof (raw as { top?: unknown }).top === "number"
    ) {
      return {
        left: (raw as { left: number }).left,
        top: (raw as { top: number }).top,
      };
    }
  } catch {
    /* ignore */
  }
  return def;
}

async function savePanelPosition(left: number, top: number): Promise<void> {
  try {
    await chrome.storage.local.set({
      [STORAGE_KEYS.panelRect]: { left, top },
    });
  } catch {
    /* ignore */
  }
}

export function openOptimizePanel(composer: HTMLElement): void {
  void openOptimizePanelAsync(composer);
}

async function openOptimizePanelAsync(composer: HTMLElement): Promise<void> {
  removePanel();

  const pos = await loadSavedPanelPosition();

  const host = document.createElement("div");
  host.id = PANEL_ID;
  host.setAttribute("data-beforenter", "panel");
  Object.assign(host.style, {
    position: "fixed",
    zIndex: "2147483647",
    left: `${pos.left}px`,
    top: `${pos.top}px`,
    width: "min(360px, calc(100vw - 32px))",
    maxHeight: "78vh",
    pointerEvents: "auto",
    right: "auto",
  } as CSSStyleDeclaration);
  document.documentElement.appendChild(host);

  const root = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = `
    .wrap {
      font: 14px/1.45 ui-sans-serif, system-ui, sans-serif;
      color: #e7e5e4;
      background: rgba(28, 25, 23, 0.62);
      backdrop-filter: blur(16px) saturate(1.2);
      -webkit-backdrop-filter: blur(16px) saturate(1.2);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 14px;
      box-shadow: 0 12px 40px rgba(0, 0, 0, 0.45);
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      max-height: inherit;
      box-sizing: border-box;
    }
    h2 {
      margin: 0;
      font-size: 15px;
      font-weight: 600;
      color: #fafaf9;
      cursor: grab;
      user-select: none;
      padding: 4px 2px 8px;
      border-bottom: 1px solid rgba(255,255,255,.08);
    }
    h2:active { cursor: grabbing; }
    .muted { color: #a8a29e; font-size: 12px; }
    .box {
      background: rgba(41, 37, 36, 0.55);
      border-radius: 8px;
      padding: 8px;
      white-space: pre-wrap;
      word-break: break-word;
      overflow: auto;
      max-height: 28vh;
      border: 1px solid rgba(255,255,255,.06);
    }
    .row { display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
    button {
      font: inherit;
      cursor: pointer;
      border-radius: 8px;
      padding: 8px 12px;
      border: 1px solid rgba(255,255,255,.12);
      background: rgba(68, 64, 60, 0.75);
      color: #fafaf9;
    }
    button.primary { background: rgba(15, 118, 110, 0.92); border-color: rgba(13, 148, 136, 0.9); }
    button:disabled { opacity: .55; cursor: not-allowed; }
    code { font-size: 11px; background: rgba(0,0,0,.2); padding: 1px 4px; border-radius: 4px; }
  `;

  const wrap = document.createElement("div");
  wrap.className = "wrap";
  wrap.innerHTML = `
    <h2 class="drag-handle">Beforenter · 整理</h2>
    <div class="muted">调用本机 <code>/api/optimize</code>（需已启动 uvicorn）。</div>
    <div class="muted" id="st">准备中…</div>
    <div>
      <div class="muted" style="margin-bottom:4px">整理后</div>
      <div class="box" id="out"></div>
    </div>
    <div class="row">
      <button type="button" id="close">关闭</button>
      <button type="button" class="primary" id="apply" disabled>替换到输入框</button>
    </div>
  `;
  root.append(style, wrap);

  const dragHandle = wrap.querySelector("h2.drag-handle") as HTMLElement;
  let drag = false;
  let sx = 0;
  let sy = 0;
  let baseL = 0;
  let baseT = 0;

  const applyClampFromHost = () => {
    const curL = parseFloat(host.style.left) || 0;
    const curT = parseFloat(host.style.top) || 0;
    const c = clampPanelPosition(host, curL, curT);
    host.style.left = `${c.left}px`;
    host.style.top = `${c.top}px`;
    return c;
  };

  const onWindowMove = (e: PointerEvent) => {
    if (!drag) return;
    const nl = baseL + e.clientX - sx;
    const nt = baseT + e.clientY - sy;
    host.style.left = `${nl}px`;
    host.style.top = `${nt}px`;
    host.style.right = "auto";
    applyClampFromHost();
  };

  const endDrag = (e: PointerEvent) => {
    window.removeEventListener("pointermove", onWindowMove);
    if (!drag) return;
    drag = false;
    try {
      dragHandle.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    const c = applyClampFromHost();
    void savePanelPosition(c.left, c.top);
  };

  dragHandle.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    drag = true;
    dragHandle.setPointerCapture(e.pointerId);
    const br = host.getBoundingClientRect();
    sx = e.clientX;
    sy = e.clientY;
    baseL = br.left;
    baseT = br.top;
    window.addEventListener("pointermove", onWindowMove);
    window.addEventListener("pointerup", endDrag, { once: true });
  });
  dragHandle.addEventListener("pointercancel", () => {
    drag = false;
    window.removeEventListener("pointermove", onWindowMove);
  });

  requestAnimationFrame(() => {
    const c = applyClampFromHost();
    host.style.left = `${c.left}px`;
    host.style.top = `${c.top}px`;
  });

  const st = wrap.querySelector("#st") as HTMLElement;
  const out = wrap.querySelector("#out") as HTMLElement;
  const closeBtn = wrap.querySelector("#close") as HTMLButtonElement;
  const applyBtn = wrap.querySelector("#apply") as HTMLButtonElement;

  const close = () => removePanel();
  closeBtn.addEventListener("click", close);

  applyBtn.addEventListener("click", () => {
    const t = out.textContent ?? "";
    if (t) writeComposerPlainText(composer, t);
    close();
  });

  const source = readComposerPlainText(composer);
  if (!source.trim()) {
    st.textContent = "输入框为空。";
    return;
  }

  st.textContent = "请求本机 API…";
  const msg: BeforenterOptimizeMessage = {
    type: "BEFORENTER_OPTIMIZE",
    text: source,
    modes: [...DEFAULT_OPTIMIZE_MODES],
    context: "",
  };

  void chrome.runtime
    .sendMessage(msg)
    .then((raw: unknown) => {
      const res = raw as BeforenterOptimizeResponse;
      if (!res || typeof res !== "object") {
        st.textContent = "响应异常。";
        return;
      }
      if (!res.ok) {
        st.textContent = `失败：${res.error}`;
        return;
      }
      st.textContent = "完成。可预览后替换。";
      out.textContent = res.optimized;
      applyBtn.disabled = false;
    })
    .catch((e: unknown) => {
      st.textContent = `失败：${e instanceof Error ? e.message : String(e)}`;
    });
}
