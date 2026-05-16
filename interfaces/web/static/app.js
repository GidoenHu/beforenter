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

let currentEntities = [];
let excludedIndices = new Set();

function resetPage() {
  inputText.value = "";
  currentEntities = [];
  excludedIndices = new Set();
  resultSection.hidden = true;
  outputSection.hidden = true;
  highlightedText.innerHTML = "";
  entityList.innerHTML = "";
  outputText.value = "";
  mappingNote.textContent = "";
  entityCount.textContent = "";
  layersBadge.textContent = "";
  inputText.focus();
}

resetBtn.addEventListener("click", () => {
  resetPage();
});

analyzeBtn.addEventListener("click", async () => {
  const text = inputText.value.trim();
  if (!text) return;

  analyzeBtn.disabled = true;
  analyzeBtn.textContent = useLlmCheckbox.checked ? "检测中（LLM 分析）..." : "检测中...";

  try {
    const res = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        language: languageSelect.value,
        use_llm: useLlmCheckbox.checked,
      }),
    });
    const data = await res.json();
    currentEntities = data.entities;
    excludedIndices = new Set();
    renderResults(text, currentEntities, data.layers_used);
  } catch (err) {
    alert("检测失败: " + err.message);
  } finally {
    analyzeBtn.disabled = false;
    analyzeBtn.textContent = "检测敏感信息";
  }
});

function renderResults(text, entities, layersUsed) {
  resultSection.hidden = false;
  outputSection.hidden = true;

  entityCount.textContent = `发现 ${entities.length} 处敏感信息${excludedIndices.size ? `（已排除 ${excludedIndices.size} 处）` : ""}`;

  const layerLabels = {
    rule_ner: "规则+NER",
    llm_layer1_types: "LLM类型校正",
    llm_semantic: "LLM语义",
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
    html += `<span class="tag">${isSemantic ? "语义" : entity.category}</span>`;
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
        <span class="category">${isSemantic ? "语义" : e.category}</span>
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
    mappingNote.textContent = "没有需要脱敏的内容。";
    return;
  }

  redactBtn.disabled = true;
  redactBtn.textContent = "处理中...";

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
      ? `映射已保存（ID: ${data.mapping_id}），可用于未来还原。`
      : "";
  } catch (err) {
    alert("脱敏失败: " + err.message);
  } finally {
    redactBtn.disabled = false;
    redactBtn.textContent = "执行脱敏";
  }
});

copyBtn.addEventListener("click", () => {
  outputText.select();
  navigator.clipboard.writeText(outputText.value).then(() => {
    copyBtn.textContent = "已复制 ✓";
    setTimeout(() => (copyBtn.textContent = "复制"), 1500);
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
