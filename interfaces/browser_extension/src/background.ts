import { STORAGE_KEYS } from "./config/extension-config";
import {
  isConnectionInfoMessage,
  isOptimizeMessage,
  type BeforenterConnectionInfoResponse,
  type BeforenterOptimizeResponse,
} from "./messages";
import { openAiCompatibleOptimize } from "./llm/openai-compatible-optimize";
import { runLocalOptimize } from "./background/local-optimize";
import {
  byokIsRunnable,
  getActiveProfile,
  getByokSettings,
  getLocalApiBaseUrl,
  migrateLegacyApiBaseUrlOnce,
} from "./background/storage-read";
import { syncGenericLongtextContentScript } from "./background/sync-generic-script";

async function originPermissionGranted(urlStr: string): Promise<boolean> {
  try {
    const u = new URL(urlStr);
    return await chrome.permissions.contains({ origins: [`${u.origin}/*`] });
  } catch {
    return false;
  }
}

chrome.runtime.onInstalled.addListener(() => {
  void migrateLegacyApiBaseUrlOnce();
  void syncGenericLongtextContentScript();
});

chrome.runtime.onStartup.addListener(() => {
  void syncGenericLongtextContentScript();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes[STORAGE_KEYS.genericHostEnabled]) {
    void syncGenericLongtextContentScript();
  }
});

chrome.action.onClicked.addListener(() => {
  void chrome.runtime.openOptionsPage();
});

chrome.runtime.onMessage.addListener(
  (
    message: unknown
  ): Promise<BeforenterOptimizeResponse | BeforenterConnectionInfoResponse> | undefined => {
    if (isConnectionInfoMessage(message)) {
      return (async (): Promise<BeforenterConnectionInfoResponse> => {
        const activeProfile = await getActiveProfile();
        const byok = await getByokSettings();
        return {
          activeProfile,
          byokReady: activeProfile === "byok" && byokIsRunnable(byok),
        };
      })();
    }

    if (!isOptimizeMessage(message)) return undefined;

    return (async (): Promise<BeforenterOptimizeResponse> => {
      const modes = message.modes ?? ["clarity", "concise"];
      const context = message.context ?? "";
      const profile = await getActiveProfile();

      if (profile === "byok") {
        const byok = await getByokSettings();
        if (!byokIsRunnable(byok)) {
          return {
            ok: false,
            error: "BYOK 未配置完整：请在扩展选项页填写 Base URL、Model 与 API Key。",
          };
        }
        const allowed = await originPermissionGranted(byok.baseUrl);
        if (!allowed) {
          return {
            ok: false,
            error:
              "尚未授予该 BYOK 端点的网络权限：请在选项页保存设置并同意权限提示。",
          };
        }
        return openAiCompatibleOptimize({
          baseUrl: byok.baseUrl,
          apiKey: byok.apiKey,
          model: byok.model,
          text: message.text,
          modes,
          context,
        });
      }

      const base = await getLocalApiBaseUrl();
      return runLocalOptimize({
        apiBase: base,
        text: message.text,
        modes,
        context,
      });
    })();
  }
);
