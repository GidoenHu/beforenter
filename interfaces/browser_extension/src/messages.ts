/** Content ↔ service worker：本机 optimize 等 */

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
