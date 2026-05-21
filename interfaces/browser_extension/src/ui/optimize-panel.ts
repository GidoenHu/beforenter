import {
  DEFAULT_OPTIMIZE_MODES,
  PANEL_DEFAULT_POSITION,
  STORAGE_KEYS,
  normalizeOptimizeModes,
} from "../config/extension-config";
import { LOCAL_OPTIMIZE_MODE_IDS } from "../presets/builtin-optimize-presets";
import { buildOptimizeModeChips } from "../presets/merge-optimize-catalog";
import { parseCustomModesFromStorage, type CustomOptimizeMode } from "../presets/custom-mode";
import {
  isExtensionContextInvalidatedError,
  isExtensionContextValid,
} from "../extension-context";
import type {
  BeforenterConnectionInfoResponse,
  BeforenterOptimizeMessage,
  BeforenterOptimizeResponse,
} from "../messages";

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

function resolveInitialOptimizeModes(
  stored: unknown,
  extraAllowedIds: readonly string[]
): string[] {
  if (Array.isArray(stored) && stored.every((x) => typeof x === "string")) {
    return normalizeOptimizeModes(stored as string[], extraAllowedIds);
  }
  return normalizeOptimizeModes([...DEFAULT_OPTIMIZE_MODES], extraAllowedIds);
}

async function saveOptimizeModes(modes: string[]): Promise<void> {
  try {
    await chrome.storage.local.set({
      [STORAGE_KEYS.optimizeModes]: modes,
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

  const textSnapshot = readComposerPlainText(composer);
  if (!textSnapshot.trim()) {
    return;
  }

  if (!isExtensionContextValid()) {
    return;
  }

  let conn: BeforenterConnectionInfoResponse;
  let pos: { left: number; top: number };
  let customModes: CustomOptimizeMode[];
  let optimizeModesStored: unknown;
  try {
    const [connRaw, panelPos, storageItems] = await Promise.all([
      chrome.runtime.sendMessage({
        type: "BEFORENTER_GET_CONNECTION_INFO",
      }) as Promise<unknown>,
      loadSavedPanelPosition(),
      chrome.storage.local.get([
        STORAGE_KEYS.customModes,
        STORAGE_KEYS.optimizeModes,
      ]),
    ]);
    conn = connRaw as BeforenterConnectionInfoResponse;
    pos = panelPos;
    customModes = parseCustomModesFromStorage(storageItems[STORAGE_KEYS.customModes]);
    optimizeModesStored = storageItems[STORAGE_KEYS.optimizeModes];
  } catch (e: unknown) {
    if (isExtensionContextInvalidatedError(e) || !isExtensionContextValid()) {
      return;
    }
    throw e;
  }

  const extraModeIds = customModes.map((c) => c.id);
  const initialModes = resolveInitialOptimizeModes(optimizeModesStored, extraModeIds);
  const initialSet = new Set(initialModes);

  const profile =
    conn.activeProfile === "byok" || conn.activeProfile === "local"
      ? conn.activeProfile
      : "local";
  const byokReady = conn?.activeProfile === "byok" ? conn.byokReady === true : true;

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
    .modes-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .chip {
      font: inherit;
      cursor: pointer;
      border-radius: 999px;
      padding: 6px 12px;
      border: 1px solid rgba(255,255,255,.15);
      background: rgba(68, 64, 60, 0.45);
      color: #e7e5e4;
    }
    .chip[aria-pressed="true"] {
      border-color: rgba(45, 212, 191, 0.65);
      background: rgba(15, 118, 110, 0.45);
      color: #ecfdf5;
    }
    .remember {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      color: #a8a29e;
      user-select: none;
    }
    .remember input { cursor: pointer; }
    .box {
      background: rgba(41, 37, 36, 0.55);
      border-radius: 8px;
      padding: 8px;
      white-space: pre-wrap;
      word-break: break-word;
      overflow: auto;
      max-height: 28vh;
      border: 1px solid rgba(255,255,255,.06);
      min-height: 2.5em;
    }
    .row { display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
    button.action {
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
    <div class="muted" id="profile-hint"></div>
    <div class="muted" id="route-desc"></div>
    <div class="muted" style="margin-bottom:2px">整理模式</div>
    <div class="modes-row" id="modes-row"></div>
    <label class="remember"><input type="checkbox" id="remember" />记住本次所选模式（写入本机扩展存储）</label>
    <div class="muted" id="st">就绪。</div>
    <div>
      <div class="muted" style="margin-bottom:4px">整理后预览</div>
      <div class="box" id="out">（尚未请求）</div>
    </div>
    <div class="row">
      <button type="button" class="action" id="close">关闭</button>
      <button type="button" class="action primary" id="run">开始整理</button>
      <button type="button" class="action" id="apply" disabled>替换到输入框</button>
    </div>
  `;
  root.append(style, wrap);

  const profileHint = wrap.querySelector("#profile-hint") as HTMLElement;
  const routeDesc = wrap.querySelector("#route-desc") as HTMLElement;
  const idleNote = "打开后<strong>不会</strong>自动请求；请选择模式后点「开始整理」。";
  if (profile === "byok") {
    profileHint.innerHTML = `当前连接：<strong>BYOK</strong>（OpenAI 兼容 <code>/chat/completions</code>）。${idleNote}`;
    routeDesc.innerHTML = byokReady
      ? "仅在点击「开始整理」后由扩展后台携带密钥请求第三方；页面脚本不读取 API Key。"
      : '<span style="color:#fbbf24">BYOK 未就绪：请打开扩展<strong>选项页</strong>填写 Base URL、Model 与 API Key，并授予该端点主机权限。</span>';
  } else {
    profileHint.innerHTML = `当前连接：<strong>本机</strong>（<code>/api/optimize</code>，需已启动 uvicorn）。${idleNote}`;
    routeDesc.textContent =
      "请求发往本机 API；LLM 与引擎密钥仍在 Python 进程的 config.yaml（扩展不持有）。自定义整理模式仅在 BYOK 下按模板生效；本机路径只会使用内置 id（clarity / concise）。";
  }

  const modesRow = wrap.querySelector("#modes-row") as HTMLElement;
  for (const chipDef of buildOptimizeModeChips(customModes)) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip";
    chip.dataset.mode = chipDef.id;
    chip.setAttribute("role", "checkbox");
    const on = initialSet.has(chipDef.id);
    chip.setAttribute("aria-pressed", on ? "true" : "false");
    chip.textContent = chipDef.label;
    chip.addEventListener("click", () => {
      const pressed = chip.getAttribute("aria-pressed") === "true";
      const next = !pressed;
      if (!next) {
        const anyOther = [...modesRow.querySelectorAll<HTMLElement>(".chip")].some(
          (c) => c !== chip && c.getAttribute("aria-pressed") === "true"
        );
        if (!anyOther) return;
      }
      chip.setAttribute("aria-pressed", next ? "true" : "false");
    });
    modesRow.appendChild(chip);
  }

  const getSelectedModes = (): string[] =>
    [...modesRow.querySelectorAll<HTMLElement>('.chip[aria-pressed="true"]')]
      .map((c) => c.dataset.mode)
      .filter((m): m is string => typeof m === "string" && m.length > 0);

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
  const runBtn = wrap.querySelector("#run") as HTMLButtonElement;
  const applyBtn = wrap.querySelector("#apply") as HTMLButtonElement;
  const rememberEl = wrap.querySelector("#remember") as HTMLInputElement;

  if (profile === "byok" && !byokReady) {
    runBtn.disabled = true;
    st.textContent = "BYOK 未就绪：无法整理。";
  }

  const close = () => removePanel();
  closeBtn.addEventListener("click", close);

  applyBtn.addEventListener("click", () => {
    if (applyBtn.disabled) return;
    const t = (out.textContent ?? "").trim();
    if (!t || t === "…") return;
    writeComposerPlainText(composer, t);
    close();
  });

  const runOptimize = () => {
    const selected = getSelectedModes();
    const modes = normalizeOptimizeModes(selected, extraModeIds);
    const onlyCustomLocal =
      profile === "local" &&
      selected.length > 0 &&
      selected.every((m) => !LOCAL_OPTIMIZE_MODE_IDS.has(m));

    if (profile === "byok" && !byokReady) {
      st.textContent = "BYOK 未就绪：请先在选项页完成配置。";
      return;
    }

    void (async () => {
      if (rememberEl.checked) {
        await saveOptimizeModes(modes);
      }

      st.textContent = onlyCustomLocal
        ? "本机路径将忽略纯自定义模式并回退内置；正在请求本机 API…"
        : profile === "byok"
          ? "请求 BYOK…"
          : "请求本机 API…";
      out.textContent = "…";
      runBtn.disabled = true;
      applyBtn.disabled = true;

      const msg: BeforenterOptimizeMessage = {
        type: "BEFORENTER_OPTIMIZE",
        text: textSnapshot,
        modes,
        context: "",
      };

      try {
        const raw: unknown = await chrome.runtime.sendMessage(msg);
        const res = raw as BeforenterOptimizeResponse;
        if (!res || typeof res !== "object") {
          st.textContent = "响应异常。";
          out.textContent = "";
          runBtn.disabled = false;
          return;
        }
        if (!res.ok) {
          st.textContent = `失败：${res.error}`;
          out.textContent = "";
          runBtn.disabled = false;
          return;
        }
        st.textContent = "完成。可预览后替换；也可改模式再点「开始整理」。";
        out.textContent = res.optimized;
        applyBtn.disabled = false;
        runBtn.disabled = false;
      } catch (e: unknown) {
        if (isExtensionContextInvalidatedError(e) || !isExtensionContextValid()) {
          st.textContent = "扩展已重载，本页脚本已失效：请刷新页面后再试。";
        } else {
          st.textContent = `失败：${e instanceof Error ? e.message : String(e)}`;
        }
        out.textContent = "";
        runBtn.disabled = false;
      }
    })();
  };

  runBtn.addEventListener("click", runOptimize);
}
