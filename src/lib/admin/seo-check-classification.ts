import type { SeoCheckItem } from "@/lib/admin/seo-checker";

export type SeoAdminModuleGroup =
  | "site"
  | "sitemap"
  | "crawl"
  | "metadata"
  | "international"
  | "structured";

export type SeoAdminModuleFilter = "all" | SeoAdminModuleGroup;

const moduleGroups: Record<SeoAdminModuleGroup, { label: string; order: number }> = {
  site: { label: "站点与索引", order: 0 },
  sitemap: { label: "Sitemap", order: 1 },
  crawl: { label: "Robots 与 Noindex", order: 2 },
  metadata: { label: "Metadata 与 Open Graph", order: 3 },
  international: { label: "Canonical 与多语言", order: 4 },
  structured: { label: "结构化数据", order: 5 }
};

export const seoAdminModuleOptions: Array<{ id: SeoAdminModuleFilter; label: string }> = [
  { id: "all", label: "全部模块" },
  ...Object.entries(moduleGroups)
    .sort(([, left], [, right]) => left.order - right.order)
    .map(([id, value]) => ({ id: id as SeoAdminModuleGroup, label: value.label }))
];

const criticalWarningIds = new Set([
  "site-url",
  "site-https",
  "indexing-enabled",
  "sitemap-enabled",
  "robots-enabled",
  "robots-sitemap",
  "canonical-home",
  "privacy-noindex"
]);

export function isCriticalSeoCheck(item: SeoCheckItem) {
  return item.severity === "error" || (
    item.severity === "warning"
    && (criticalWarningIds.has(item.id) || item.id.startsWith("privacy-noindex:"))
  );
}

export function seoAdminModuleGroup(item: Pick<SeoCheckItem, "module">): SeoAdminModuleGroup {
  if (item.module === "Sitemap") return "sitemap";
  if (item.module === "Robots" || item.module === "隐私页 noindex") return "crawl";
  if (item.module === "Metadata" || item.module === "Open Graph") return "metadata";
  if (item.module === "Canonical" || item.module === "多语言 SEO") return "international";
  if (item.module === "结构化数据") return "structured";
  return "site";
}

export function normalizeSeoAdminModule(value?: string): SeoAdminModuleFilter {
  return seoAdminModuleOptions.some((item) => item.id === value) ? value as SeoAdminModuleFilter : "all";
}

export function filterSeoChecksByModule(items: SeoCheckItem[], module: SeoAdminModuleFilter) {
  return module === "all" ? items : items.filter((item) => seoAdminModuleGroup(item) === module);
}

export function groupSeoChecks(items: SeoCheckItem[]) {
  const grouped = new Map<SeoAdminModuleGroup, SeoCheckItem[]>();
  for (const item of items) {
    const group = seoAdminModuleGroup(item);
    grouped.set(group, [...(grouped.get(group) ?? []), item]);
  }

  return [...grouped.entries()]
    .sort(([left], [right]) => moduleGroups[left].order - moduleGroups[right].order)
    .map(([id, checks]) => ({ id, label: moduleGroups[id].label, checks }));
}

export function splitActionableSeoChecks(items: SeoCheckItem[]) {
  const critical: SeoCheckItem[] = [];
  const other: SeoCheckItem[] = [];

  for (const item of items) {
    (isCriticalSeoCheck(item) ? critical : other).push(item);
  }

  return { critical, other };
}
