/**
 * 预置「长文本宿主」站点：在 manifest 中静态注入 generic-longtext.js，
 * 无需用户开启「全站扫描」或 <all_urls>。
 * 与动态注册的 <all_urls> 脚本互斥：后者须 excludeMatches 排除这些 URL，避免双注入。
 */

/** 与 manifest `content_scripts.matches` 及 sync-generic-script `excludeMatches` 保持一致 */
export const PRESET_GENERIC_URL_MATCHES: readonly string[] = [
  "https://translate.google.com/*",
  "https://translate.google.cn/*",
  "https://translate.google.co.jp/*",
  "https://translate.google.co.kr/*",
  "https://translate.google.de/*",
  "https://translate.google.fr/*",
  "https://translate.google.com.hk/*",
  "https://gemini.google.com/*",
  "https://chat.deepseek.com/*",
];

/** ChatGPT 专用脚本域名：generic-longtext 内早退；动态 <all_urls> 也应排除 */
export const CHATGPT_URL_MATCHES: readonly string[] = [
  "https://chatgpt.com/*",
  "https://*.chatgpt.com/*",
  "https://chat.openai.com/*",
];

export function isPresetGenericHostname(hostname: string): boolean {
  if (hostname === "gemini.google.com") return true;
  if (hostname === "chat.deepseek.com") return true;
  if (hostname.startsWith("translate.google.")) return true;
  return false;
}
