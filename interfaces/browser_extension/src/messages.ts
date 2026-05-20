/** Content script ↔ service worker（后续 L1 / 侧栏可复用） */

export type ComposerStateMessage = {
  type: "BEFORENTER_COMPOSER_STATE";
  found: boolean;
  host: string;
};

export function isComposerStateMessage(x: unknown): x is ComposerStateMessage {
  return (
    typeof x === "object" &&
    x !== null &&
    (x as ComposerStateMessage).type === "BEFORENTER_COMPOSER_STATE" &&
    typeof (x as ComposerStateMessage).found === "boolean" &&
    typeof (x as ComposerStateMessage).host === "string"
  );
}
