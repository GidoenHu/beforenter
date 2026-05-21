/**
 * 与 `prompts/default.yaml` 的 `optimize_expression` 子集对齐（本机 Python 同源模板）。
 * BYOK 路径在扩展内用同一套文案拼装 messages。
 */

export const BUILTIN_OPTIMIZE_TEMPERATURE = 0.3;

/** mode id → 与 YAML mode_labels 一致的说明（用于 mode_instructions 占位符） */
export const BUILTIN_OPTIMIZE_MODE_LABELS: Readonly<Record<string, string>> = {
  clarity: "使表达更清晰准确，消除歧义",
  concise: "去除不必要的废话和冗余，保留核心信息",
  professional: "使用更专业的措辞和结构",
};

/** 本机 `/api/optimize` 可识别的 mode id（与 Python `mode_labels` 键一致） */
export const LOCAL_OPTIMIZE_MODE_IDS = new Set(
  Object.keys(BUILTIN_OPTIMIZE_MODE_LABELS)
);

export const BUILTIN_OPTIMIZE_SYSTEM = `你是一个表达优化助手。用户即将把一段内容发送给 AI 助手。
请按以下要求优化这段内容，使其作为 prompt 更高效：

\${mode_instructions}

要求：
1. 保持原始意图不变
2. 不要添加用户没表达的信息
3. 直接输出优化后的文本，不要解释你做了什么`;

export const BUILTIN_OPTIMIZE_USER_PLAIN = "${text}";

export const BUILTIN_OPTIMIZE_USER_WITH_CONTEXT = `[对话上下文]
\${context}

[用户即将发送的内容]
\${text}`;
