export function mapOptimizeHttpStatus(status: number, bodySnippet: string): string {
  if (status === 401 || status === 403) {
    return "密钥或权限无效（401/403）。";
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
