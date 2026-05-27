/**
 * BYOK 多套连接选项区（Cursor Models 式列表 + 启用开关 + 测试连接）。
 */

import { STORAGE_KEYS } from "../config/extension-config";
import type { BeforenterTestByokResponse } from "../messages";
import {
  BYOK_ENDPOINT_PRESETS,
  endpointIsRunnable,
  exportEndpointsForFile,
  formatByokEndpointSubtitle,
  isLocalOpenAiCompatibleBase,
  mergeImportedEndpoints,
  newEndpointId,
  parseByokEndpointsFromStorage,
  validateByokEndpointsArray,
  type ByokEndpoint,
} from "../presets/byok-endpoint";

export type ByokEndpointsSection = {
  getDraft(): ByokEndpoint[];
  getActiveId(): string;
  loadFromStorage(endpoints: ByokEndpoint[], activeId: string): void;
  collectPermissionsOrigins(): string[];
};

async function ensureOriginPermission(baseUrl: string): Promise<boolean> {
  try {
    const origin = `${new URL(baseUrl).origin}/*`;
    const has = await chrome.permissions.contains({ origins: [origin] });
    if (has) return true;
    return await new Promise<boolean>((resolve) => {
      chrome.permissions.request({ origins: [origin] }, (g) => resolve(g === true));
    });
  } catch {
    return false;
  }
}

async function runByokTest(spec: {
  baseUrl: string;
  model: string;
  apiKey: string;
}): Promise<BeforenterTestByokResponse> {
  const allowed = await ensureOriginPermission(spec.baseUrl);
  if (!allowed) {
    return { ok: false, error: "需要该端点的主机权限才能测试；请允许后重试。" };
  }
  const raw: unknown = await chrome.runtime.sendMessage({
    type: "BEFORENTER_TEST_BYOK",
    draft: spec,
  });
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "测试无响应（扩展后台未就绪）。" };
  }
  return raw as BeforenterTestByokResponse;
}

export function initByokEndpointsSection(deps: {
  setStatus: (text: string, ok?: boolean) => void;
}): ByokEndpointsSection {
  const { setStatus } = deps;

  const listEl = document.getElementById("byokEndpointsList") as HTMLElement | null;
  const searchEl = document.getElementById("byokSearch") as HTMLInputElement | null;
  const dialog = document.getElementById("byokEditDialog") as HTMLDialogElement | null;
  if (!listEl || !searchEl || !dialog) {
    throw new Error("byok endpoints UI: missing DOM");
  }

  const fId = document.getElementById("byokEditId") as HTMLInputElement;
  const fLabel = document.getElementById("byokEditLabel") as HTMLInputElement;
  const fBase = document.getElementById("byokEditBase") as HTMLInputElement;
  const fModel = document.getElementById("byokEditModel") as HTMLInputElement;
  const fKey = document.getElementById("byokEditKey") as HTMLInputElement;
  const fEnabled = document.getElementById("byokEditEnabled") as HTMLInputElement;
  const fError = document.getElementById("byokEditError") as HTMLElement;
  const fTestResult = document.getElementById("byokEditTestResult") as HTMLElement | null;
  const ollamaHint = document.getElementById("byokOllamaHint") as HTMLElement | null;
  const countEl = document.getElementById("byokEndpointsCount") as HTMLElement | null;
  const draftHint = document.getElementById("byokDraftHint") as HTMLElement | null;

  let draft: ByokEndpoint[] = [];
  let activeId = "";
  let editingIndex: number | null = null;
  let filter = "";
  let keyCleared = false;

  const updateCount = (): void => {
    if (countEl) {
      countEl.textContent = `已配置 ${draft.length} 条连接`;
    }
  };

  const resolveApiKeyFromForm = (): string => {
    if (keyCleared) return "";
    const keyInput = fKey.value.trim();
    const prev = editingIndex !== null ? draft[editingIndex] : null;
    return keyInput || prev?.apiKey || "";
  };

  const readFormEndpoint = (): ByokEndpoint | null => {
    const id = fId.value.trim();
    const label = fLabel.value.trim();
    const baseUrl = fBase.value.trim().replace(/\/+$/, "");
    const model = fModel.value.trim();
    if (!id || !label || !baseUrl || !model) return null;
    return {
      id,
      label,
      baseUrl,
      model,
      apiKey: resolveApiKeyFromForm(),
      enabledInPanel: fEnabled.checked,
    };
  };

  const syncOllamaHint = (): void => {
    if (!ollamaHint) return;
    ollamaHint.hidden = !isLocalOpenAiCompatibleBase(fBase.value);
  };

  const setTestResult = (text: string, ok?: boolean): void => {
    if (!fTestResult) return;
    fTestResult.textContent = text;
    fTestResult.classList.toggle("ok", ok === true);
    fTestResult.classList.toggle("err", ok === false);
  };

  const renderList = (): void => {
    listEl.replaceChildren();
    updateCount();
    const q = filter.trim().toLowerCase();
    const visible = q
      ? draft.filter(
          (e) =>
            e.label.toLowerCase().includes(q) ||
            e.model.toLowerCase().includes(q) ||
            e.id.toLowerCase().includes(q) ||
            e.baseUrl.toLowerCase().includes(q)
        )
      : draft;

    if (visible.length === 0) {
      const empty = document.createElement("div");
      empty.className = "be-empty";
      empty.innerHTML =
        "<p><strong>暂无连接</strong></p><p>点「添加连接」或使用下方预设；改完后须点页面底部<strong>保存</strong>。</p>";
      listEl.appendChild(empty);
      return;
    }

    for (let i = 0; i < draft.length; i++) {
      const e = draft[i];
      if (!visible.includes(e)) continue;

      const row = document.createElement("div");
      row.className = "be-row";
      if (e.id === activeId) row.classList.add("be-row-active");

      const main = document.createElement("button");
      main.type = "button";
      main.className = "be-row-main";
      const title = document.createElement("span");
      title.className = "be-row-title";
      title.textContent = e.label;
      const sub = document.createElement("span");
      sub.className = "be-row-sub";
      sub.textContent = formatByokEndpointSubtitle(e);
      const status = document.createElement("span");
      status.className = `be-status ${endpointIsRunnable(e) ? "be-status-ok" : "be-status-warn"}`;
      status.textContent = endpointIsRunnable(e) ? "就绪" : "未就绪";
      main.append(title, sub, status);
      main.addEventListener("click", () => openEdit(i));

      const actions = document.createElement("div");
      actions.className = "be-row-actions";

      const testBtn = document.createElement("button");
      testBtn.type = "button";
      testBtn.className = "be-btn-ghost";
      testBtn.textContent = "测试";
      testBtn.title = "探测连通性（使用当前列表中的配置）";
      testBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        void testEndpoint(e, testBtn);
      });

      const toggleWrap = document.createElement("label");
      toggleWrap.className = "be-switch";
      toggleWrap.title = "在整理浮层中显示";
      const toggle = document.createElement("input");
      toggle.type = "checkbox";
      toggle.checked = e.enabledInPanel;
      toggle.addEventListener("change", () => {
        draft[i].enabledInPanel = toggle.checked;
      });
      const slider = document.createElement("span");
      slider.className = "be-switch-slider";
      toggleWrap.append(toggle, slider);

      actions.append(testBtn, toggleWrap);
      row.append(main, actions);
      listEl.appendChild(row);
    }
  };

  const testEndpoint = async (
    ep: ByokEndpoint,
    btn?: HTMLButtonElement
  ): Promise<void> => {
    if (btn) {
      btn.disabled = true;
      btn.textContent = "…";
    }
    setStatus(`正在测试「${ep.label}」…`, undefined);
    const res = await runByokTest({
      baseUrl: ep.baseUrl,
      model: ep.model,
      apiKey: ep.apiKey,
    });
    if (btn) {
      btn.disabled = false;
      btn.textContent = "测试";
    }
    if (res.ok) {
      setStatus(`「${ep.label}」连通正常：${res.detail}`, true);
    } else {
      setStatus(`「${ep.label}」测试失败：${res.error}`, false);
    }
  };

  const openEdit = (index: number | null): void => {
    editingIndex = index;
    keyCleared = false;
    fError.textContent = "";
    setTestResult("");
    if (index === null) {
      fId.value = newEndpointId();
      fId.disabled = false;
      fLabel.value = "";
      fBase.value = "";
      fModel.value = "";
      fKey.value = "";
      fKey.placeholder = "云端必填；本机 Ollama 可留空";
      fEnabled.checked = true;
    } else {
      const e = draft[index];
      fId.value = e.id;
      fId.disabled = true;
      fLabel.value = e.label;
      fBase.value = e.baseUrl;
      fModel.value = e.model;
      fKey.value = "";
      fKey.placeholder = e.apiKey
        ? "留空=不修改；点「清除密钥」可删已存"
        : "云端必填；本机 Ollama 可留空";
      fEnabled.checked = e.enabledInPanel;
    }
    syncOllamaHint();
    dialog.showModal();
  };

  const applyEdit = (): void => {
    const ep = readFormEndpoint();
    if (!ep) {
      fError.textContent = "请填写名称、Base URL 与 Model。";
      return;
    }

    let next = [...draft];
    if (editingIndex === null) {
      next.push(ep);
    } else {
      next[editingIndex] = ep;
    }

    const val = validateByokEndpointsArray(next);
    if (!val.ok) {
      fError.textContent = val.error;
      return;
    }
    draft = val.endpoints;
    if (!activeId || !draft.some((e) => e.id === activeId)) {
      activeId = draft[0]?.id ?? "";
    }
    dialog.close();
    renderList();
    setStatus("已写入列表草稿；点页面底部「保存」后扩展与浮层才会生效。", true);
  };

  fBase.addEventListener("input", syncOllamaHint);

  document.getElementById("byokEditClearKey")?.addEventListener("click", () => {
    keyCleared = true;
    fKey.value = "";
    fKey.placeholder = "已标记清除；确定后将删除已存密钥";
  });

  document.getElementById("byokEditTest")?.addEventListener("click", () => {
    void (async () => {
      const ep = readFormEndpoint();
      if (!ep) {
        fError.textContent = "请先填写 Base URL 与 Model。";
        return;
      }
      fError.textContent = "";
      setTestResult("测试中…");
      const btn = document.getElementById("byokEditTest") as HTMLButtonElement | null;
      if (btn) btn.disabled = true;
      const res = await runByokTest({
        baseUrl: ep.baseUrl,
        model: ep.model,
        apiKey: ep.apiKey,
      });
      if (btn) btn.disabled = false;
      if (res.ok) {
        setTestResult(`成功：${res.detail}`, true);
      } else {
        setTestResult(`失败：${res.error}`, false);
      }
    })();
  });

  searchEl.addEventListener("input", () => {
    filter = searchEl.value;
    renderList();
  });

  document.getElementById("byokEndpointsAdd")?.addEventListener("click", () => openEdit(null));

  document.getElementById("byokPresetOllama")?.addEventListener("click", () => {
    const p = BYOK_ENDPOINT_PRESETS[0];
    draft.push({ ...p, id: newEndpointId() });
    renderList();
    setStatus("已添加 Ollama 预设；请改 model → 测试 → 页面底部保存。", true);
  });

  document.getElementById("byokPresetDeepseek")?.addEventListener("click", () => {
    const p = BYOK_ENDPOINT_PRESETS[1];
    draft.push({ ...p, id: newEndpointId() });
    renderList();
    setStatus("已添加 DeepSeek 预设；请填 API Key → 保存。", true);
  });

  document.getElementById("byokEditSave")?.addEventListener("click", applyEdit);
  document.getElementById("byokEditCancel")?.addEventListener("click", () => dialog.close());

  document.getElementById("byokExport")?.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(exportEndpointsForFile(draft), null, 2)], {
      type: "application/json",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "beforenter-byok-endpoints.json";
    a.click();
    URL.revokeObjectURL(a.href);
    setStatus("已导出（密钥已脱敏）。", true);
  });

  const fileInput = document.getElementById("byokImportFile") as HTMLInputElement | null;
  document.getElementById("byokImportPick")?.addEventListener("click", () => fileInput?.click());
  fileInput?.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    fileInput.value = "";
    if (!file) return;
    void file.text().then((text) => {
      try {
        const parsed = JSON.parse(text) as unknown;
        const merged = mergeImportedEndpoints(draft, Array.isArray(parsed) ? parsed : []);
        if (!merged.ok) {
          setStatus(merged.error, false);
          return;
        }
        draft = merged.endpoints;
        if (!activeId || !draft.some((e) => e.id === activeId)) {
          activeId = draft[0]?.id ?? "";
        }
        renderList();
        setStatus("已导入并合并到列表；请点页面底部「保存」写入扩展。", true);
      } catch {
        setStatus("JSON 解析失败。", false);
      }
    });
  });

  if (draftHint) {
    draftHint.textContent =
      "列表与弹窗「确定」仅更新草稿；须点页面底部「保存」后整理浮层与后台请求才生效。";
  }

  return {
    getDraft: () => draft.map((e) => ({ ...e })),
    getActiveId: () => activeId,
    loadFromStorage(endpoints, id) {
      draft = endpoints.map((e) => ({ ...e }));
      activeId = id;
      filter = searchEl.value = "";
      renderList();
    },
    collectPermissionsOrigins() {
      const origins = new Set<string>();
      for (const e of draft) {
        try {
          origins.add(`${new URL(e.baseUrl).origin}/*`);
        } catch {
          /* skip */
        }
      }
      return [...origins];
    },
  };
}

export async function loadByokEndpointsFromChrome(): Promise<{
  endpoints: ByokEndpoint[];
  activeId: string;
}> {
  const items = await chrome.storage.local.get([
    STORAGE_KEYS.byokEndpoints,
    STORAGE_KEYS.byokActiveEndpointId,
  ]);
  const endpoints = parseByokEndpointsFromStorage(items[STORAGE_KEYS.byokEndpoints]);
  const activeId =
    typeof items[STORAGE_KEYS.byokActiveEndpointId] === "string"
      ? (items[STORAGE_KEYS.byokActiveEndpointId] as string)
      : "";
  return { endpoints, activeId };
}
