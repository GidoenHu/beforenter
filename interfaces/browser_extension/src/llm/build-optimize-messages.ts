import {
  BUILTIN_OPTIMIZE_MODE_LABELS,
  BUILTIN_OPTIMIZE_SYSTEM,
  BUILTIN_OPTIMIZE_TEMPERATURE,
  BUILTIN_OPTIMIZE_USER_PLAIN,
  BUILTIN_OPTIMIZE_USER_WITH_CONTEXT,
} from "../presets/builtin-optimize-presets";
import type { CustomOptimizeMode } from "../presets/custom-mode";
import { substituteTemplate } from "./template-substitute";

export function buildModeInstructions(modeId: string): string {
  const lab = BUILTIN_OPTIMIZE_MODE_LABELS[modeId];
  return lab ? `- ${lab}` : "";
}

export function buildOpenAiOptimizeMessages(input: {
  text: string;
  modeId: string;
  context: string;
}): { system: string; user: string; temperature: number } {
  const mode_instructions = buildModeInstructions(input.modeId);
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

/**
 * 单 mode：自定义则整段用其模板；否则内置 preset。
 */
export function buildOpenAiOptimizeMessagesForRequest(input: {
  text: string;
  modeId: string;
  context: string;
  customById: ReadonlyMap<string, CustomOptimizeMode>;
}): { system: string; user: string; temperature: number } {
  const custom = input.customById.get(input.modeId);
  if (custom) {
    const mode_instructions = buildModeInstructions(input.modeId);
    const baseMap = {
      mode_instructions,
      text: input.text,
      context: input.context,
    };
    const system = substituteTemplate(custom.systemTemplate, baseMap);
    const user = substituteTemplate(custom.userTemplate, baseMap);
    const temperature =
      typeof custom.temperature === "number" && !Number.isNaN(custom.temperature)
        ? Math.min(2, Math.max(0, custom.temperature))
        : BUILTIN_OPTIMIZE_TEMPERATURE;
    return { system, user, temperature };
  }

  return buildOpenAiOptimizeMessages({
    text: input.text,
    modeId: input.modeId,
    context: input.context,
  });
}
