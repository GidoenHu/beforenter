/**
 * ChatGPT 网页主输入区探测（DOM 常变，需随站点改版维护）。
 * 策略：优先从发送按钮向上找表单/容器内的可编辑区；失败则按视口下方大块 contenteditable 启发式。
 */

function visible(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  if (r.width < 32 || r.height < 12) return false;
  if (window.getComputedStyle(el).visibility === "hidden") return false;
  if (window.getComputedStyle(el).display === "none") return false;
  return true;
}

function findViaSendButton(): HTMLElement | null {
  const send =
    document.querySelector<HTMLElement>('button[data-testid="send-button"]') ||
    document.querySelector<HTMLElement>('button[aria-label="Send prompt"]') ||
    document.querySelector<HTMLElement>('button[aria-label*="Send" i]');
  if (!send) return null;

  const shell =
    send.closest("form") ||
    send.closest('[class*="composer"]') ||
    send.closest("footer") ||
    send.parentElement?.parentElement?.parentElement;
  if (!shell) return null;

  const editable = shell.querySelector<HTMLElement>(
    'div[contenteditable="true"][role="textbox"], div[contenteditable="true"], textarea'
  );
  if (!editable || !visible(editable)) return null;
  return editable;
}

function findViaHeuristic(): HTMLElement | null {
  const nodes = [
    ...Array.from(document.querySelectorAll<HTMLElement>('div[contenteditable="true"][role="textbox"]')),
    ...Array.from(document.querySelectorAll<HTMLElement>('textarea#prompt-textarea')),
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

export function findChatComposer(): HTMLElement | null {
  return findViaSendButton() ?? findViaHeuristic();
}

export function watchChatComposer(onChange: (el: HTMLElement | null) => void): () => void {
  let last: HTMLElement | null = null;
  const tick = () => {
    const next = findChatComposer();
    if (next !== last) {
      last = next;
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
