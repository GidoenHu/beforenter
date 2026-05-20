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

export function openOptimizePanel(composer: HTMLElement): void {
  removePanel();

  const host = document.createElement("div");
  host.id = PANEL_ID;
  host.setAttribute("data-beforenter", "panel");
  Object.assign(host.style, {
    position: "fixed",
    zIndex: "2147483647",
    top: "12vh",
    right: "16px",
    width: "min(360px, calc(100vw - 32px))",
    maxHeight: "78vh",
    pointerEvents: "auto",
  } as CSSStyleDeclaration);
  document.documentElement.appendChild(host);

  const root = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = `
    .wrap {
      font: 14px/1.45 ui-sans-serif, system-ui, sans-serif;
      color: #e7e5e4;
      background: #1c1917;
      border: 1px solid #44403c;
      border-radius: 12px;
      box-shadow: 0 8px 32px rgba(0,0,0,.35);
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      max-height: inherit;
      box-sizing: border-box;
    }
    h2 { margin: 0; font-size: 15px; font-weight: 600; color: #fafaf9; }
    .muted { color: #a8a29e; font-size: 12px; }
    .box {
      background: #292524;
      border-radius: 8px;
      padding: 8px;
      white-space: pre-wrap;
      word-break: break-word;
      overflow: auto;
      max-height: 28vh;
      border: 1px solid #44403c;
    }
    .row { display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
    button {
      font: inherit;
      cursor: pointer;
      border-radius: 8px;
      padding: 8px 12px;
      border: 1px solid #57534e;
      background: #44403c;
      color: #fafaf9;
    }
    button.primary { background: #0f766e; border-color: #0d9488; }
    button:disabled { opacity: .55; cursor: not-allowed; }
  `;

  const wrap = document.createElement("div");
  wrap.className = "wrap";
  wrap.innerHTML = `
    <h2>Beforenter · 整理</h2>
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
    modes: ["clarity", "concise"],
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
