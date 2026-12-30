export function deepMerge(
  target: Record<string, unknown>,
  source: Record<string, unknown>,
): Record<string, unknown> {
  for (const key of Object.keys(source)) {
    const incoming = source[key];
    if (isMergeableObject(incoming)) {
      const existing = target[key];
      if (!isMergeableObject(existing) || Object.getPrototypeOf(existing) === null) {
        target[key] = {};
      }
      deepMerge(target[key] as Record<string, unknown>, incoming);
    } else {
      target[key] = incoming;
    }
  }
  return target;
}

function isMergeableObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
