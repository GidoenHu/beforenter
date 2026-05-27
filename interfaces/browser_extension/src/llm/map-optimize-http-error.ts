import { isLocalOpenAiCompatibleBase } from "../presets/byok-endpoint";

export function mapOptimizeHttpStatus(
  status: number,
  bodySnippet: string,
  baseUrl?: string
): string {
  const extra = bodySnippet.trim() ? ` ${bodySnippet.trim().slice(0, 240)}` : "";
  if (
    status === 403 &&
    baseUrl &&
    isLocalOpenAiCompatibleBase(baseUrl) &&
    !bodySnippet.trim()
  ) {
    return (
      "Ollama 拒绝了浏览器扩展来源（403，多为 CORS）。请完全退出 Ollama 后设置环境变量 " +
      "OLLAMA_ORIGINS=\"*\" 或 OLLAMA_ORIGINS=chrome-extension://* 再启动；详见选项页 BYOK 帮助。"
    );
  }
  if (status === 401 || status === 403) {
    return `密钥或权限无效（${status}）。${extra}`.trim();
  }
  if (status === 429) {
    return "请求过频，请稍后（429）。";
  }
  if (status >= 500) {
    return "服务暂不可用（5xx）。";
  }
  const t = bodySnippet.trim();
  return t ? `HTTP ${status}：${t.slice(0, 400)}` : `HTTP ${status}`;
}

export function mapOptimizeNetworkError(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
