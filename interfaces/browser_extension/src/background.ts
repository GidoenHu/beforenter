import {
  DEFAULT_API_BASE,
  STORAGE_KEYS,
} from "./config/extension-config";
import {
  isOptimizeMessage,
  type BeforenterOptimizeResponse,
} from "./messages";

async function getApiBase(): Promise<string> {
  const items = await chrome.storage.local.get(STORAGE_KEYS.apiBaseUrl);
  const v = items[STORAGE_KEYS.apiBaseUrl];
  if (typeof v === "string" && /^https?:\/\//i.test(v.trim())) {
    return v.trim().replace(/\/$/, "");
  }
  return DEFAULT_API_BASE;
}

chrome.runtime.onMessage.addListener(
  (message: unknown): Promise<BeforenterOptimizeResponse> | undefined => {
    if (!isOptimizeMessage(message)) return undefined;
    return (async (): Promise<BeforenterOptimizeResponse> => {
      const base = await getApiBase();
      try {
        const res = await fetch(`${base}/api/optimize`, {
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
