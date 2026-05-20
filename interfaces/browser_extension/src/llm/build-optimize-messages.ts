import {
  BUILTIN_OPTIMIZE_MODE_LABELS,
  BUILTIN_OPTIMIZE_SYSTEM,
  BUILTIN_OPTIMIZE_TEMPERATURE,
  BUILTIN_OPTIMIZE_USER_PLAIN,
  BUILTIN_OPTIMIZE_USER_WITH_CONTEXT,
} from "../presets/builtin-optimize-presets";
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
