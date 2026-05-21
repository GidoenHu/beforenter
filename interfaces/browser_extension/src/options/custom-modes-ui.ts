/**
 * 自定义 customModes 选项区 UI（见 docs/designs/202605221200-browser-extension-custom-modes-options-ui.md）。
 * 内存 draft 为单一真源；持久化仍由 options.ts 总保存 + validateCustomModesArray。
 */

import {
  validateCustomModesArray,
  type CustomOptimizeMode,
} from "../presets/custom-mode";

const EXAMPLE_MODES: CustomOptimizeMode[] = [
  {
    id: "my_tone",
    label: "语气润色（示例）",
    description: "可删改；保存前请确认 id 不与你要保留的条目冲突。",
    temperature: 0.4,
    systemTemplate:
      "你是表达润色助手。请根据下列指令优化用户将发送的文本，保持原意不编造信息。\n\n${mode_instructions}",
    userTemplate: "${text}",
  },
];

function defaultNewMode(): CustomOptimizeMode {
  return {
    id: "my_mode",
    label: "我的模式",
    systemTemplate:
      "你是表达优化助手。请按下列要求处理用户文本，不要添加用户未表达的信息。\n\n${mode_instructions}",
    userTemplate: "${text}",
    temperature: 0.3,
  };
}

function uniqueCopyId(baseId: string, existing: ReadonlySet<string>): string {
  let candidate = `${baseId}_copy`;
  let n = 1;
  while (existing.has(candidate)) {
    n += 1;
    candidate = `${baseId}_copy${n}`;
  }
  return candidate;
}

export type CustomModesSection = {
  getDraft(): CustomOptimizeMode[];
  loadFromStorageRaw(raw: unknown): void;
};

export function initCustomModesSection(deps: {
  setStatus: (text: string, ok?: boolean) => void;
}): CustomModesSection {
  const { setStatus } = deps;

  const listEl = document.getElementById("customModesList") as HTMLElement | null;
  const countEl = document.getElementById("customModesCount") as HTMLElement | null;
  const jsonTa = document.getElementById("customModesJson") as HTMLTextAreaElement | null;
  const dialog = document.getElementById("modeEditDialog") as HTMLDialogElement | null;
  if (!listEl || !countEl || !jsonTa || !dialog) {
    throw new Error("custom modes UI: missing required DOM nodes");
  }

  const fieldId = document.getElementById("modeEditId") as HTMLInputElement;
  const fieldLabel = document.getElementById("modeEditLabel") as HTMLInputElement;
  const fieldTemp = document.getElementById("modeEditTemp") as HTMLInputElement;
  const fieldDesc = document.getElementById("modeEditDesc") as HTMLTextAreaElement;
  const fieldSystem = document.getElementById("modeEditSystem") as HTMLTextAreaElement;
  const fieldUser = document.getElementById("modeEditUser") as HTMLTextAreaElement;
  const fieldError = document.getElementById("modeEditError") as HTMLElement;

  let draftModes: CustomOptimizeMode[] = [];
  /** `null` = 新增；否则为下标 */
  let editingIndex: number | null = null;
  let lastTemplateTarget: HTMLTextAreaElement = fieldSystem;

  const syncJsonFromDraft = (): void => {
    jsonTa.value = JSON.stringify(draftModes, null, 2);
  };

  const updateCount = (): void => {
    countEl.textContent = `已配置 ${draftModes.length} 条（最多 32 条）`;
  };

  const renderList = (): void => {
    listEl.replaceChildren();
    updateCount();

    if (draftModes.length === 0) {
      const empty = document.createElement("div");
      empty.className = "cm-empty";
      empty.innerHTML =
        "<p><strong>暂无自定义模式</strong></p><p>点击下方「添加模式」或「载入示例」开始；仅 BYOK 路径会使用此处模板，本机 <code>/api/optimize</code> 仍只认 Python 已配置的 mode id。</p>";
      listEl.appendChild(empty);
      return;
    }

    draftModes.forEach((m, index) => {
      const card = document.createElement("article");
      card.className = "cm-card";
      card.dataset.index = String(index);

      const main = document.createElement("div");
      main.className = "cm-card-main";
      const title = document.createElement("strong");
      title.textContent = m.label || "(未命名)";
      const meta = document.createElement("div");
      meta.className = "cm-meta";
      const tempStr =
        typeof m.temperature === "number" && !Number.isNaN(m.temperature)
          ? `temperature: ${m.temperature}`
          : "temperature: （默认）";
      meta.textContent = `${m.id} · ${tempStr}`;
      main.append(title, meta);

      const actions = document.createElement("div");
      actions.className = "cm-card-actions";

      const mkBtn = (label: string, action: string): HTMLButtonElement => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = label;
        b.dataset.action = action;
        b.dataset.index = String(index);
        return b;
      };

      actions.append(
        mkBtn("编辑", "edit"),
        mkBtn("删除", "delete"),
        mkBtn("复制", "duplicate"),
        mkBtn("上移", "up"),
        mkBtn("下移", "down")
      );

      if (index === 0) (actions.querySelector('[data-action="up"]') as HTMLButtonElement).disabled = true;
      if (index === draftModes.length - 1)
        (actions.querySelector('[data-action="down"]') as HTMLButtonElement).disabled = true;

      card.append(main, actions);
      listEl.appendChild(card);
    });
  };

  const openEditor = (index: number | null): void => {
    editingIndex = index;
    fieldError.textContent = "";
    const titleEl = document.getElementById("modeEditTitle");
    if (titleEl) {
      titleEl.textContent = index === null ? "新增自定义模式" : "编辑自定义模式";
    }
    if (index === null) {
      const d = defaultNewMode();
      fieldId.value = d.id;
      fieldLabel.value = d.label;
      fieldTemp.value = String(d.temperature ?? "");
      fieldDesc.value = d.description ?? "";
      fieldSystem.value = d.systemTemplate;
      fieldUser.value = d.userTemplate;
    } else {
      const m = draftModes[index]!;
      fieldId.value = m.id;
      fieldLabel.value = m.label;
      fieldTemp.value = typeof m.temperature === "number" ? String(m.temperature) : "";
      fieldDesc.value = m.description ?? "";
      fieldSystem.value = m.systemTemplate;
      fieldUser.value = m.userTemplate;
    }
    if (!dialog.open) dialog.showModal();
    fieldLabel.focus();
  };

  const readFormMode = (): CustomOptimizeMode => {
    const id = fieldId.value.trim();
    const label = fieldLabel.value.trim();
    const tempRaw = fieldTemp.value.trim();
    let temperature: number | undefined;
    if (tempRaw.length > 0) {
      const t = Number(tempRaw);
      if (Number.isFinite(t)) temperature = t;
    }
    const description = fieldDesc.value.trim() || undefined;
    const systemTemplate = fieldSystem.value;
    const userTemplate = fieldUser.value;
    const o: CustomOptimizeMode = {
      id,
      label,
      systemTemplate,
      userTemplate,
    };
    if (temperature !== undefined) o.temperature = temperature;
    if (description) o.description = description;
    return o;
  };

  const saveEditor = (): void => {
    const candidate = readFormMode();
    const next = [...draftModes];
    if (editingIndex === null) {
      next.push(candidate);
    } else {
      next[editingIndex] = candidate;
    }
    const v = validateCustomModesArray(next);
    if (!v.ok) {
      fieldError.textContent = v.error;
      return;
    }
    draftModes = v.modes;
    dialog.close();
    renderList();
    syncJsonFromDraft();
    setStatus("已更新列表（尚未写入扩展存储，请点页面底部「保存」）。", true);
  };

  listEl.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    const btn = t.closest("button[data-action]") as HTMLButtonElement | null;
    if (!btn) return;
    const action = btn.dataset.action;
    const idx = Number(btn.dataset.index);
    if (!Number.isFinite(idx)) return;

    if (action === "edit") {
      openEditor(idx);
      return;
    }
    if (action === "delete") {
      if (!globalThis.confirm(`确定删除「${draftModes[idx]?.label ?? draftModes[idx]?.id}」？`)) return;
      draftModes = draftModes.filter((_, i) => i !== idx);
      renderList();
      syncJsonFromDraft();
      setStatus("已从列表删除（未点总保存则磁盘未更新）。", true);
      return;
    }
    if (action === "duplicate") {
      const src = draftModes[idx];
      if (!src) return;
      const ids = new Set(draftModes.map((m) => m.id));
      const copy: CustomOptimizeMode = {
        ...src,
        id: uniqueCopyId(src.id, ids),
        label: `${src.label}（副本）`,
      };
      const v = validateCustomModesArray([...draftModes, copy]);
      if (!v.ok) {
        setStatus(`复制失败：${v.error}`, false);
        return;
      }
      draftModes = v.modes;
      renderList();
      syncJsonFromDraft();
      setStatus("已复制到列表末尾。", true);
      return;
    }
    if (action === "up" && idx > 0) {
      const a = draftModes[idx - 1]!;
      const b = draftModes[idx]!;
      draftModes[idx - 1] = b;
      draftModes[idx] = a;
      renderList();
      syncJsonFromDraft();
      return;
    }
    if (action === "down" && idx < draftModes.length - 1) {
      const a = draftModes[idx]!;
      const b = draftModes[idx + 1]!;
      draftModes[idx] = b;
      draftModes[idx + 1] = a;
      renderList();
      syncJsonFromDraft();
    }
  });

  const addBtn = document.getElementById("customModesAdd");
  addBtn?.addEventListener("click", () => openEditor(null));

  const exBtn = document.getElementById("customModesExample");
  exBtn?.addEventListener("click", () => {
    if (
      draftModes.length > 0 &&
      !globalThis.confirm("载入示例将替换当前列表中的全部条目（未保存的修改会丢失）。继续？")
    ) {
      return;
    }
    draftModes = EXAMPLE_MODES.map((m) => ({ ...m }));
    renderList();
    syncJsonFromDraft();
    setStatus("已载入示例到列表；需点页面底部「保存」写入扩展存储。", true);
  });

  document.getElementById("modeEditCancel")?.addEventListener("click", () => {
    fieldError.textContent = "";
    dialog.close();
  });
  document.getElementById("modeEditSave")?.addEventListener("click", () => {
    saveEditor();
  });

  for (const ph of Array.from(document.querySelectorAll<HTMLButtonElement>("[data-ph-insert]"))) {
    ph.addEventListener("click", () => {
      const key = ph.dataset.phInsert;
      if (key !== "text" && key !== "context" && key !== "mode_instructions") return;
      const token = `\${${key}}`;
      insertAtCursor(lastTemplateTarget, token);
    });
  }

  for (const ta of [fieldSystem, fieldUser]) {
    ta.addEventListener("focus", () => {
      lastTemplateTarget = ta;
    });
  }

  document.getElementById("customModesApplyJson")?.addEventListener("click", () => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonTa.value);
    } catch {
      setStatus("JSON 解析失败。", false);
      return;
    }
    const v = validateCustomModesArray(parsed);
    if (!v.ok) {
      setStatus(`无法应用到列表：${v.error}`, false);
      return;
    }
    draftModes = v.modes;
    renderList();
    syncJsonFromDraft();
    setStatus("已从 JSON 应用到列表；需点总保存写入扩展存储。", true);
  });

  document.getElementById("exportCustomModes")?.addEventListener("click", () => {
    const v = validateCustomModesArray(draftModes);
    if (!v.ok) {
      setStatus(`导出前校验失败：${v.error}`, false);
      return;
    }
    const blob = new Blob([JSON.stringify(v.modes, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "beforenter-custom-modes.json";
    a.click();
    URL.revokeObjectURL(a.href);
    setStatus("已生成下载（来自当前列表）。", true);
  });

  const importFile = document.getElementById("importCustomModesFile") as HTMLInputElement;
  document.getElementById("importCustomModesPick")?.addEventListener("click", () => {
    importFile.value = "";
    importFile.click();
  });
  importFile.addEventListener("change", () => {
    const f = importFile.files?.[0];
    if (!f) return;
    void (async () => {
      try {
        const text = await f.text();
        const parsed: unknown = JSON.parse(text);
        const v = validateCustomModesArray(parsed);
        if (!v.ok) {
          setStatus(`导入文件校验失败：${v.error}`, false);
          return;
        }
        draftModes = v.modes;
        renderList();
        syncJsonFromDraft();
        setStatus("已从文件载入列表；需点总保存写入扩展存储。", true);
      } catch {
        setStatus("导入失败：无法读取或解析 JSON。", false);
      }
    })();
  });

  return {
    getDraft(): CustomOptimizeMode[] {
      return draftModes;
    },
    loadFromStorageRaw(raw: unknown): void {
      if (raw === undefined || raw === null) {
        draftModes = [];
      } else {
        const v = validateCustomModesArray(raw);
        draftModes = v.ok ? v.modes : [];
      }
      renderList();
      syncJsonFromDraft();
    },
  };
}

function insertAtCursor(ta: HTMLTextAreaElement, text: string): void {
  const start = ta.selectionStart ?? ta.value.length;
  const end = ta.selectionEnd ?? ta.value.length;
  ta.value = ta.value.slice(0, start) + text + ta.value.slice(end);
  const pos = start + text.length;
  ta.selectionStart = ta.selectionEnd = pos;
  ta.focus();
}
