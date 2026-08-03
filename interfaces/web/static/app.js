const inputText = document.getElementById("input-text");
const analyzeBtn = document.getElementById("analyze-btn");
const languageSelect = document.getElementById("language-select");
const useLlmCheckbox = document.getElementById("use-llm");
const resultSection = document.getElementById("result-section");
const highlightedText = document.getElementById("highlighted-text");
const entityCount = document.getElementById("entity-count");
const layersBadge = document.getElementById("layers-badge");
const entityList = document.getElementById("entity-list");
const strategySelect = document.getElementById("strategy-select");
const redactBtn = document.getElementById("redact-btn");
const outputSection = document.getElementById("output-section");
const outputText = document.getElementById("output-text");
const copyBtn = document.getElementById("copy-btn");
const mappingNote = document.getElementById("mapping-note");
const restoreHandoff = document.getElementById("restore-handoff");
const resetBtn = document.getElementById("reset-btn");
const analyzeProgress = document.getElementById("analyze-progress");
const progressStatus = document.getElementById("progress-status");
const progressStep1 = document.getElementById("progress-step-1");
const progressStep2 = document.getElementById("progress-step-2");
const progressStep3 = document.getElementById("progress-step-3");
const timingHint = document.getElementById("timing-hint");

const restoreMappingId = document.getElementById("restore-mapping-id");
const restoreInputText = document.getElementById("restore-input-text");
const restoreBtn = document.getElementById("restore-btn");
const restoreClearBtn = document.getElementById("restore-clear-btn");
const restoreOutputSection = document.getElementById("restore-output-section");
const restoreOutputText = document.getElementById("restore-output-text");
const restoreCopyBtn = document.getElementById("restore-copy-btn");

let currentEntities = [];
let excludedIndices = new Set();
let analyzeProgressTimers = [];
let lastAnalyzeTimingsMs = null;
let lastMappingId = "";

const VIEWS = ["landing", "review", "restore"];

function currentViewFromHash() {
  const raw = (location.hash || "#landing").replace(/^#/, "").split("?")[0];
  return VIEWS.includes(raw) ? raw : "landing";
}

function showView(name) {
  const view = VIEWS.includes(name) ? name : "landing";
  document.querySelectorAll(".view").forEach((el) => {
    el.hidden = el.dataset.view !== view;
  });
  document.querySelectorAll(".nav-link").forEach((el) => {
    el.classList.toggle("is-active", el.dataset.nav === view);
  });
  document.body.dataset.view = view;
  if (view === "review" && inputText) {
    // Keep focus usable after navigating from landing CTA
  }
  if (view === "restore" && lastMappingId && restoreMappingId && !restoreMappingId.value) {
    restoreMappingId.value = lastMappingId;
  }
}

function navigate(view) {
  const target = VIEWS.includes(view) ? view : "landing";
  if (location.hash.replace(/^#/, "") !== target) {
    location.hash = target;
  } else {
    showView(target);
  }
}

window.addEventListener("hashchange", () => showView(currentViewFromHash()));
document.querySelectorAll("[data-nav]").forEach((el) => {
  el.addEventListener("click", (ev) => {
    const view = el.dataset.nav;
    if (!view || !VIEWS.includes(view)) return;
    ev.preventDefault();
    navigate(view);
  });
});
showView(currentViewFromHash());

function setProgressStepClasses(el, state) {
  el.classList.remove("pending", "active", "done", "skip");
  el.classList.add(state);
}

function resetAnalyzeProgressUi() {
  analyzeProgressTimers.forEach((id) => clearTimeout(id));
  analyzeProgressTimers = [];
  analyzeProgress.hidden = true;
  progressStatus.textContent = "";
  progressStep2.classList.remove("hidden-step");
  [progressStep1, progressStep2, progressStep3].forEach((el) => {
    el.classList.remove("pending", "active", "done", "skip");
  });
}

function scheduleAnalyzeProgressHint(useLlm) {
  const id = window.setTimeout(() => {
    if (!analyzeProgress.hidden && useLlm) {
      progressStatus.textContent =
        "Still waiting for the model… (first call may take longer while it loads)";
    }
  }, 8000);
  analyzeProgressTimers.push(id);
}

function startAnalyzeProgress(useLlm) {
  resetAnalyzeProgressUi();
  analyzeProgress.hidden = false;

  if (useLlm) {
    progressStep2.classList.remove("hidden-step");
    setProgressStepClasses(progressStep1, "active");
    setProgressStepClasses(progressStep2, "pending");
    setProgressStepClasses(progressStep3, "pending");
    progressStatus.textContent = "Running rule & NER detection…";
  } else {
    progressStep2.classList.add("hidden-step");
    setProgressStepClasses(progressStep1, "active");
    setProgressStepClasses(progressStep3, "pending");
    progressStatus.textContent = "Running rule & NER detection…";
  }

  const tAdvance = window.setTimeout(() => {
    if (analyzeProgress.hidden) return;
    setProgressStepClasses(progressStep1, "done");
    if (useLlm) {
      setProgressStepClasses(progressStep2, "active");
      progressStatus.textContent =
        "Calling the LLM: type refinement and semantic check (may run in parallel)…";
      scheduleAnalyzeProgressHint(true);
    } else {
      setProgressStepClasses(progressStep3, "active");
      progressStatus.textContent = "Merging results…";
    }
  }, 450);
  analyzeProgressTimers.push(tAdvance);
}

function finishAnalyzeProgress() {
  if (analyzeProgress.hidden) return;
  setProgressStepClasses(progressStep1, "done");
  if (!progressStep2.classList.contains("hidden-step")) {
    setProgressStepClasses(progressStep2, "done");
  }
  setProgressStepClasses(progressStep3, "done");
  progressStatus.textContent = "Preparing results…";
  window.setTimeout(() => {
    resetAnalyzeProgressUi();
  }, 350);
}

function resetPage() {
  inputText.value = "";
  currentEntities = [];
  excludedIndices = new Set();
  resetAnalyzeProgressUi();
  resultSection.hidden = true;
  outputSection.hidden = true;
  highlightedText.innerHTML = "";
  entityList.innerHTML = "";
  outputText.value = "";
  mappingNote.textContent = "";
  restoreHandoff.hidden = true;
  entityCount.textContent = "";
  layersBadge.textContent = "";
  timingHint.hidden = true;
  timingHint.textContent = "";
  lastAnalyzeTimingsMs = null;
  inputText.focus();
}

resetBtn.addEventListener("click", () => {
  resetPage();
});

analyzeBtn.addEventListener("click", async () => {
  const text = inputText.value.trim();
  if (!text) return;

  const useLlm = useLlmCheckbox.checked;
  analyzeBtn.disabled = true;
  analyzeBtn.textContent = useLlm ? "Detecting (with LLM)…" : "Detecting…";
  startAnalyzeProgress(useLlm);

  try {
    const res = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        language: languageSelect.value,
        use_llm: useLlm,
      }),
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    finishAnalyzeProgress();
    currentEntities = data.entities;
    excludedIndices = new Set();
    lastAnalyzeTimingsMs = data.timings_ms || null;
    renderResults(text, currentEntities, data.layers_used);
  } catch (err) {
    resetAnalyzeProgressUi();
    alert("Detection failed: " + err.message);
  } finally {
    analyzeBtn.disabled = false;
    analyzeBtn.textContent = "Detect sensitive data";
  }
});

function formatMs(ms) {
  if (ms == null || Number.isNaN(ms)) return null;
  return Math.round(Number(ms));
}

function renderResults(text, entities, layersUsed) {
  resultSection.hidden = false;
  outputSection.hidden = true;
  restoreHandoff.hidden = true;

  const timingsMs = lastAnalyzeTimingsMs;
  const total = timingsMs && formatMs(timingsMs.analyze_total_ms);
  if (total != null) {
    const parts = [];
    const l1 = formatMs(timingsMs.layer1_ms);
    const ref = formatMs(timingsMs.llm_refine_ms);
    const sem = formatMs(timingsMs.llm_semantic_ms);
    if (l1) parts.push(`rules+NER ${l1}ms`);
    if (ref) parts.push(`type refinement ${ref}ms`);
    if (sem) parts.push(`semantic ${sem}ms`);
    timingHint.textContent =
      parts.length > 0
        ? `Local processing ~${total}ms (${parts.join(" · ")})`
        : `Local processing ~${total}ms`;
    timingHint.hidden = false;
  } else {
    timingHint.hidden = true;
    timingHint.textContent = "";
  }

  entityCount.textContent = `${entities.length} sensitive item${entities.length === 1 ? "" : "s"} found${excludedIndices.size ? ` (${excludedIndices.size} excluded)` : ""}`;

  const layerLabels = {
    rule_ner: "rules+NER",
    llm_layer1_types: "LLM type refinement",
    llm_semantic: "LLM semantic",
  };
  layersBadge.textContent = (layersUsed || []).map((l) => layerLabels[l] || l).join(" + ");

  let html = "";
  let lastEnd = 0;
  entities.forEach((entity, idx) => {
    if (entity.start < lastEnd) return;
    html += escapeHtml(text.slice(lastEnd, entity.start));
    const excluded = excludedIndices.has(idx);
    const isSemantic = entity.category === "SEMANTIC_SENSITIVE";
    const cls = `highlight${excluded ? " excluded" : ""}${isSemantic ? " semantic" : ""}`;
    const title = entity.reason
      ? `${entity.category} - ${entity.reason}`
      : `${entity.category} (${entity.score})`;
    html += `<span class="${cls}" data-idx="${idx}" title="${escapeAttr(title)}">`;
    html += escapeHtml(entity.text);
    html += `<span class="tag">${isSemantic ? "semantic" : entity.category}</span>`;
    html += `</span>`;
    lastEnd = entity.end;
  });
  html += escapeHtml(text.slice(lastEnd));
  highlightedText.innerHTML = html;

  entityList.innerHTML = entities
    .map((e, idx) => {
      const isSemantic = e.category === "SEMANTIC_SENSITIVE";
      return `<span class="entity-chip${excludedIndices.has(idx) ? " excluded" : ""}${isSemantic ? " semantic" : ""}" data-idx="${idx}">
        <span class="category">${isSemantic ? "semantic" : e.category}</span>
        <span>${escapeHtml(truncate(e.text, 20))}</span>
        ${e.reason ? `<span class="reason">${escapeHtml(e.reason)}</span>` : ""}
      </span>`;
    })
    .join("");

  document.querySelectorAll(".highlight, .entity-chip").forEach((el) => {
    el.addEventListener("click", () => {
      const idx = parseInt(el.dataset.idx, 10);
      if (excludedIndices.has(idx)) {
        excludedIndices.delete(idx);
      } else {
        excludedIndices.add(idx);
      }
      renderResults(text, entities, layersUsed);
    });
  });
}

redactBtn.addEventListener("click", async () => {
  const text = inputText.value.trim();
  const entities = currentEntities.filter((_, idx) => !excludedIndices.has(idx));

  if (entities.length === 0) {
    outputSection.hidden = false;
    outputText.value = text;
    mappingNote.textContent = "Nothing selected for redaction.";
    restoreHandoff.hidden = true;
    lastMappingId = "";
    return;
  }

  redactBtn.disabled = true;
  redactBtn.textContent = "Working…";

  try {
    const res = await fetch("/api/redact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        entities,
        strategy: strategySelect.value,
      }),
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    outputSection.hidden = false;
    outputText.value = data.redacted_text;
    lastMappingId = data.mapping_id || "";
    mappingNote.textContent = data.mapping_id
      ? `Mapping saved (ID: ${data.mapping_id}) so the original values can be restored later.`
      : "";
    restoreHandoff.hidden = !data.mapping_id;
    if (data.mapping_id && restoreMappingId) {
      restoreMappingId.value = data.mapping_id;
    }
  } catch (err) {
    alert("Redaction failed: " + err.message);
  } finally {
    redactBtn.disabled = false;
    redactBtn.textContent = "Redact";
  }
});

copyBtn.addEventListener("click", () => {
  outputText.select();
  navigator.clipboard.writeText(outputText.value).then(() => {
    copyBtn.textContent = "Copied ✓";
    setTimeout(() => (copyBtn.textContent = "Copy"), 1500);
  });
});

restoreBtn.addEventListener("click", async () => {
  const mappingId = restoreMappingId.value.trim();
  const text = restoreInputText.value;
  if (!mappingId) {
    alert("Enter a mapping ID from a previous redaction.");
    return;
  }
  if (!text.trim()) {
    alert("Paste text that contains placeholders.");
    return;
  }

  restoreBtn.disabled = true;
  restoreBtn.textContent = "Restoring…";
  try {
    const res = await fetch("/api/restore", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, mapping_id: mappingId }),
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    restoreOutputSection.hidden = false;
    restoreOutputText.value = data.restored_text;
  } catch (err) {
    alert("Restore failed: " + err.message);
  } finally {
    restoreBtn.disabled = false;
    restoreBtn.textContent = "Restore originals";
  }
});

restoreClearBtn.addEventListener("click", () => {
  restoreMappingId.value = lastMappingId || "";
  restoreInputText.value = "";
  restoreOutputSection.hidden = true;
  restoreOutputText.value = "";
});

restoreCopyBtn.addEventListener("click", () => {
  restoreOutputText.select();
  navigator.clipboard.writeText(restoreOutputText.value).then(() => {
    restoreCopyBtn.textContent = "Copied ✓";
    setTimeout(() => (restoreCopyBtn.textContent = "Copy"), 1500);
  });
});

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function escapeAttr(str) {
  return str.replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function truncate(str, max) {
  return str.length > max ? str.slice(0, max) + "…" : str;
}
