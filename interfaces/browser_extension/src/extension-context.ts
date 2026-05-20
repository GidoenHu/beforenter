/** Content script 在扩展热重载后仍会留在旧页面；此后 chrome.* 会抛「Extension context invalidated」。 */

export function isExtensionContextValid(): boolean {
  try {
    return Boolean(chrome.runtime?.id);
  } catch {
    return false;
  }
}

export function isExtensionContextInvalidatedError(e: unknown): boolean {
  const m = e instanceof Error ? e.message : String(e);
  return (
    m.includes("Extension context invalidated") ||
    m.includes("context invalidated")
  );
}
