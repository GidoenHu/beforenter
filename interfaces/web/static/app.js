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
const resetBtn = document.getElementById("reset-btn");
const analyzeProgress = document.getElementById("analyze-progress");
const progressStatus = document.getElementById("progress-status");
const progressStep1 = document.getElementById("progress-step-1");
const progressStep2 = document.getElementById("progress-step-2");
const progressStep3 = document.getElementById("progress-step-3");
const timingHint = document.getElementById("timing-hint");

let currentEntities = [];
let excludedIndices = new Set();
let analyzeProgressTimers = [];
let lastAnalyzeTimingsMs = null;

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

  // Render highlighted text
  let html = "";
  let lastEnd = 0;
  entities.forEach((entity, idx) => {
    if (entity.start < lastEnd) return; // skip overlaps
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

  // Render entity chips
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

  // Click to toggle exclusion
  document.querySelectorAll(".highlight, .entity-chip").forEach((el) => {
    el.addEventListener("click", () => {
      const idx = parseInt(el.dataset.idx);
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
    const data = await res.json();
    outputSection.hidden = false;
    outputText.value = data.redacted_text;
    mappingNote.textContent = data.mapping_id
      ? `Mapping saved (ID: ${data.mapping_id}) so the original values can be restored later.`
      : "";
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
