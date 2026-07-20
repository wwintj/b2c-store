import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { ConfirmSubmitButton } from "@/components/admin/confirm-submit-button";
import { Button } from "@/components/ui/button";
import {
  deleteProduct,
  movePinnedProduct,
  toggleProductPinned,
  toggleProductStatus
} from "@/lib/admin/catalog-actions";
import {
  buildProductListFilterCounts,
  isProductListFilterActive,
  normalizeProductListFilter,
  productListFilterCount,
  productListFilterHref,
  productListFilterSections,
  productMatchesListFilter
} from "@/lib/admin/product-list-filters";
import { buildProductReadiness, type ProductReadinessOverallStatus } from "@/lib/admin/product-readiness";
import { formatPrice } from "@/lib/catalog";
import { prisma } from "@/lib/prisma";
import { getCartSettings } from "@/lib/settings/cart-settings";
import { getContactSettings } from "@/lib/settings/contact-settings";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";

const errorMessages: Record<string, string> = {
  missing_required_fields: "請填寫必填欄位。",
  slug_exists: "slug 已存在，請更換一個。",
  unsupported_file_type: "上傳檔案類型不支援。",
  file_too_large: "上傳檔案超過大小限制。",
  pinned_sort_unavailable: "置頂排序目前不可調整。"
};

const savedMessages: Record<string, string> = {
  product_deleted: "產品已移入已刪除產品。",
  product_published: "產品已上架。",
  product_unpublished: "產品已下架。",
  product_pinned: "產品已置頂。",
  product_unpinned: "已取消產品置頂。",
  product_pinned_sorted: "置頂排序已更新。"
};

const uncategorizedCategoryValue = "__none";
const productTypeOptions = [
  { value: "PHYSICAL", label: "實體商品" },
  { value: "DIGITAL", label: "數位商品" },
  { value: "SERVICE", label: "服務商品" }
];
const stockFilterOptions = [
  { value: "tracked", label: "追蹤庫存" },
  { value: "untracked", label: "不追蹤庫存" },
  { value: "in_stock", label: "有庫存" },
  { value: "low_stock", label: "低庫存" },
  { value: "out_of_stock", label: "缺貨" },
  { value: "backorder", label: "可缺貨下單" }
];

function readTranslation<T extends { locale: string; name: string }>(items: T[]) {
  return items.find((item) => item.locale === "en") ?? items[0];
}

function readCategoryTranslation<T extends { locale: string; name: string }>(items: T[]) {
  return items.find((item) => item.locale === "zh") ?? items.find((item) => item.locale === "en") ?? items[0];
}

function statusLabel(status: string) {
  if (status === "ACTIVE") return "上架";
  if (status === "DRAFT") return "草稿";
  return "封存";
}

function inventoryStatus(product: {
  stockQuantity: number;
  trackInventory: boolean;
  allowBackorder: boolean;
  lowStockThreshold: number;
}) {
  if (!product.trackInventory) return { label: "不追蹤", className: "bg-muted text-muted-foreground" };
  if (product.stockQuantity <= 0 && !product.allowBackorder) return { label: "缺貨", className: "bg-red-50 text-red-700" };
  if (product.stockQuantity <= product.lowStockThreshold) return { label: "低庫存", className: "bg-amber-50 text-amber-700" };
  return { label: "有庫存", className: "bg-green-50 text-green-700" };
}

function productTypeLabel(type: string) {
  return productTypeOptions.find((option) => option.value === type)?.label ?? type.toLowerCase();
}

function normalizedSearch(value?: string) {
  return value?.trim().slice(0, 100) || undefined;
}

function normalizedProductType(value?: string) {
  return productTypeOptions.some((option) => option.value === value) ? value : undefined;
}

function normalizedStockFilter(value?: string) {
  return stockFilterOptions.some((option) => option.value === value) ? value : undefined;
}

function matchesStockFilter(product: {
  stockQuantity: number;
  trackInventory: boolean;
  allowBackorder: boolean;
  lowStockThreshold: number;
}, stock?: string) {
  if (!stock) return true;
  if (stock === "tracked") return product.trackInventory;
  if (stock === "untracked") return !product.trackInventory;
  if (!product.trackInventory) return false;
  if (stock === "backorder") return product.stockQuantity <= 0 && product.allowBackorder;
  if (stock === "out_of_stock") return product.stockQuantity <= 0 && !product.allowBackorder;
  if (stock === "low_stock") return product.stockQuantity > 0 && product.stockQuantity <= product.lowStockThreshold;
  if (stock === "in_stock") return product.stockQuantity > product.lowStockThreshold;
  return true;
}

function readinessClassName(status: ProductReadinessOverallStatus) {
  if (status === "ready") return "border-emerald-200 bg-emerald-50 text-emerald-800";
  if (status === "needs_attention") return "border-amber-200 bg-amber-50 text-amber-800";
  return "border-red-200 bg-red-50 text-red-800";
}

export default async function AdminProductsPage({
  searchParams
}: {
  searchParams: Promise<{
    error?: string;
    saved?: string;
    readiness?: string;
    issue?: string;
    status?: string;
    q?: string;
    category?: string;
    type?: string;
    stock?: string;
  }>;
}) {
  noStore();

  const { error, saved, readiness, issue, status, q, category, type, stock } = await searchParams;
  const activeFilter = normalizeProductListFilter({ readiness, issue, status });
  const searchQuery = normalizedSearch(q);
  const selectedCategorySlug = category?.trim() || undefined;
  const selectedProductType = normalizedProductType(type);
  const selectedStockFilter = normalizedStockFilter(stock);
  const [products, categories, cartSettings, contactSettings, siteLanguageSettings] = await Promise.all([
    prisma.product.findMany({
      where: {
        deletedAt: null
      },
      include: {
        translations: true,
        images: {
          orderBy: {
            sortOrder: "asc"
          }
        },
        category: {
          include: {
            translations: true
          }
        }
      },
      orderBy: {
        createdAt: "desc"
      }
    }),
    prisma.category.findMany({
      include: {
        translations: true
      },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }]
    }),
    getCartSettings(),
    getContactSettings(),
    getSiteLanguageSettings()
  ]);
  const categoryOptions = categories.map((category) => {
    const translation = readCategoryTranslation(category.translations);
    return {
      id: category.id,
      slug: category.slug,
      label: translation?.name ?? category.slug,
      isActive: category.isActive
    };
  });
  const selectedCategory = selectedCategorySlug && selectedCategorySlug !== uncategorizedCategoryValue
    ? categoryOptions.find((item) => item.slug === selectedCategorySlug)
    : null;
  const hasInvalidCategory = Boolean(
    selectedCategorySlug &&
    selectedCategorySlug !== uncategorizedCategoryValue &&
    !selectedCategory
  );
  const enrichedProducts = products.map((product) => ({
    product,
    readiness: buildProductReadiness(product, {
      cartSettings,
      contactSettings,
      siteLanguageSettings
    })
  }));
  const baseFilteredProducts = enrichedProducts.filter(({ product }) => {
    if (hasInvalidCategory) return false;
    if (selectedCategorySlug === uncategorizedCategoryValue && product.categoryId !== null) return false;
    if (selectedCategory && product.categoryId !== selectedCategory.id) return false;
    if (selectedProductType && product.type !== selectedProductType) return false;
    if (!matchesStockFilter(product, selectedStockFilter)) return false;

    if (searchQuery) {
      const keyword = searchQuery.toLowerCase();
      const categoryTranslation = product.category ? readCategoryTranslation(product.category.translations) : null;
      const searchableText = [
        product.slug,
        product.type,
        categoryTranslation?.name,
        product.category?.slug,
        ...product.translations.flatMap((translation) => [
          translation.name,
          translation.shortDescription ?? "",
          translation.description ?? ""
        ])
      ].join(" ").toLowerCase();

      return searchableText.includes(keyword);
    }

    return true;
  });
  const preservedFilterParams = {
    q: searchQuery,
    category: selectedCategorySlug,
    type: selectedProductType,
    stock: selectedStockFilter
  };
  const filterCounts = buildProductListFilterCounts(baseFilteredProducts);
  const displayedProducts = baseFilteredProducts.filter((item) => productMatchesListFilter(item, activeFilter));
  const pinnedOrder = products
    .filter((product) => product.isPinned)
    .sort((left, right) => {
      const leftSort = left.pinnedSort ?? Number.MAX_SAFE_INTEGER;
      const rightSort = right.pinnedSort ?? Number.MAX_SAFE_INTEGER;
      if (leftSort !== rightSort) {
        return leftSort - rightSort;
      }

      return (right.pinnedAt?.getTime() ?? 0) - (left.pinnedAt?.getTime() ?? 0);
    })
    .map((product) => product.id);

  return (
    <AdminShell title="全部產品" description="管理產品基礎資訊、價格、分類和上架狀態。">
      <div className="space-y-5">
        <div className="flex flex-wrap justify-end gap-2">
          <Button asChild variant="outline">
            <Link href="/admin/products/deleted">已刪除產品</Link>
          </Button>
          <Button asChild>
            <Link href="/admin/products/new">新增產品</Link>
          </Button>
        </div>
        <AdminToast
          type={error ? "error" : "success"}
          message={error ? errorMessages[error] ?? "操作失敗，請稍後再試。" : saved ? savedMessages[saved] : undefined}
        />
        {error ? (
          <div className="rounded-md border bg-muted p-3 text-sm text-muted-foreground">
            {errorMessages[error] ?? "操作失敗，請稍後再試。"}
          </div>
        ) : null}
        <div className="rounded-lg border bg-card p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold">产品筛选</h2>
              <p className="text-xs text-muted-foreground">按关键词、分类、类型、库存、发布就绪检查和产品状态快速定位需要处理的产品。</p>
            </div>
            {activeFilter.type !== "all" || searchQuery || selectedCategorySlug || selectedProductType || selectedStockFilter ? (
              <Button asChild variant="outline" size="sm">
                <Link href="/admin/products">重置筛选</Link>
              </Button>
            ) : null}
          </div>
          <div className="space-y-3">
            <form action="/admin/products" className="grid gap-3 md:grid-cols-[minmax(180px,1.4fr)_minmax(180px,1fr)_minmax(140px,0.8fr)_minmax(140px,0.8fr)_auto]">
              {activeFilter.type === "readiness" ? <input type="hidden" name="readiness" value={activeFilter.value} /> : null}
              {activeFilter.type === "issue" ? <input type="hidden" name="issue" value={activeFilter.value} /> : null}
              {activeFilter.type === "status" ? <input type="hidden" name="status" value={activeFilter.value} /> : null}
              <label className="space-y-1 text-xs font-medium text-muted-foreground">
                <span>搜索</span>
                <input
                  name="q"
                  defaultValue={searchQuery ?? ""}
                  placeholder="产品名称、slug、分类"
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground"
                />
              </label>
              <label className="space-y-1 text-xs font-medium text-muted-foreground">
                <span>分类</span>
                <select
                  name="category"
                  defaultValue={selectedCategorySlug ?? ""}
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground"
                >
                  <option value="">全部分类</option>
                  <option value={uncategorizedCategoryValue}>未分类产品</option>
                  {hasInvalidCategory ? <option value={selectedCategorySlug}>无效分类：{selectedCategorySlug}</option> : null}
                  {categoryOptions.map((category) => (
                    <option key={category.id} value={category.slug}>
                      {category.label}{category.isActive ? "" : "（已停用）"}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs font-medium text-muted-foreground">
                <span>类型</span>
                <select
                  name="type"
                  defaultValue={selectedProductType ?? ""}
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground"
                >
                  <option value="">全部类型</option>
                  {productTypeOptions.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs font-medium text-muted-foreground">
                <span>库存</span>
                <select
                  name="stock"
                  defaultValue={selectedStockFilter ?? ""}
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground"
                >
                  <option value="">全部库存</option>
                  {stockFilterOptions.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </label>
              <div className="flex items-end">
                <Button type="submit" className="h-10 w-full md:w-auto">筛选</Button>
              </div>
            </form>
            {hasInvalidCategory ? (
              <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>分类不存在或已被删除：{selectedCategorySlug}</span>
                  <Button asChild variant="outline" size="sm">
                    <Link href="/admin/products">重置筛选</Link>
                  </Button>
                </div>
              </div>
            ) : searchQuery || selectedCategorySlug || selectedProductType || selectedStockFilter ? (
              <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                {searchQuery ? <span className="rounded-full bg-muted px-2 py-1">当前搜索：{searchQuery}</span> : null}
                {selectedCategory ? <span className="rounded-full bg-muted px-2 py-1">当前分类：{selectedCategory.label}{selectedCategory.isActive ? "" : "（已停用）"}</span> : null}
                {selectedCategorySlug === uncategorizedCategoryValue ? <span className="rounded-full bg-muted px-2 py-1">当前筛选：未分类产品</span> : null}
                {selectedProductType ? <span className="rounded-full bg-muted px-2 py-1">当前类型：{productTypeLabel(selectedProductType)}</span> : null}
                {selectedStockFilter ? <span className="rounded-full bg-muted px-2 py-1">当前库存：{stockFilterOptions.find((option) => option.value === selectedStockFilter)?.label}</span> : null}
              </div>
            ) : null}
            {productListFilterSections.map((section) => (
              <div key={section.label} className="flex flex-wrap items-center gap-2">
                <span className="min-w-16 text-xs font-medium text-muted-foreground">{section.label}</span>
                {section.options.map((option) => {
                  const isActive = isProductListFilterActive(activeFilter, option.filter);
                  const count = productListFilterCount(filterCounts, option.filter);

                  return (
                    <Link
                      key={`${option.filter.type}-${option.filter.type === "all" ? "all" : option.filter.value}`}
                      href={productListFilterHref(option.filter, preservedFilterParams)}
                      className={
                        isActive
                          ? "inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground shadow-sm"
                          : count === 0
                            ? "inline-flex items-center gap-1.5 rounded-full border bg-muted/40 px-3 py-1 text-xs text-muted-foreground hover:bg-muted"
                            : "inline-flex items-center gap-1.5 rounded-full border bg-background px-3 py-1 text-xs text-foreground hover:bg-muted"
                      }
                    >
                      <span>{option.label}</span>
                      <span className={isActive ? "text-primary-foreground/80" : "text-muted-foreground"}>{count}</span>
                    </Link>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        {products.length === 0 ? (
          <p className="rounded-md border p-5 text-sm text-muted-foreground">暫無記錄</p>
        ) : displayedProducts.length === 0 ? (
          <div className="rounded-md border p-5 text-sm text-muted-foreground">
            <p>当前筛选下暂无产品。</p>
            <Link href="/admin/products" className="mt-2 inline-flex text-primary hover:underline">
              查看全部产品
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-md border">
            <table className="min-w-[1320px] w-full text-left text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-3 py-2 font-medium">產品標題</th>
                  <th className="px-3 py-2 font-medium">slug</th>
                  <th className="px-3 py-2 font-medium">產品形態</th>
                  <th className="px-3 py-2 font-medium">分類</th>
                  <th className="px-3 py-2 font-medium">價格</th>
                  <th className="px-3 py-2 font-medium">庫存</th>
                  <th className="min-w-[220px] px-3 py-2 font-medium">發布檢查</th>
                  <th className="px-3 py-2 font-medium">狀態</th>
                  <th className="px-3 py-2 font-medium">置頂</th>
                  <th className="px-3 py-2 font-medium">建立時間</th>
                  <th className="min-w-[360px] px-3 py-2 font-medium">操作</th>
                </tr>
              </thead>
              <tbody>
                {displayedProducts.map(({ product, readiness }) => {
                  const translation = readTranslation(product.translations);
                  const categoryTranslation = product.category
                    ? readTranslation(product.category.translations)
                    : null;
                  const pinnedIndex = pinnedOrder.indexOf(product.id);
                  const checklistHref = `/admin/products/${product.id}/publish-check`;

                  return (
                    <tr key={product.id} className="border-t align-top">
                      <td className="px-3 py-3">{translation?.name ?? product.slug}</td>
                      <td className="px-3 py-3">{product.slug}</td>
                      <td className="px-3 py-3">{productTypeLabel(product.type)}</td>
                      <td className="px-3 py-3">
                        {product.category ? (
                          <div className="space-y-1">
                            <p className="font-medium">{categoryTranslation?.name ?? product.category.slug}</p>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <code className="rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">{product.category.slug}</code>
                              {!product.category.isActive ? (
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">已停用</span>
                              ) : null}
                            </div>
                          </div>
                        ) : (
                          <span className="rounded-full bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">未分类</span>
                        )}
                      </td>
                      <td className="px-3 py-3">{formatPrice(product.basePriceCents, product.currency)}</td>
                      <td className="px-3 py-3">
                        <div className="space-y-1">
                          <span className={`inline-flex rounded-full px-2 py-1 text-xs ${inventoryStatus(product).className}`}>
                            {inventoryStatus(product).label}
                          </span>
                          <p className="text-xs text-muted-foreground">
                            {product.trackInventory ? `庫存 ${product.stockQuantity}` : "未追蹤"}
                          </p>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="max-w-[260px] space-y-1.5">
                          <Link href={checklistHref} className={`inline-flex rounded-full border px-2 py-1 text-xs font-medium hover:underline ${readinessClassName(readiness.overallStatus)}`}>
                            {readiness.label}
                          </Link>
                          <Link href={checklistHref} className="block text-xs text-muted-foreground hover:text-foreground hover:underline">
                            {readiness.blockers} 阻塞 / {readiness.warnings} 提醒
                          </Link>
                          {readiness.summaryIssues.length ? (
                            <div className="flex flex-wrap gap-1">
                              {readiness.summaryIssues.map((issue) => (
                                <Link
                                  key={issue.id}
                                  href={issue.targetId && issue.targetId !== "publish-checklist"
                                    ? `/admin/products/${product.id}/edit#${issue.targetId}`
                                    : checklistHref}
                                  className={issue.severity === "blocker"
                                    ? "rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-xs text-red-700 hover:bg-red-100"
                                    : "rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs text-amber-700 hover:bg-amber-100"}
                                >
                                  {issue.label}
                                </Link>
                              ))}
                              {readiness.extraIssueCount > 0 ? (
                                <Link href={checklistHref} className="rounded-full border bg-muted px-2 py-0.5 text-xs text-muted-foreground hover:bg-muted/80">
                                  另有 {readiness.extraIssueCount} 项
                                </Link>
                              ) : null}
                            </div>
                          ) : (
                            <p className="text-xs text-emerald-700">关键发布项已就绪</p>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3">{statusLabel(product.status)}</td>
                      <td className="px-3 py-3">
                        {product.isPinned ? (
                          <span className="rounded-full bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700">
                            已置頂 #{product.pinnedSort ?? "-"}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">未置頂</span>
                        )}
                      </td>
                      <td className="px-3 py-3">{product.createdAt.toLocaleString("zh-TW")}</td>
                      <td className="px-3 py-3">
                        <div className="flex flex-nowrap items-center gap-2 whitespace-nowrap">
                          <Button asChild variant="outline" size="sm">
                            <Link href={`/admin/products/${product.id}/edit`}>編輯</Link>
                          </Button>
                          <form action={toggleProductStatus}>
                            <input type="hidden" name="id" value={product.id} />
                            <input type="hidden" name="status" value={product.status === "ACTIVE" ? "DRAFT" : "ACTIVE"} />
                            <Button type="submit" variant="outline" size="sm">
                              {product.status === "ACTIVE" ? "下架" : "上架"}
                            </Button>
                          </form>
                          {product.isPinned ? (
                            <>
                              <form action={movePinnedProduct}>
                                <input type="hidden" name="id" value={product.id} />
                                <input type="hidden" name="direction" value="up" />
                                <Button type="submit" variant="outline" size="sm" disabled={pinnedIndex <= 0}>
                                  上移
                                </Button>
                              </form>
                              <form action={movePinnedProduct}>
                                <input type="hidden" name="id" value={product.id} />
                                <input type="hidden" name="direction" value="down" />
                                <Button type="submit" variant="outline" size="sm" disabled={pinnedIndex < 0 || pinnedIndex >= pinnedOrder.length - 1}>
                                  下移
                                </Button>
                              </form>
                            </>
                          ) : null}
                          <form action={toggleProductPinned}>
                            <input type="hidden" name="id" value={product.id} />
                            <input type="hidden" name="isPinned" value={String(!product.isPinned)} />
                            <Button type="submit" variant="outline" size="sm">
                              {product.isPinned ? "取消" : "置頂"}
                            </Button>
                          </form>
                          <form action={deleteProduct}>
                            <input type="hidden" name="id" value={product.id} />
                            <ConfirmSubmitButton
                              message="該產品將移入已刪除產品列表，前台將不再顯示。你可以稍後恢復。"
                              variant="destructive"
                            >
                              刪除
                            </ConfirmSubmitButton>
                          </form>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
