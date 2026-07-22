export const adminPageSizes = [20, 50, 100] as const;

export function parseAdminPage(value: unknown) {
  const page = Number.parseInt(typeof value === "string" ? value : "1", 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
}

export function parseAdminPageSize(value: unknown) {
  const pageSize = Number.parseInt(typeof value === "string" ? value : "20", 10);
  return adminPageSizes.includes(pageSize as (typeof adminPageSizes)[number]) ? pageSize : 20;
}

export function clampAdminPage(page: number, total: number, pageSize: number) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  return { page: Math.min(page, totalPages), totalPages };
}

export function buildAdminPageHref(path: string, values: Record<string, string | number | undefined>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  return `${path}${query.size ? `?${query}` : ""}`;
}
