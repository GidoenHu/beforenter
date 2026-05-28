/**
 * 区块级「?」帮助：点击打开小 dialog，减少默认界面上的长段说明。
 * 设计：docs/designs/202605231100-browser-extension-premium-ux-adapters-and-core-journey.md §1.4
 */

export const HELP_TIP_BUTTON_CSS = `
  .help-btn {
    all: unset;
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.25rem;
    height: 1.25rem;
    border-radius: 999px;
    font: 600 11px/1 ui-sans-serif, system-ui, sans-serif;
    cursor: pointer;
    color: inherit;
    opacity: 0.72;
    border: 1px solid color-mix(in srgb, currentColor 28%, transparent);
    background: color-mix(in srgb, currentColor 8%, transparent);
    flex-shrink: 0;
  }
  .help-btn:hover { opacity: 1; }
  .help-btn:focus-visible {
    outline: 2px solid #5eead4;
    outline-offset: 2px;
    opacity: 1;
  }
  .section-head {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .section-head h2 { margin: 0; flex: 1 1 auto; }
  .panel-head {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    padding-bottom: 8px;
    border-bottom: 1px solid rgba(255,255,255,.08);
    margin-bottom: 4px;
  }
  .panel-head h2 {
    margin: 0;
    flex: 1 1 auto;
    padding: 4px 2px 0;
    border: none;
  }
  .inline-alert {
    font-size: 12px;
    color: #fde68a;
    background: rgba(251, 191, 36, 0.1);
    border: 1px solid rgba(251, 191, 36, 0.35);
    border-radius: 8px;
    padding: 8px 10px;
    margin: 4px 0 6px;
  }
  .inline-alert[hidden] { display: none !important; }
`;

export const HELP_DIALOG_CSS = `
  .bn-help-dialog {
    max-width: min(420px, 92vw);
    border: none;
    border-radius: 12px;
    padding: 0;
    box-shadow: 0 16px 48px rgba(0,0,0,.35);
    color: CanvasText;
    background: Canvas;
  }
  .bn-help-dialog::backdrop { background: rgba(0,0,0,.4); }
  .bn-help-dialog article {
    padding: 14px 16px 16px;
    font: 13px/1.5 ui-sans-serif, system-ui, sans-serif;
  }
  .bn-help-dialog h3 {
    margin: 0 0 10px;
    font-size: 14px;
  }
  .bn-help-dialog p { margin: 0 0 8px; opacity: 0.9; }
  .bn-help-dialog p:last-child { margin-bottom: 0; }
  .bn-help-dialog footer {
    display: flex;
    justify-content: flex-end;
    padding: 0 16px 14px;
  }
  .bn-help-dialog footer button {
    font: inherit;
    padding: 6px 12px;
    border-radius: 8px;
    cursor: pointer;
    border: 1px solid color-mix(in srgb, CanvasText 18%, transparent);
    background: color-mix(in srgb, CanvasText 6%, transparent);
  }
`;

let sharedHelpDialog: HTMLDialogElement | null = null;
let activeHelpTrigger: HTMLElement | null = null;
let helpDialogListenersBound = false;

function closeHelpDialog(): void {
  if (sharedHelpDialog?.open) sharedHelpDialog.close();
  activeHelpTrigger = null;
}

function ensureHelpDialog(): HTMLDialogElement {
  if (!document.getElementById("bn-help-dialog-style")) {
    const style = document.createElement("style");
    style.id = "bn-help-dialog-style";
    style.textContent = HELP_DIALOG_CSS;
    document.head.appendChild(style);
  }
  if (sharedHelpDialog?.isConnected) return sharedHelpDialog;
  const dlg = document.createElement("dialog");
  dlg.className = "bn-help-dialog";
  dlg.innerHTML = `
    <article id="bn-help-body"></article>
    <footer><button type="button" id="bn-help-close">关闭</button></footer>
  `;
  document.body.appendChild(dlg);
  dlg.querySelector("#bn-help-close")?.addEventListener("click", () => closeHelpDialog());
  sharedHelpDialog = dlg;
  return dlg;
}

function bindHelpDialogListenersOnce(dlg: HTMLDialogElement): void {
  if (helpDialogListenersBound) return;
  helpDialogListenersBound = true;
  dlg.addEventListener("click", (e) => {
    if (e.target === dlg) closeHelpDialog();
  });
  dlg.addEventListener("close", () => {
    activeHelpTrigger = null;
  });
}

/** 打开帮助；同一触发器再次调用则关闭。 */
export function toggleHelpDialog(
  trigger: HTMLElement,
  title: string,
  htmlBody: string
): void {
  const dlg = ensureHelpDialog();
  bindHelpDialogListenersOnce(dlg);
  if (dlg.open && activeHelpTrigger === trigger) {
    closeHelpDialog();
    return;
  }
  activeHelpTrigger = trigger;
  const body = dlg.querySelector("#bn-help-body") as HTMLElement;
  body.innerHTML = `<h3>${title}</h3>${htmlBody}`;
  if (!dlg.open) dlg.showModal();
}

export function createHelpButton(
  ariaLabel: string,
  title: string,
  htmlBody: string
): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "help-btn";
  btn.textContent = "?";
  btn.setAttribute("aria-label", ariaLabel);
  btn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleHelpDialog(btn, title, htmlBody);
  });
  return btn;
}

/** 选项页：为带 data-help-id 的按钮绑定文案表 */
export function wireOptionsHelpTips(
  copyById: Record<string, { title: string; body: string }>
): void {
  for (const btn of Array.from(
    document.querySelectorAll<HTMLButtonElement>("button.help-btn[data-help-id]")
  )) {
    const id = btn.dataset.helpId;
    if (!id) continue;
    const copy = copyById[id];
    if (!copy) continue;
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      toggleHelpDialog(btn, copy.title, copy.body);
    });
  }
}
