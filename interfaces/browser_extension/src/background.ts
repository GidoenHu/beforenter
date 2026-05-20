import { isComposerStateMessage } from "./messages";

chrome.runtime.onMessage.addListener((message: unknown, sender) => {
  if (!isComposerStateMessage(message)) return;
  const tabId = sender.tab?.id;
  if (tabId === undefined) return;
  if (message.found) {
    void chrome.action.setBadgeText({ tabId, text: "·" });
    void chrome.action.setBadgeBackgroundColor({ tabId, color: "#0f766e" });
  } else {
    void chrome.action.setBadgeText({ tabId, text: "" });
  }
});
