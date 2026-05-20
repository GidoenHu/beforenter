/** 与 Python `string.Template` 的 \`${name}\` 子集对齐（optimize 模板仅用此类占位符）。 */
export function substituteTemplate(
  template: string,
  mapping: Record<string, string>
): string {
  return template.replace(/\$\{(\w+)\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(mapping, key) ? mapping[key]! : ""
  );
}
