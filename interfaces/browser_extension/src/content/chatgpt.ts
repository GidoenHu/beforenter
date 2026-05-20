import { watchChatComposer } from "../adapters/chatgpt-dom";
import type { ComposerStateMessage } from "../messages";

const post = (found: boolean) => {
  const msg: ComposerStateMessage = {
    type: "BEFORENTER_COMPOSER_STATE",
    found,
    host: location.hostname,
  };
  void chrome.runtime.sendMessage(msg);
};

watchChatComposer((el) => {
  post(Boolean(el));
});
