/**
 * 站点提示（非注入门闩）：用于 open shadow 穿透默认值等。
 * 全网 Tier B 由 manifest `<all_urls>` + all_frames 静态注入，见 241000 §8。
 */

import { CHATGPT_URL_MATCHES } from "./url-match-patterns";

export { CHATGPT_URL_MATCHES };

/** 历史动态注册排除列表（仅供迁移 unregister 引用，勿再用于门闩） */
export const LEGACY_PRESET_GENERIC_URL_MATCHES: readonly string[] = [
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

/** 翻译 / 部分 Chat 站 DOM 较深，扫描时默认穿透 open shadow */
export function prefersOpenShadowPierce(hostname: string): boolean {
  if (hostname === "gemini.google.com") return true;
  if (hostname === "chat.deepseek.com") return true;
  if (hostname.startsWith("translate.google.")) return true;
  return false;
}

/** @deprecated 使用 prefersOpenShadowPierce */
export function isPresetGenericHostname(hostname: string): boolean {
  return prefersOpenShadowPierce(hostname);
}
