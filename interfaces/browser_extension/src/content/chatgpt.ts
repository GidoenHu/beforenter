import { watchChatComposer } from "../adapters/chatgpt-dom";
import { mountComposerMarker } from "../ui/composer-marker";
import { openOptimizePanel } from "../ui/optimize-panel";

let unmountMarker: (() => void) | null = null;

watchChatComposer((composer) => {
  unmountMarker?.();
  unmountMarker = null;
  if (!composer) return;
  unmountMarker = mountComposerMarker(composer, () => {
    openOptimizePanel(composer);
  });
});
