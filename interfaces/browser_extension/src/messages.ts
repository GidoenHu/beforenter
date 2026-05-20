/** Content ↔ service worker：本机 optimize / BYOK / 连接状态（content 不读取 apiKey） */

export type BeforenterOptimizeMessage = {
  type: "BEFORENTER_OPTIMIZE";
  text: string;
  modes?: string[];
  context?: string;
};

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

export type BeforenterConnectionInfoResponse = {
  activeProfile: "local" | "byok";
  /** BYOK 且已填 baseUrl+model+apiKey */
  byokReady: boolean;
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
