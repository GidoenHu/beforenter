/**
 * 迁移：卸载旧版「选项开启后才动态注册」的 generic-longtext 脚本，避免与 manifest 静态注入双跑。
 */

const LEGACY_GENERIC_SCRIPT_ID = "beforenterGenericLongtext";

let cleanupChain: Promise<void> = Promise.resolve();

async function runCleanup(): Promise<void> {
  const registered = await chrome.scripting.getRegisteredContentScripts();
  if (!registered.some((s) => s.id === LEGACY_GENERIC_SCRIPT_ID)) return;
  try {
    await chrome.scripting.unregisterContentScripts({
      ids: [LEGACY_GENERIC_SCRIPT_ID],
    });
  } catch {
    /* 已卸载或竞态 */
  }
}

/** 扩展安装/启动时调用一次即可 */
export function unregisterLegacyGenericContentScript(): Promise<void> {
  cleanupChain = cleanupChain.then(runCleanup).catch(() => {});
  return cleanupChain;
}
