/** 从各类可编辑控件读取/写入纯文本（与 long-text-detector 解析结果配套）。 */

export function readEditablePlainText(el: HTMLElement): string {
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    return el.value;
  }

  let text = (el.innerText ?? el.textContent ?? "").replace(/\u00a0/g, " ");
  if (text.trim()) return text;

  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || !el.contains(active)) return text;

  if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) {
    return active.value;
  }
  return (active.innerText ?? active.textContent ?? "").replace(/\u00a0/g, " ");
}

export function writeEditablePlainText(el: HTMLElement, text: string): void {
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    el.value = text;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return;
  }

  el.focus();
  const sel = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(el);
  sel?.removeAllRanges();
  sel?.addRange(range);
  document.execCommand("insertText", false, text);
}
