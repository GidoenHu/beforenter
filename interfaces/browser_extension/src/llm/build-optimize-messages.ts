import {
  BUILTIN_OPTIMIZE_MODE_LABELS,
  BUILTIN_OPTIMIZE_SYSTEM,
  BUILTIN_OPTIMIZE_TEMPERATURE,
  BUILTIN_OPTIMIZE_USER_PLAIN,
  BUILTIN_OPTIMIZE_USER_WITH_CONTEXT,
} from "../presets/builtin-optimize-presets";
import type { CustomOptimizeMode } from "../presets/custom-mode";
import { substituteTemplate } from "./template-substitute";

export function buildModeInstructions(modes: readonly string[]): string {
  const lines: string[] = [];
  for (const m of modes) {
    const lab = BUILTIN_OPTIMIZE_MODE_LABELS[m];
    if (lab) lines.push(`- ${lab}`);
  }
  return lines.join("\n");
}

export function buildOpenAiOptimizeMessages(input: {
  text: string;
  modes: readonly string[];
  context: string;
}): { system: string; user: string; temperature: number } {
  const mode_instructions = buildModeInstructions(input.modes);
  const baseMap = {
    mode_instructions,
    text: input.text,
    context: input.context,
  };
  const system = substituteTemplate(BUILTIN_OPTIMIZE_SYSTEM, baseMap);
  const userTpl =
    input.context.trim().length > 0
      ? BUILTIN_OPTIMIZE_USER_WITH_CONTEXT
      : BUILTIN_OPTIMIZE_USER_PLAIN;
  const user = substituteTemplate(userTpl, baseMap);
  return {
    system,
    user,
    temperature: BUILTIN_OPTIMIZE_TEMPERATURE,
  };
}

function mergeCustomTemperatures(
  customs: readonly CustomOptimizeMode[],
  fallback: number
): number {
  const temps = customs
    .map((c) => c.temperature)
    .filter((t): t is number => typeof t === "number" && !Number.isNaN(t));
  if (temps.length === 0) return fallback;
  const avg = temps.reduce((a, b) => a + b, 0) / temps.length;
  return Math.min(2, Math.max(0, avg));
}

/**
 * 按用户所选顺序拆分内置 / 自定义；自定义用各自模板；与内置混选时先拼内置块再拼自定义块（211800 §9）。
 */
export function buildOpenAiOptimizeMessagesForRequest(input: {
  text: string;
  modes: readonly string[];
  context: string;
  customById: ReadonlyMap<string, CustomOptimizeMode>;
}): { system: string; user: string; temperature: number } {
  const customOrdered: CustomOptimizeMode[] = [];
  const builtinOrdered: string[] = [];

  for (const m of input.modes) {
    const c = input.customById.get(m);
    if (c) customOrdered.push(c);
    else if (BUILTIN_OPTIMIZE_MODE_LABELS[m]) builtinOrdered.push(m);
  }

  if (customOrdered.length === 0) {
    return buildOpenAiOptimizeMessages({
      text: input.text,
      modes: builtinOrdered.length > 0 ? builtinOrdered : input.modes,
      context: input.context,
    });
  }

  const mode_instructions = buildModeInstructions(builtinOrdered);
  const baseMap = {
    mode_instructions,
    text: input.text,
    context: input.context,
  };

  const systemParts = customOrdered.map((c) => substituteTemplate(c.systemTemplate, baseMap));
  const userParts = customOrdered.map((c) => substituteTemplate(c.userTemplate, baseMap));

  if (builtinOrdered.length > 0) {
    const builtinBlock = buildOpenAiOptimizeMessages({
      text: input.text,
      modes: builtinOrdered,
      context: input.context,
    });
    return {
      system: [builtinBlock.system, ...systemParts].join("\n\n---\n\n"),
      user: [builtinBlock.user, ...userParts].join("\n\n---\n\n"),
      temperature: mergeCustomTemperatures(customOrdered, builtinBlock.temperature),
    };
  }

  return {
    system: systemParts.join("\n\n---\n\n"),
    user: userParts.join("\n\n---\n\n"),
    temperature: mergeCustomTemperatures(customOrdered, BUILTIN_OPTIMIZE_TEMPERATURE),
  };
}
