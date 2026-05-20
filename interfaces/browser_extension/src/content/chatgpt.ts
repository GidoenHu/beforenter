import { watchComposerMountContext } from "../adapters/chatgpt-dom";
import { mountComposerAction } from "../ui/composer-marker";
import { openOptimizePanel } from "../ui/optimize-panel";

let unmountMarker: (() => void) | null = null;

watchComposerMountContext((ctx) => {
  unmountMarker?.();
  unmountMarker = null;
  if (!ctx) return;
  unmountMarker = mountComposerAction(ctx, () => {
    openOptimizePanel(ctx.composer);
  });
});
