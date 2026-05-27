import { mapOptimizeHttpStatus, mapOptimizeNetworkError } from "./map-optimize-http-error";

function joinUrl(base: string, path: string): string {
  const b = base.replace(/\/+$/, "");
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${b}${p}`;
}

function authHeaders(apiKey: string): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (apiKey.trim()) {
    headers.Authorization = `Bearer ${apiKey.trim()}`;
  }
  return headers;
}

function parseOpenAiErrorBody(text: string): string {
  try {
    const j = JSON.parse(text) as { error?: { message?: string } };
    const m = j?.error?.message;
    if (typeof m === "string" && m.trim()) return m.trim();
  } catch {
    /* ignore */
  }
  return text.trim();
}

export type ByokProbeResult =
  | { ok: true; ms: number; detail: string }
  | { ok: false; error: string };

/**
 * 探测 OpenAI 兼容端点：先 GET /models，失败再 POST 极简 chat/completions。
 */
export async function probeOpenAiCompatibleEndpoint(input: {
  baseUrl: string;
  apiKey: string;
  model: string;
}): Promise<ByokProbeResult> {
  const baseUrl = input.baseUrl.trim().replace(/\/+$/, "");
  const model = input.model.trim();
  if (!baseUrl || !/^https?:\/\//i.test(baseUrl)) {
    return { ok: false, error: "Base URL 须以 http:// 或 https:// 开头。" };
  }
  if (!model) {
    return { ok: false, error: "请填写 Model。" };
  }

  const headers = authHeaders(input.apiKey);
  const t0 = performance.now();

  try {
    const modelsRes = await fetch(joinUrl(baseUrl, "/models"), {
      method: "GET",
      headers,
    });
    const ms = Math.round(performance.now() - t0);
    if (modelsRes.ok) {
      return {
        ok: true,
        ms,
        detail: `GET /models → ${modelsRes.status}（${ms} ms）`,
      };
    }
    const modelsBody = parseOpenAiErrorBody(await modelsRes.text());
    if (modelsRes.status !== 404 && modelsRes.status !== 405) {
      return {
        ok: false,
        error: mapOptimizeHttpStatus(modelsRes.status, modelsBody, baseUrl),
      };
    }
  } catch (e) {
    return {
      ok: false,
      error: `无法连接：${mapOptimizeNetworkError(e)}`,
    };
  }

  const t1 = performance.now();
  try {
    const chatRes = await fetch(joinUrl(baseUrl, "/chat/completions"), {
      method: "POST",
      headers,
      body: JSON.stringify({
        model,
        max_tokens: 1,
        messages: [{ role: "user", content: "ping" }],
      }),
    });
    const ms = Math.round(performance.now() - t1);
    const raw = await chatRes.text();
    if (!chatRes.ok) {
      const snippet = parseOpenAiErrorBody(raw) || raw;
      return {
        ok: false,
        error: mapOptimizeHttpStatus(chatRes.status, snippet, baseUrl),
      };
    }
    return {
      ok: true,
      ms,
      detail: `POST /chat/completions → ${chatRes.status}（${ms} ms）`,
    };
  } catch (e) {
    return {
      ok: false,
      error: `无法连接：${mapOptimizeNetworkError(e)}`,
    };
  }
}
