import { mapOptimizeHttpStatus, mapOptimizeNetworkError } from "../llm/map-optimize-http-error";
import type { BeforenterOptimizeResponse } from "../messages";

export async function runLocalOptimize(input: {
  apiBase: string;
  text: string;
  modes: string[];
  context: string;
}): Promise<BeforenterOptimizeResponse> {
  const base = input.apiBase;
  try {
    const res = await fetch(`${base}/api/optimize`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: input.text,
        modes: input.modes.length > 0 ? input.modes : ["clarity", "concise"],
        context: input.context ?? "",
      }),
    });
    if (!res.ok) {
      const t = await res.text();
      return { ok: false, error: mapOptimizeHttpStatus(res.status, t || res.statusText) };
    }
    const data = (await res.json()) as { optimized_text?: string };
    if (typeof data.optimized_text !== "string") {
      return { ok: false, error: "invalid response shape" };
    }
    return { ok: true, optimized: data.optimized_text };
  } catch (e) {
    return {
      ok: false,
      error: `无法连接本机 API；检查服务与端口。${mapOptimizeNetworkError(e)}`,
    };
  }
}
