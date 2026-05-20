import {
  CHATGPT_URL_MATCHES,
  PRESET_GENERIC_URL_MATCHES,
} from "../config/preset-generic-hosts";
import { STORAGE_KEYS } from "../config/extension-config";

const GENERIC_SCRIPT_ID = "beforenterGenericLongtext";

const EXCLUDE_FROM_ALL_URLS: string[] = [
  ...CHATGPT_URL_MATCHES,
  ...PRESET_GENERIC_URL_MATCHES,
];

/** 串行化，避免 onInstalled / onStartup / storage 并发触发重复 register */
let syncChain: Promise<void> = Promise.resolve();

async function runSyncInternal(): Promise<void> {
  const items = await chrome.storage.local.get(STORAGE_KEYS.genericHostEnabled);
  const enabled = items[STORAGE_KEYS.genericHostEnabled] === true;

  const registered = await chrome.scripting.getRegisteredContentScripts();
  const hasId = registered.some((s) => s.id === GENERIC_SCRIPT_ID);
  if (hasId) {
    try {
      await chrome.scripting.unregisterContentScripts({ ids: [GENERIC_SCRIPT_ID] });
    } catch {
      /* ignore */
    }
  }

  if (!enabled) {
    return;
  }

  const hasAll = await chrome.permissions.contains({ origins: ["<all_urls>"] });
  if (!hasAll) {
    return;
  }

  try {
    await chrome.scripting.registerContentScripts([
      {
        id: GENERIC_SCRIPT_ID,
        matches: ["<all_urls>"],
        excludeMatches: [...EXCLUDE_FROM_ALL_URLS],
        js: ["generic-longtext.js"],
        runAt: "document_idle",
        persistAcrossSessions: true,
      },
    ]);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.includes("Duplicate") || msg.includes("already")) {
      try {
        await chrome.scripting.unregisterContentScripts({ ids: [GENERIC_SCRIPT_ID] });
      } catch {
        /* ignore */
      }
      await chrome.scripting.registerContentScripts([
        {
          id: GENERIC_SCRIPT_ID,
          matches: ["<all_urls>"],
          excludeMatches: [...EXCLUDE_FROM_ALL_URLS],
          js: ["generic-longtext.js"],
          runAt: "document_idle",
          persistAcrossSessions: true,
        },
      ]);
      return;
    }
    throw e;
  }
}

export function syncGenericLongtextContentScript(): Promise<void> {
  syncChain = syncChain.then(runSyncInternal).catch(() => {
    /* 静默：权限未授、竞态等不阻断扩展 */
  });
  return syncChain;
}
