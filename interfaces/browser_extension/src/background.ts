import { STORAGE_KEYS } from "./config/extension-config";
import {
  isConnectionInfoMessage,
  isOptimizeMessage,
  isTestByokMessage,
  type BeforenterConnectionInfoResponse,
  type BeforenterOptimizeResponse,
  type BeforenterTestByokMessage,
  type BeforenterTestByokResponse,
} from "./messages";
import type { ByokEndpoint } from "./presets/byok-endpoint";
import { openAiCompatibleOptimize } from "./llm/openai-compatible-optimize";
import { probeOpenAiCompatibleEndpoint } from "./llm/openai-compatible-probe";
import { runLocalOptimize } from "./background/local-optimize";
import {
  byokEndpointIsRunnable,
  byokIsRunnable,
  getActiveByokEndpointId,
  getActiveProfile,
  getByokEndpoints,
  resolveByokEndpointForRequest,
  getCustomModes,
  getLocalApiBaseUrl,
  getStoredOptimizeModeId,
  migrateLegacyApiBaseUrlOnce,
  migrateOptimizeModeIdOnce,
} from "./background/storage-read";
import { LOCAL_OPTIMIZE_MODE_IDS } from "./presets/builtin-optimize-presets";
import { unregisterLegacyGenericContentScript } from "./background/sync-generic-script";
import { migrateLegacyByokToEndpoints } from "./presets/byok-endpoint";
import { registerLocalOllamaCorsBypassRules } from "./background/register-local-ollama-dnr";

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
  void migrateLegacyByokToEndpoints();
  void migrateOptimizeModeIdOnce();
  void unregisterLegacyGenericContentScript();
  void registerLocalOllamaCorsBypassRules();
});

chrome.runtime.onStartup.addListener(() => {
  void unregisterLegacyGenericContentScript();
  void registerLocalOllamaCorsBypassRules();
});

chrome.action.onClicked.addListener(() => {
  void chrome.runtime.openOptionsPage();
});

async function resolveEndpointForTest(
  message: BeforenterTestByokMessage
): Promise<ByokEndpoint | null> {
  if (message.draft) {
    const { baseUrl, model, apiKey } = message.draft;
    return {
      id: "__draft__",
      label: "",
      baseUrl: baseUrl.trim().replace(/\/+$/, ""),
      model: model.trim(),
      apiKey: apiKey.trim(),
      enabledInPanel: true,
    };
  }
  if (message.endpointId) {
    const endpoints = await getByokEndpoints();
    return endpoints.find((e) => e.id === message.endpointId) ?? null;
  }
  return resolveByokEndpointForRequest();
}

chrome.runtime.onMessage.addListener(
  (
    message: unknown
  ):
    | Promise<
        | BeforenterOptimizeResponse
        | BeforenterConnectionInfoResponse
        | BeforenterTestByokResponse
      >
    | undefined => {
    if (isTestByokMessage(message)) {
      return (async (): Promise<BeforenterTestByokResponse> => {
        const ep = await resolveEndpointForTest(message);
        if (!ep) {
          return { ok: false, error: "未找到要测试的连接。" };
        }
        if (!byokEndpointIsRunnable(ep)) {
          return {
            ok: false,
            error:
              "配置未就绪：请检查 Base URL、Model；云端须填 API Key，本机 Ollama 可留空或填 ollama。",
          };
        }
        const allowed = await originPermissionGranted(ep.baseUrl);
        if (!allowed) {
          return {
            ok: false,
            error:
              "尚未授予该端点的主机权限：请先在选项页保存并同意权限，或在本页测试前允许访问。",
          };
        }
        return probeOpenAiCompatibleEndpoint({
          baseUrl: ep.baseUrl,
          apiKey: ep.apiKey,
          model: ep.model,
        });
      })();
    }

    if (isConnectionInfoMessage(message)) {
      return (async (): Promise<BeforenterConnectionInfoResponse> => {
        const activeProfile = await getActiveProfile();
        const endpoints = await getByokEndpoints();
        const activeEndpointId = await getActiveByokEndpointId();
        const ready = activeProfile === "byok" ? await byokIsRunnable() : false;
        return {
          activeProfile,
          byokReady: ready,
          activeEndpointId,
          panelEndpoints: endpoints.map((e) => ({
            id: e.id,
            label: e.label,
            model: e.model,
            enabledInPanel: e.enabledInPanel,
            runnable: byokEndpointIsRunnable(e),
          })),
        };
      })();
    }

    if (!isOptimizeMessage(message)) return undefined;

    return (async (): Promise<BeforenterOptimizeResponse> => {
      const modeId =
        (typeof message.modeId === "string" && message.modeId.trim()) ||
        (Array.isArray(message.modes) && typeof message.modes[0] === "string"
          ? message.modes[0]
          : "") ||
        (await getStoredOptimizeModeId());
      const context = message.context ?? "";
      const profile = await getActiveProfile();

      if (profile === "byok") {
        const ep = await resolveByokEndpointForRequest(message.endpointId);
        if (!ep || !byokEndpointIsRunnable(ep)) {
          return {
            ok: false,
            error: "BYOK 未配置完整：请在选项页添加连接并选择可用的端点。",
          };
        }
        const allowed = await originPermissionGranted(ep.baseUrl);
        if (!allowed) {
          return {
            ok: false,
            error:
              "尚未授予该 BYOK 端点的主机权限：请在选项页保存设置并同意权限提示。",
          };
        }
        return openAiCompatibleOptimize({
          baseUrl: ep.baseUrl,
          apiKey: ep.apiKey,
          model: ep.model,
          text: message.text,
          modeId,
          context,
          customModes: await getCustomModes(),
        });
      }

      const base = await getLocalApiBaseUrl();
      const modesForLocal = LOCAL_OPTIMIZE_MODE_IDS.has(modeId) ? [modeId] : ["clarity"];
      return runLocalOptimize({
        apiBase: base,
        text: message.text,
        modes: modesForLocal,
        context,
      });
    })();
  }
);
