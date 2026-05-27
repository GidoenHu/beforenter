/**
 * Ollama 默认拒绝 chrome-extension:// Origin（403 空 body）。
 * 对扩展发往本机 127.0.0.1 / localhost 的请求去掉 Origin，用户无需配置 OLLAMA_ORIGINS。
 * @see https://github.com/ollama/ollama/issues/2308
 */

const LOCAL_OLLAMA_DNR_RULE_ID = 9001;

export async function registerLocalOllamaCorsBypassRules(): Promise<void> {
  const extensionId = chrome.runtime.id;
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: [LOCAL_OLLAMA_DNR_RULE_ID],
    addRules: [
      {
        id: LOCAL_OLLAMA_DNR_RULE_ID,
        priority: 1,
        action: {
          type: "modifyHeaders",
          requestHeaders: [{ header: "Origin", operation: "remove" }],
        },
        condition: {
          initiatorDomains: [extensionId],
          requestDomains: ["127.0.0.1", "localhost"],
          resourceTypes: ["xmlhttprequest", "other"],
        },
      },
    ],
  });
}
