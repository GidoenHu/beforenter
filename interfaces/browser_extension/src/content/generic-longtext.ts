import { mountComposerAnchoredFloatingMarker } from "../ui/fallback-anchor-marker";
import { openOptimizePanel } from "../ui/optimize-panel";
import { STORAGE_KEYS } from "../config/extension-config";
import { isPresetGenericHostname } from "../config/preset-generic-hosts";
import { findBestLongTextEditable } from "./long-text-detector";
import { isExtensionContextValid } from "../extension-context";

function isDedicatedChatHost(): boolean {
  const h = location.hostname;
  return h === "chatgpt.com" || h.endsWith(".chatgpt.com") || h === "chat.openai.com";
}

function parseBlacklist(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
    .map((s) => s.trim());
}

async function urlBlacklisted(): Promise<boolean> {
  if (!isExtensionContextValid()) return false;
  try {
    const items = await chrome.storage.local.get(STORAGE_KEYS.genericHostBlacklist);
    const list = parseBlacklist(items[STORAGE_KEYS.genericHostBlacklist]);
    const href = location.href;
    return list.some((sub) => href.includes(sub));
  } catch {
    return false;
  }
}

async function shouldAttach(): Promise<boolean> {
  if (!isExtensionContextValid()) return false;
  if (isDedicatedChatHost()) return false;
  try {
    if (await urlBlacklisted()) return false;
    if (isPresetGenericHostname(location.hostname)) return true;
    const items = await chrome.storage.local.get(STORAGE_KEYS.genericHostEnabled);
    return items[STORAGE_KEYS.genericHostEnabled] === true;
  } catch {
    return false;
  }
}

let unmount: (() => void) | null = null;
let lastTarget: HTMLElement | null = null;
let mo: MutationObserver | null = null;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;

function teardown(): void {
  unmount?.();
  unmount = null;
  lastTarget = null;
  mo?.disconnect();
  mo = null;
  if (debounceTimer !== null) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
}

async function tick(): Promise<void> {
  try {
    if (!isExtensionContextValid()) {
      teardown();
      return;
    }

    if (!(await shouldAttach())) {
      teardown();
      return;
    }

    const el = findBestLongTextEditable();
    if (!el || !el.isConnected) {
      unmount?.();
      unmount = null;
      lastTarget = null;
      return;
    }

    if (lastTarget === el && unmount) return;

    unmount?.();
    lastTarget = el;
    unmount = mountComposerAnchoredFloatingMarker(el, () => {
      openOptimizePanel(el);
    });
  } catch {
    if (!isExtensionContextValid()) teardown();
  }
}

function scheduleTick(): void {
  if (!isExtensionContextValid()) {
    teardown();
    return;
  }
  if (debounceTimer !== null) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    void tick().catch(() => {
      if (!isExtensionContextValid()) teardown();
    });
  }, 120);
}

void (async () => {
  if (isDedicatedChatHost()) return;

  chrome.storage.onChanged.addListener((changes, area) => {
    if (!isExtensionContextValid()) {
      teardown();
      return;
    }
    if (area !== "local") return;
    if (changes[STORAGE_KEYS.genericHostEnabled] || changes[STORAGE_KEYS.genericHostBlacklist]) {
      scheduleTick();
    }
  });

  mo = new MutationObserver(() => {
    scheduleTick();
  });
  mo.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
  });

  scheduleTick();
})();
