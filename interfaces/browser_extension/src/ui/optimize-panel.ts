import {
  DEFAULT_OPTIMIZE_MODE,
  PANEL_DEFAULT_POSITION,
  STORAGE_KEYS,
  normalizeOptimizeModeId,
  resolveStoredOptimizeModeId,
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
import {
  readEditablePlainText,
  writeEditablePlainText,
} from "../content/editable-text";
import type {
  BeforenterConnectionInfoResponse,
  BeforenterOptimizeMessage,
  BeforenterOptimizeResponse,
} from "../messages";

const PANEL_ID = "beforenter-optimize-panel-host";

/** 当前浮层绑定的可编辑区；用于同一控件上再次点 B 时关闭。 */
let activePanelComposer: HTMLElement | null = null;

function removePanel(): void {
  document.getElementById(PANEL_ID)?.remove();
  activePanelComposer = null;
}

function isPanelOpenFor(composer: HTMLElement): boolean {
  return (
    activePanelComposer === composer &&
    document.getElementById(PANEL_ID) !== null
  );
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

async function saveOptimizeModeId(modeId: string): Promise<void> {
  try {
    await chrome.storage.local.set({
      [STORAGE_KEYS.optimizeModeId]: modeId,
    });
  } catch {
    /* ignore */
  }
}

/** 打开整理浮层；若已针对同一输入框打开，则再次调用时关闭（与浮层内「关闭」等效）。 */
export function openOptimizePanel(composer: HTMLElement): void {
  if (isPanelOpenFor(composer)) {
    removePanel();
    return;
  }
  void openOptimizePanelAsync(composer);
}

async function openOptimizePanelAsync(composer: HTMLElement): Promise<void> {
  removePanel();

  const textSnapshot = readEditablePlainText(composer);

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
        STORAGE_KEYS.optimizeModeId,
        STORAGE_KEYS.optimizeModes,
      ]),
    ]);
    conn = connRaw as BeforenterConnectionInfoResponse;
    pos = panelPos;
    customModes = parseCustomModesFromStorage(storageItems[STORAGE_KEYS.customModes]);
    optimizeModesStored =
      storageItems[STORAGE_KEYS.optimizeModeId] ?? storageItems[STORAGE_KEYS.optimizeModes];
  } catch (e: unknown) {
    if (isExtensionContextInvalidatedError(e) || !isExtensionContextValid()) {
      return;
    }
    throw e;
  }

  const extraModeIds = customModes.map((c) => c.id);
  const initialModeId = resolveStoredOptimizeModeId(optimizeModesStored, extraModeIds);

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
  activePanelComposer = composer;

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
    <div class="endpoint-row" id="endpoint-row" hidden>
      <label class="muted" for="endpoint-select">模型连接</label>
      <select id="endpoint-select" class="endpoint-select"></select>
    </div>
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

  const endpointRow = wrap.querySelector("#endpoint-row") as HTMLElement;
  const endpointSelect = wrap.querySelector("#endpoint-select") as HTMLSelectElement;

  const refreshByokBadge = (): void => {
    if (profile !== "byok") return;
    const id = endpointSelect.value;
    const ep = conn.panelEndpoints.find((e) => e.id === id);
    if (!ep) {
      routeBadge.textContent = "BYOK · 未配置";
      routeBadge.classList.add("warn");
      return;
    }
    routeBadge.textContent = ep.runnable ? ep.label : `${ep.label} · 未就绪`;
    routeBadge.classList.toggle("warn", !ep.runnable);
  };

  if (profile === "byok") {
    endpointRow.hidden = false;
    const enabled = conn.panelEndpoints.filter((e) => e.enabledInPanel);
    endpointSelect.replaceChildren();
    if (enabled.length === 0) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = "请先在选项页添加并启用连接";
      endpointSelect.append(opt);
      routeAlert.hidden = false;
      routeAlert.textContent = "选项页 → BYOK 连接：添加端点并打开「在整理浮层中显示」。";
    } else {
      for (const ep of enabled) {
        const opt = document.createElement("option");
        opt.value = ep.id;
        opt.textContent = ep.runnable ? ep.label : `${ep.label}（未就绪）`;
        endpointSelect.append(opt);
      }
      const active =
        conn.activeEndpointId && enabled.some((e) => e.id === conn.activeEndpointId)
          ? conn.activeEndpointId
          : enabled[0].id;
      endpointSelect.value = active;
    }
    endpointSelect.addEventListener("change", () => {
      const id = endpointSelect.value;
      if (!id) return;
      void chrome.storage.local.set({ [STORAGE_KEYS.byokActiveEndpointId]: id }).then(() => {
        conn.activeEndpointId = id;
        refreshByokBadge();
        routeAlert.hidden = true;
      });
    });
    refreshByokBadge();
    if (!byokReady) {
      routeAlert.hidden = false;
      routeAlert.textContent =
        "当前连接未就绪：请检查 Base URL、Model 与 API Key（本机 Ollama 可用占位密钥 ollama）。";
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
    chip.setAttribute("role", "radio");
    chip.setAttribute("aria-checked", chipDef.id === initialModeId ? "true" : "false");
    chip.textContent = chipDef.label;
    chip.addEventListener("click", () => {
      for (const c of modesRow.querySelectorAll<HTMLElement>(".chip")) {
        c.setAttribute("aria-checked", "false");
      }
      chip.setAttribute("aria-checked", "true");
    });
    modesRow.appendChild(chip);
  }

  const getSelectedModeId = (): string => {
    const on = modesRow.querySelector<HTMLElement>('.chip[aria-checked="true"]');
    const id = on?.dataset.mode;
    return normalizeOptimizeModeId(
      typeof id === "string" && id ? id : DEFAULT_OPTIMIZE_MODE,
      extraModeIds
    );
  };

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
  } else if (!textSnapshot.trim()) {
    st.textContent = "输入框为空：请先输入内容，再点「开始整理」。";
    out.textContent = "（暂无内容）";
  }

  const close = () => removePanel();
  closeBtn.addEventListener("click", close);

  applyBtn.addEventListener("click", () => {
    if (applyBtn.disabled) return;
    const t = (out.textContent ?? "").trim();
    if (!t || t === "…") return;
    writeEditablePlainText(composer, t);
    close();
  });

  const runOptimize = () => {
    const modeId = getSelectedModeId();
    const onlyCustomLocal = profile === "local" && !LOCAL_OPTIMIZE_MODE_IDS.has(modeId);

    const epReady =
      profile !== "byok" ||
      conn.panelEndpoints.some(
        (e) => e.id === endpointSelect.value && e.runnable && e.enabledInPanel
      );

    if (profile === "byok" && !epReady) {
      st.textContent = "BYOK 未就绪：请先在选项页完成配置。";
      return;
    }

    if (!textSnapshot.trim()) {
      st.textContent = "请先在输入框中输入要整理的内容。";
      return;
    }

    void (async () => {
      if (rememberEl.checked) {
        await saveOptimizeModeId(modeId);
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
        modeId,
        context: "",
        endpointId:
          profile === "byok" && endpointSelect.value ? endpointSelect.value : undefined,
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
