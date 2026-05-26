import {
  DEFAULT_OPTIMIZE_MODES,
  PANEL_DEFAULT_POSITION,
  STORAGE_KEYS,
  normalizeOptimizeModes,
} from "../config/extension-config";
import { LOCAL_OPTIMIZE_MODE_IDS } from "../presets/builtin-optimize-presets";
import { buildOptimizeModeChips } from "../presets/merge-optimize-catalog";
import { parseCustomModesFromStorage, type CustomOptimizeMode } from "../presets/custom-mode";
import { buildOptimizePanelCss } from "./design-tokens";
import { createHelpButton } from "./help-tip";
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
  style.textContent = buildOptimizePanelCss();

  const wrap = document.createElement("div");
  wrap.className = "wrap";
  wrap.innerHTML = `
    <div class="panel-head">
      <h2 class="drag-handle">Beforenter · 整理</h2>
      <span class="route-badge" id="route-badge"></span>
      <span id="panel-help-slot"></span>
    </div>
    <div class="inline-alert" id="route-alert" hidden></div>
    <div class="muted" style="margin-bottom:2px">整理模式</div>
    <div class="modes-row" id="modes-row"></div>
    <label class="remember"><input type="checkbox" id="remember" />记住所选模式</label>
    <div class="muted" id="st">就绪</div>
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

  const routeBadge = wrap.querySelector("#route-badge") as HTMLElement;
  const routeAlert = wrap.querySelector("#route-alert") as HTMLElement;
  const helpSlot = wrap.querySelector("#panel-help-slot") as HTMLElement;

  const panelHelpBody =
    profile === "byok"
      ? `<p>打开浮层<strong>不会</strong>自动请求。选好模式后点「开始整理」。</p>
         <p>请求走 OpenAI 兼容 <code>/chat/completions</code>；密钥仅由扩展后台读取，页面脚本不接触 API Key。</p>
         <p>自定义整理模式按你在选项页配置的模板拼装；与内置 mode 同 id 时覆盖内置。</p>`
      : `<p>打开浮层<strong>不会</strong>自动请求。选好模式后点「开始整理」。</p>
         <p>请求发往本机 <code>/api/optimize</code>（需已启动 uvicorn）。引擎与密钥在 Python <code>config.yaml</code>，扩展不持有。</p>
         <p>本机路径仅使用内置 mode id（如 clarity / concise）；自定义 mode 仅在 BYOK 下生效。</p>`;

  helpSlot.appendChild(
    createHelpButton("整理说明", "Beforenter · 整理", panelHelpBody)
  );

  if (profile === "byok") {
    routeBadge.textContent = byokReady ? "BYOK · 就绪" : "BYOK · 未就绪";
    routeBadge.classList.toggle("warn", !byokReady);
    if (!byokReady) {
      routeAlert.hidden = false;
      routeAlert.textContent =
        "请打开扩展选项页完成 BYOK 配置并授予端点权限，然后再点「开始整理」。";
    }
  } else {
    routeBadge.textContent = "本机 API";
    routeBadge.classList.remove("warn");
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

  const dragHandle = wrap.querySelector(".panel-head h2.drag-handle") as HTMLElement;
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
        st.textContent = "完成。可「替换到输入框」，或改模式后再整理。";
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
