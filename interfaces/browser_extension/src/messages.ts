/** Content ↔ service worker：本机 optimize / BYOK / 连接状态（content 不读取 apiKey） */

export type BeforenterOptimizeMessage = {
  type: "BEFORENTER_OPTIMIZE";
  text: string;
  /** 单一整理模式 id */
  modeId?: string;
  /** @deprecated 仅取首项 */
  modes?: string[];
  context?: string;
  /** BYOK：浮层当前选中的连接 id（避免与 storage 竞态） */
  endpointId?: string;
};

export type BeforenterTestByokDraft = {
  baseUrl: string;
  model: string;
  apiKey: string;
};

export type BeforenterTestByokMessage = {
  type: "BEFORENTER_TEST_BYOK";
  /** 已保存连接 id（storage） */
  endpointId?: string;
  /** 选项页草稿（优先于 endpointId） */
  draft?: BeforenterTestByokDraft;
};

export type BeforenterTestByokResponse =
  | { ok: true; ms: number; detail: string }
  | { ok: false; error: string };

export type BeforenterOptimizeResponse =
  | { ok: true; optimized: string }
  | { ok: false; error: string };

export function isOptimizeMessage(x: unknown): x is BeforenterOptimizeMessage {
  return (
    typeof x === "object" &&
    x !== null &&
    (x as BeforenterOptimizeMessage).type === "BEFORENTER_OPTIMIZE" &&
    typeof (x as BeforenterOptimizeMessage).text === "string"
  );
}

export type BeforenterConnectionInfoMessage = {
  type: "BEFORENTER_GET_CONNECTION_INFO";
};

export type ByokEndpointPanelInfo = {
  id: string;
  label: string;
  model: string;
  enabledInPanel: boolean;
  runnable: boolean;
};

export type BeforenterConnectionInfoResponse = {
  activeProfile: "local" | "byok";
  byokReady: boolean;
  activeEndpointId: string;
  /** 不含密钥；浮层下拉用 enabledInPanel */
  panelEndpoints: ByokEndpointPanelInfo[];
};

export function isConnectionInfoMessage(
  x: unknown
): x is BeforenterConnectionInfoMessage {
  return (
    typeof x === "object" &&
    x !== null &&
    (x as BeforenterConnectionInfoMessage).type === "BEFORENTER_GET_CONNECTION_INFO"
  );
}

export function isTestByokMessage(x: unknown): x is BeforenterTestByokMessage {
  return (
    typeof x === "object" &&
    x !== null &&
    (x as BeforenterTestByokMessage).type === "BEFORENTER_TEST_BYOK"
  );
}
