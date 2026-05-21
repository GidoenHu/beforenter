/**
 * 用户自定义 optimize mode（211800 附录 A 子集）。
 * 占位符白名单：text、context、mode_instructions
 */

export type CustomOptimizeMode = {
  id: string;
  label: string;
  systemTemplate: string;
  userTemplate: string;
  description?: string;
  temperature?: number;
};

const ID_RE = /^[a-z][a-z0-9_]{1,31}$/;

const PLACEHOLDER_RE = /\$\{(\w+)\}/g;

const ALLOWED_PH = new Set(["text", "context", "mode_instructions"]);

function invalidPlaceholders(template: string): string[] {
  const bad: string[] = [];
  let m: RegExpExecArray | null;
  const re = new RegExp(PLACEHOLDER_RE.source, "g");
  while ((m = re.exec(template)) !== null) {
    const name = m[1]!;
    if (!ALLOWED_PH.has(name)) bad.push(name);
  }
  return bad;
}

export function validateCustomModesArray(
  raw: unknown
): { ok: true; modes: CustomOptimizeMode[] } | { ok: false; error: string } {
  if (!Array.isArray(raw)) {
    return { ok: false, error: "根节点必须是 JSON 数组。" };
  }
  if (raw.length > 32) {
    return { ok: false, error: "最多 32 条自定义 mode。" };
  }
  const seen = new Set<string>();
  const modes: CustomOptimizeMode[] = [];
  for (let i = 0; i < raw.length; i++) {
    const row = raw[i];
    if (!row || typeof row !== "object") {
      return { ok: false, error: `第 ${i + 1} 项不是对象。` };
    }
    const o = row as Record<string, unknown>;
    const id = o.id;
    const label = o.label;
    const systemTemplate = o.systemTemplate;
    const userTemplate = o.userTemplate;
    if (typeof id !== "string" || !ID_RE.test(id)) {
      return {
        ok: false,
        error: `第 ${i + 1} 项 id 须匹配 ^[a-z][a-z0-9_]{1,31}$。`,
      };
    }
    if (seen.has(id)) {
      return { ok: false, error: `重复的 id：${id}` };
    }
    seen.add(id);
    if (typeof label !== "string" || label.length === 0 || label.length > 64) {
      return { ok: false, error: `第 ${i + 1} 项 label 须为 1～64 字符。` };
    }
    if (typeof systemTemplate !== "string" || systemTemplate.length > 12000) {
      return { ok: false, error: `第 ${i + 1} 项 systemTemplate 无效或过长（≤12000）。` };
    }
    if (typeof userTemplate !== "string" || userTemplate.length > 12000) {
      return { ok: false, error: `第 ${i + 1} 项 userTemplate 无效或过长（≤12000）。` };
    }
    for (const tpl of [systemTemplate, userTemplate]) {
      const bad = invalidPlaceholders(tpl);
      if (bad.length > 0) {
        return {
          ok: false,
          error: `第 ${i + 1} 项含非法占位符：${bad.join(
            ", "
          )}。仅允许 text、context、mode_instructions。`,
        };
      }
    }
    let description: string | undefined;
    if (o.description !== undefined) {
      if (typeof o.description !== "string" || o.description.length > 256) {
        return { ok: false, error: `第 ${i + 1} 项 description 过长（≤256）。` };
      }
      description = o.description;
    }
    let temperature: number | undefined;
    if (o.temperature !== undefined) {
      if (typeof o.temperature !== "number" || o.temperature < 0 || o.temperature > 2) {
        return { ok: false, error: `第 ${i + 1} 项 temperature 须在 0～2。` };
      }
      temperature = o.temperature;
    }
    const extra = Object.keys(o).filter(
      (k) =>
        !["id", "label", "systemTemplate", "userTemplate", "description", "temperature"].includes(k)
    );
    if (extra.length > 0) {
      return { ok: false, error: `第 ${i + 1} 项含未知字段：${extra.join(", ")}` };
    }
    modes.push({
      id,
      label,
      systemTemplate,
      userTemplate,
      description,
      temperature,
    });
  }
  return { ok: true, modes };
}

export function parseCustomModesFromStorage(raw: unknown): CustomOptimizeMode[] {
  if (raw === undefined || raw === null) return [];
  const v = validateCustomModesArray(raw);
  return v.ok ? v.modes : [];
}

export function customModesToMap(modes: readonly CustomOptimizeMode[]): Map<string, CustomOptimizeMode> {
  const m = new Map<string, CustomOptimizeMode>();
  for (const c of modes) {
    m.set(c.id, c);
  }
  return m;
}
