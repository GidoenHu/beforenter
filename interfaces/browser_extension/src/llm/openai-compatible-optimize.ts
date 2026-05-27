import { buildOpenAiOptimizeMessagesForRequest } from "./build-optimize-messages";
import { customModesToMap, type CustomOptimizeMode } from "../presets/custom-mode";
import { mapOptimizeHttpStatus, mapOptimizeNetworkError } from "./map-optimize-http-error";

function joinUrl(base: string, path: string): string {
  const b = base.replace(/\/+$/, "");
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${b}${p}`;
}

function parseOpenAiErrorBody(text: string): string {
  try {
    const j = JSON.parse(text) as { error?: { message?: string } };
    const m = j?.error?.message;
    if (typeof m === "string" && m.trim()) return m.trim();
  } catch {
    /* ignore */
  }
  return text;
}

export async function openAiCompatibleOptimize(input: {
  baseUrl: string;
  apiKey: string;
  model: string;
  text: string;
  modeId: string;
  context: string;
  customModes?: readonly CustomOptimizeMode[];
}): Promise<{ ok: true; optimized: string } | { ok: false; error: string }> {
  const { system, user, temperature } = buildOpenAiOptimizeMessagesForRequest({
    text: input.text,
    modeId: input.modeId,
    context: input.context,
    customById: customModesToMap(input.customModes ?? []),
  });
  const url = joinUrl(input.baseUrl, "/chat/completions");
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (input.apiKey.trim()) {
    headers.Authorization = `Bearer ${input.apiKey.trim()}`;
  }
  try {
    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: input.model,
        temperature,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    });
    const rawText = await res.text();
    if (!res.ok) {
      const snippet = parseOpenAiErrorBody(rawText) || rawText;
      return {
        ok: false,
        error: mapOptimizeHttpStatus(res.status, snippet, input.baseUrl),
      };
    }
    const data = JSON.parse(rawText) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      return { ok: false, error: "invalid response shape（缺 choices[0].message.content）" };
    }
    return { ok: true, optimized: content.trim() };
  } catch (e) {
    return {
      ok: false,
      error: `无法连接或解析响应；检查网络或端点。${mapOptimizeNetworkError(e)}`,
    };
  }
}
