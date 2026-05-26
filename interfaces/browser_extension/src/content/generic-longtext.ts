import { mountComposerAnchoredFloatingMarker } from "../ui/fallback-anchor-marker";
import { openOptimizePanel } from "../ui/optimize-panel";
import { STORAGE_KEYS } from "../config/extension-config";
import { resolveFocusedOptimizableEditable } from "./editable-focus";
import {
  isOptimizableEditable,
  resolveOptimizableEditableFromFocusEvent,
  resolveOptimizableEditableFromNode,
} from "./long-text-detector";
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
    return list.some((sub) => location.href.includes(sub));
  } catch {
    return false;
  }
}

/** 未写入 storage 时视为开启；仅显式 `false` 为暂停全网浮标 */
async function isFloatingMarkerPaused(): Promise<boolean> {
  try {
    const items = await chrome.storage.local.get(STORAGE_KEYS.genericHostEnabled);
    return items[STORAGE_KEYS.genericHostEnabled] === false;
  } catch {
    return false;
  }
}

async function shouldAttach(): Promise<boolean> {
  if (!isExtensionContextValid()) return false;
  if (isDedicatedChatHost()) return false;
  if (await urlBlacklisted()) return false;
  if (await isFloatingMarkerPaused()) return false;
  return true;
}

let unmount: (() => void) | null = null;
let lastTarget: HTMLElement | null = null;
let focusOutTimer: ReturnType<typeof setTimeout> | null = null;

function teardown(): void {
  unmount?.();
  unmount = null;
  lastTarget = null;
  if (focusOutTimer !== null) {
    clearTimeout(focusOutTimer);
    focusOutTimer = null;
  }
}

function focusStillOnTarget(target: HTMLElement): boolean {
  const focused = resolveFocusedOptimizableEditable();
  if (focused === target) return true;
  if (focused && target.contains(focused)) return true;
  const active = document.activeElement;
  if (active === target) return true;
  if (active instanceof Node && target.contains(active)) return true;
  if (resolveOptimizableEditableFromNode(active) === target) return true;
  return false;
}

function mountOn(el: HTMLElement): void {
  if (lastTarget === el && unmount) return;
  teardown();
  lastTarget = el;
  unmount = mountComposerAnchoredFloatingMarker(el, () => {
    openOptimizePanel(el);
  });
}

async function tryMountFocused(el: HTMLElement | null): Promise<void> {
  if (!(await shouldAttach())) {
    teardown();
    return;
  }
  if (!el || !isOptimizableEditable(el)) return;
  mountOn(el);
}

async function reconcileFocus(event?: FocusEvent): Promise<void> {
  const el = event
    ? (resolveOptimizableEditableFromFocusEvent(event) ?? resolveFocusedOptimizableEditable())
    : resolveFocusedOptimizableEditable();
  await tryMountFocused(el);
}

async function onFocusIn(event: FocusEvent): Promise<void> {
  if (focusOutTimer !== null) {
    clearTimeout(focusOutTimer);
    focusOutTimer = null;
  }
  if (!isExtensionContextValid()) {
    teardown();
    return;
  }
  await reconcileFocus(event);
}

function onFocusOut(): void {
  if (focusOutTimer !== null) clearTimeout(focusOutTimer);
  focusOutTimer = setTimeout(() => {
    focusOutTimer = null;
    if (!isExtensionContextValid()) {
      teardown();
      return;
    }
    if (lastTarget && focusStillOnTarget(lastTarget)) return;
    if (document.getElementById("beforenter-optimize-panel-host")) return;
    teardown();
  }, 120);
}

function scheduleReconcile(): void {
  requestAnimationFrame(() => {
    void reconcileFocus().catch(() => {
      if (!isExtensionContextValid()) teardown();
    });
  });
}

void (async () => {
  if (isDedicatedChatHost()) return;

  document.addEventListener(
    "focusin",
    (event) => {
      void onFocusIn(event).catch(() => {
        if (!isExtensionContextValid()) teardown();
      });
    },
    true
  );

  document.addEventListener("focusout", onFocusOut, true);

  document.addEventListener("pointerdown", scheduleReconcile, true);

  document.addEventListener("selectionchange", scheduleReconcile);

  chrome.storage.onChanged.addListener((changes, area) => {
    if (!isExtensionContextValid()) {
      teardown();
      return;
    }
    if (area !== "local") return;
    if (
      changes[STORAGE_KEYS.genericHostEnabled] ||
      changes[STORAGE_KEYS.genericHostBlacklist]
    ) {
      void reconcileFocus().catch(() => {
        if (!isExtensionContextValid()) teardown();
      });
    }
  });

  await reconcileFocus();
})();
