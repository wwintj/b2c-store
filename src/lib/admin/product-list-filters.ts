import type {
  ProductReadinessOverallStatus,
  ProductReadinessResult
} from "@/lib/admin/product-readiness";

export type ProductListIssueFilter =
  | "missing_image"
  | "seo"
  | "missing_locale_content"
  | "inventory"
  | "missing_conversion_path";

export type ProductListStatusFilter = "DRAFT" | "ACTIVE" | "ARCHIVED";

export type ProductListFilter =
  | { type: "all" }
  | { type: "readiness"; value: ProductReadinessOverallStatus }
  | { type: "issue"; value: ProductListIssueFilter }
  | { type: "status"; value: ProductListStatusFilter };

export type ProductListFilterProduct = {
  product: {
    status: string;
  };
  readiness: ProductReadinessResult;
};

export type ProductListFilterCounts = {
  all: number;
  readiness: Record<ProductReadinessOverallStatus, number>;
  issue: Record<ProductListIssueFilter, number>;
  status: Record<ProductListStatusFilter, number>;
};

type ProductListFilterSection = {
  label: string;
  options: Array<{
    label: string;
    filter: ProductListFilter;
  }>;
};

const readinessValues: ProductReadinessOverallStatus[] = ["ready", "needs_attention", "not_ready"];
const issueValues: ProductListIssueFilter[] = [
  "missing_image",
  "seo",
  "missing_locale_content",
  "inventory",
  "missing_conversion_path"
];
const statusValues: ProductListStatusFilter[] = ["DRAFT", "ACTIVE", "ARCHIVED"];

export const productListFilterSections: ProductListFilterSection[] = [
  {
    label: "发布状态",
    options: [
      { label: "全部", filter: { type: "all" } },
      { label: "可以上架", filter: { type: "readiness", value: "ready" } },
      { label: "需要注意", filter: { type: "readiness", value: "needs_attention" } },
      { label: "暂不适合", filter: { type: "readiness", value: "not_ready" } }
    ]
  },
  {
    label: "主要问题",
    options: [
      { label: "缺主图", filter: { type: "issue", value: "missing_image" } },
      { label: "缺 SEO", filter: { type: "issue", value: "seo" } },
      { label: "缺多语言", filter: { type: "issue", value: "missing_locale_content" } },
      { label: "库存问题", filter: { type: "issue", value: "inventory" } },
      { label: "缺询盘路径", filter: { type: "issue", value: "missing_conversion_path" } }
    ]
  },
  {
    label: "产品状态",
    options: [
      { label: "草稿", filter: { type: "status", value: "DRAFT" } },
      { label: "已上架", filter: { type: "status", value: "ACTIVE" } },
      { label: "封存", filter: { type: "status", value: "ARCHIVED" } }
    ]
  }
];

export function normalizeProductListFilter(params: {
  readiness?: string;
  issue?: string;
  status?: string;
}): ProductListFilter {
  if (params.readiness) {
    return readinessValues.includes(params.readiness as ProductReadinessOverallStatus)
      ? { type: "readiness", value: params.readiness as ProductReadinessOverallStatus }
      : { type: "all" };
  }

  if (params.issue) {
    return issueValues.includes(params.issue as ProductListIssueFilter)
      ? { type: "issue", value: params.issue as ProductListIssueFilter }
      : { type: "all" };
  }

  if (params.status) {
    return statusValues.includes(params.status as ProductListStatusFilter)
      ? { type: "status", value: params.status as ProductListStatusFilter }
      : { type: "all" };
  }

  return { type: "all" };
}

export function productListFilterHref(
  filter: ProductListFilter,
  preservedParams: Record<string, string | undefined> = {}
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(preservedParams)) {
    if (value) params.set(key, value);
  }

  if (filter.type === "readiness") params.set("readiness", filter.value);
  if (filter.type === "issue") params.set("issue", filter.value);
  if (filter.type === "status") params.set("status", filter.value);

  const query = params.toString();
  return `/admin/products${query ? `?${query}` : ""}`;
}

export function isProductListFilterActive(current: ProductListFilter, filter: ProductListFilter) {
  if (current.type !== filter.type) return false;
  if (current.type === "all" && filter.type === "all") return true;
  if (current.type === "readiness" && filter.type === "readiness") return current.value === filter.value;
  if (current.type === "issue" && filter.type === "issue") return current.value === filter.value;
  if (current.type === "status" && filter.type === "status") return current.value === filter.value;
  return false;
}

export function productMatchesIssueFilter(readiness: ProductReadinessResult, issue: ProductListIssueFilter) {
  return readiness.issues.some((readinessIssue) => {
    if (issue === "missing_image") {
      return readinessIssue.id === "missing-image" || readinessIssue.id === "missing-primary-image";
    }

    if (issue === "seo") return readinessIssue.category === "seo";
    if (issue === "missing_locale_content") return readinessIssue.category === "language";
    if (issue === "inventory") return readinessIssue.category === "inventory";
    return readinessIssue.category === "conversion";
  });
}

export function buildProductListFilterCounts(products: ProductListFilterProduct[]): ProductListFilterCounts {
  const counts: ProductListFilterCounts = {
    all: products.length,
    readiness: {
      ready: 0,
      needs_attention: 0,
      not_ready: 0
    },
    issue: {
      missing_image: 0,
      seo: 0,
      missing_locale_content: 0,
      inventory: 0,
      missing_conversion_path: 0
    },
    status: {
      DRAFT: 0,
      ACTIVE: 0,
      ARCHIVED: 0
    }
  };

  for (const item of products) {
    counts.readiness[item.readiness.overallStatus] += 1;

    if (statusValues.includes(item.product.status as ProductListStatusFilter)) {
      counts.status[item.product.status as ProductListStatusFilter] += 1;
    }

    for (const issue of issueValues) {
      if (productMatchesIssueFilter(item.readiness, issue)) {
        counts.issue[issue] += 1;
      }
    }
  }

  return counts;
}

export function productMatchesListFilter(item: ProductListFilterProduct, filter: ProductListFilter) {
  if (filter.type === "all") return true;
  if (filter.type === "readiness") return item.readiness.overallStatus === filter.value;
  if (filter.type === "issue") return productMatchesIssueFilter(item.readiness, filter.value);
  return item.product.status === filter.value;
}

export function productListFilterCount(counts: ProductListFilterCounts, filter: ProductListFilter) {
  if (filter.type === "all") return counts.all;
  if (filter.type === "readiness") return counts.readiness[filter.value];
  if (filter.type === "issue") return counts.issue[filter.value];
  return counts.status[filter.value];
}
