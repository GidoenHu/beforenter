import {
  isOptimizeMessage,
  type BeforenterOptimizeResponse,
} from "./messages";

/** 与 README 中 `uvicorn … --port 8000` 一致；可改源码或后续改 storage。 */
const API_BASE = "http://127.0.0.1:8000";

chrome.runtime.onMessage.addListener(
  (message: unknown): Promise<BeforenterOptimizeResponse> | undefined => {
    if (!isOptimizeMessage(message)) return undefined;
    return (async (): Promise<BeforenterOptimizeResponse> => {
      try {
        const res = await fetch(`${API_BASE}/api/optimize`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: message.text,
            modes: message.modes ?? ["clarity", "concise"],
            context: message.context ?? "",
          }),
        });
        if (!res.ok) {
          const t = await res.text();
          return { ok: false, error: t || res.statusText };
        }
        const data = (await res.json()) as { optimized_text?: string };
        if (typeof data.optimized_text !== "string") {
          return { ok: false, error: "invalid response shape" };
        }
        return { ok: true, optimized: data.optimized_text };
      } catch (e) {
        return {
          ok: false,
          error: e instanceof Error ? e.message : String(e),
        };
      }
    })();
  }
);
