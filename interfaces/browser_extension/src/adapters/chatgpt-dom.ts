/**
 * ChatGPT 网页主输入区探测（DOM 常变，需随站点改版维护）。
 * 设计：docs/designs/202605201200-browser-extension-ui-toolbar-config-ddd.md
 */

function visible(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  if (r.width < 32 || r.height < 12) return false;
  if (window.getComputedStyle(el).visibility === "hidden") return false;
  if (window.getComputedStyle(el).display === "none") return false;
  return true;
}

function querySend(): HTMLElement | null {
  return (
    document.querySelector<HTMLElement>('button[data-testid="send-button"]') ||
    document.querySelector<HTMLElement>('button[aria-label="Send prompt"]') ||
    document.querySelector<HTMLElement>('button[aria-label*="Send" i]')
  );
}

function findSendAndEditable(): {
  send: HTMLElement;
  composer: HTMLElement;
  shell: HTMLElement;
} | null {
  const send = querySend();
  if (!send) return null;

  const shell =
    (send.closest("form") as HTMLElement | null) ||
    (send.closest('[class*="composer"]') as HTMLElement | null) ||
    (send.closest("footer") as HTMLElement | null) ||
    (send.parentElement?.parentElement?.parentElement as HTMLElement | null);
  if (!shell) return null;

  const editable = shell.querySelector<HTMLElement>(
    'div[contenteditable="true"][role="textbox"], div[contenteditable="true"], textarea'
  );
  if (!editable || !visible(editable)) return null;
  return { send, composer: editable, shell };
}

function findViaHeuristic(): HTMLElement | null {
  const nodes = [
    ...Array.from(document.querySelectorAll<HTMLElement>('div[contenteditable="true"][role="textbox"]')),
    ...Array.from(document.querySelectorAll<HTMLElement>("textarea#prompt-textarea")),
    ...Array.from(document.querySelectorAll<HTMLElement>("textarea[placeholder]")),
  ];

  const scored = nodes
    .filter(visible)
    .map((el) => {
      const r = el.getBoundingClientRect();
      const area = r.width * r.height;
      const inLower = r.top > window.innerHeight * 0.25;
      return { el, area, inLower, bottom: r.bottom };
    })
    .filter((x) => x.area > 800 && x.inLower);

  scored.sort((a, b) => b.bottom - a.bottom || b.area - a.area);
  return scored[0]?.el ?? null;
}

/** 在工具栏行内，插在「语音」左侧；找不到语音则插在发送前。 */
export function findToolbarInsertAnchor(toolbar: HTMLElement, send: HTMLElement): HTMLElement {
  const buttons = Array.from(toolbar.querySelectorAll<HTMLElement>("button")).filter(visible);
  const sendIdx = buttons.indexOf(send);
  const idx = sendIdx >= 0 ? sendIdx : buttons.length - 1;
  for (let i = idx - 1; i >= 0; i--) {
    const b = buttons[i]!;
    const lab = (b.getAttribute("aria-label") || "").toLowerCase();
    const tid = (b.getAttribute("data-testid") || "").toLowerCase();
    if (
      lab.includes("voice") ||
      lab.includes("dictat") ||
      lab.includes("microphone") ||
      lab.includes("speech") ||
      lab.includes("话筒") ||
      tid.includes("voice") ||
      tid.includes("microphone")
    ) {
      return b;
    }
  }
  return send;
}

function resolveToolbar(send: HTMLElement): HTMLElement | null {
  let el: HTMLElement | null = send.parentElement as HTMLElement | null;
  for (let i = 0; i < 4 && el; i++) {
    const style = getComputedStyle(el);
    const flex = style.display.includes("flex") || style.display === "inline-flex";
    const hasSend = el.contains(send);
    const btnCount = el.querySelectorAll("button").length;
    if (hasSend && flex && btnCount >= 1) return el;
    el = el.parentElement as HTMLElement | null;
  }
  return (send.parentElement as HTMLElement) || null;
}

export type ComposerMountContext =
  | {
      kind: "toolbar";
      composer: HTMLElement;
      toolbar: HTMLElement;
      send: HTMLElement;
    }
  | { kind: "composer-fallback"; composer: HTMLElement };

export function findComposerMountContext(): ComposerMountContext | null {
  const se = findSendAndEditable();
  if (se) {
    const toolbar = resolveToolbar(se.send);
    if (toolbar?.contains(se.send)) {
      return {
        kind: "toolbar",
        composer: se.composer,
        toolbar,
        send: se.send,
      };
    }
    return { kind: "composer-fallback", composer: se.composer };
  }

  const composer = findViaHeuristic();
  if (!composer) return null;

  const send = querySend();
  if (send) {
    const shell =
      (send.closest("form") as HTMLElement | null) ||
      (send.closest('[class*="composer"]') as HTMLElement | null) ||
      (send.closest("footer") as HTMLElement | null);
    if (shell?.contains(composer)) {
      const toolbar = resolveToolbar(send);
      if (toolbar?.contains(send)) {
        return {
          kind: "toolbar",
          composer,
          toolbar,
          send,
        };
      }
    }
  }

  return { kind: "composer-fallback", composer };
}

function contextKey(ctx: ComposerMountContext | null): string {
  if (!ctx) return "";
  if (ctx.kind === "toolbar") {
    return `t:${ctx.toolbar}:${ctx.send}:${ctx.composer}`;
  }
  return `f:${ctx.composer}`;
}

export function watchComposerMountContext(
  onChange: (ctx: ComposerMountContext | null) => void
): () => void {
  let lastKey = "";
  const tick = () => {
    const next = findComposerMountContext();
    const key = contextKey(next);
    if (key !== lastKey) {
      lastKey = key;
      onChange(next);
    }
  };

  tick();
  const mo = new MutationObserver(() => {
    window.requestAnimationFrame(tick);
  });
  mo.observe(document.documentElement, { subtree: true, childList: true, attributes: true });

  const ro =
    typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(() => tick())
      : null;
  if (ro) ro.observe(document.documentElement);

  return () => {
    mo.disconnect();
    ro?.disconnect();
  };
}

/** @deprecated 仅兼容旧调用；请用 findComposerMountContext */
export function findChatComposer(): HTMLElement | null {
  return findComposerMountContext()?.composer ?? null;
}
