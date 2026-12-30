export const MAX_PUBLIC_PAGE = 1000;

export function parsePublicPage(value: string | null | undefined): number | null {
  if (value == null) return 1;
  if (!/^[1-9]\d*$/.test(value)) return null;
  const page = Number(value);
  return Number.isSafeInteger(page) && page <= MAX_PUBLIC_PAGE ? page : null;
}
