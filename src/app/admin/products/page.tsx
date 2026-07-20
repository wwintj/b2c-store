import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { AdminProductList } from "@/components/admin/admin-product-list";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import {
  adminProductsHref,
  buildAdminProductInventorySummary,
  buildAdminProductLanguageSummary,
  groupAdminProductList,
  normalizeAdminProductListSort,
  resolveAdminLocalizedSlug,
  resolveAdminLocalizedTitle,
  sortAdminProductList,
  type AdminProductListItem
} from "@/lib/admin/admin-product-list";
import { getLibraryMediaAssets } from "@/lib/admin/media-assets";
import { buildProductContactReadiness } from "@/lib/admin/product-edit-data";
import {
  buildProductListFilterCounts,
  isProductListFilterActive,
  normalizeProductListFilter,
  productListFilterCount,
  productListFilterHref,
  productListFilterSections,
  productMatchesListFilter
} from "@/lib/admin/product-list-filters";
import { buildProductReadiness } from "@/lib/admin/product-readiness";
import { buildProductSeoAudit } from "@/lib/admin/product-seo-audit";
import { formatPrice } from "@/lib/catalog";
import { getOptimizedImageUrl, readImageOptimization } from "@/lib/media-image-variants";
import { readMediaLocalizedSeo, resolveMediaSeoForLocale } from "@/lib/media-localized-seo";
import { normalizeProductDetailSections } from "@/lib/product-detail-sections";
import { productLocalizedPath, productSeoTagsText, readLegacyProductSeo } from "@/lib/product-localized-seo";
import type { ProductPublishChecklistInput } from "@/lib/product-publish-checklist";
import { prisma } from "@/lib/prisma";
import { buildLocalizedPath } from "@/lib/seo/alternate-languages";
import { getCartSettings } from "@/lib/settings/cart-settings";
import { getContactSettings } from "@/lib/settings/contact-settings";
import { getCurrencySettings } from "@/lib/settings/currency-settings";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";

const errorMessages: Record<string, string> = {
  missing_required_fields: "请填写必填字段。",
  slug_exists: "Slug 已存在，请更换一个。",
  unsupported_file_type: "上传文件类型不支持。",
  file_too_large: "上传文件超过大小限制。",
  pinned_sort_unavailable: "置顶排序目前不可调整。"
};

const savedMessages: Record<string, string> = {
  product_deleted: "产品已移入已删除产品。",
  product_published: "产品已上架。",
  product_unpublished: "产品已下架。",
  product_pinned: "产品已置顶。",
  product_unpinned: "已取消产品置顶。",
  product_pinned_sorted: "置顶排序已更新。"
};

const uncategorizedCategoryValue = "__none";
const productTypeOptions = [
  { value: "PHYSICAL", label: "实体商品" },
  { value: "DIGITAL", label: "数字商品" },
  { value: "SERVICE", label: "服务商品" }
] as const;
const stockFilterOptions = [
  { value: "tracked", label: "追踪库存" },
  { value: "untracked", label: "不追踪库存" },
  { value: "in_stock", label: "有库存" },
  { value: "low_stock", label: "低库存" },
  { value: "out_of_stock", label: "缺货" },
  { value: "backorder", label: "可缺货下单" }
] as const;
const statusOptions = [
  { value: "ACTIVE", label: "已上架" },
  { value: "DRAFT", label: "草稿" },
  { value: "ARCHIVED", label: "已封存" }
] as const;
const sortOptions = [
  { value: "featured", label: "置顶优先" },
  { value: "updated_desc", label: "最近更新" },
  { value: "created_desc", label: "最新创建" },
  { value: "created_asc", label: "最早创建" },
  { value: "title_asc", label: "标题 A–Z" },
  { value: "price_asc", label: "价格从低到高" },
  { value: "price_desc", label: "价格从高到低" },
  { value: "stock_asc", label: "库存从低到高" }
] as const;

type ProductListSearchParams = {
  error?: string;
  saved?: string;
  readiness?: string;
  issue?: string;
  status?: string;
  q?: string;
  category?: string;
  type?: string;
  stock?: string;
  sort?: string;
};

type JsonRecord = Record<string, unknown>;

function record(value: unknown): JsonRecord {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonRecord : {};
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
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

function normalizedStatus(value?: string) {
  return statusOptions.some((option) => option.value === value) ? value : undefined;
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

function centsToAmount(cents: bigint) {
  const zero = BigInt(0);
  const hundred = BigInt(100);
  const negative = cents < zero;
  const absolute = negative ? -cents : cents;
  const value = `${absolute / hundred}.${(absolute % hundred).toString().padStart(2, "0")}`;
  return negative ? `-${value}` : value;
}

function productTypeLabel(value: string) {
  return productTypeOptions.find((option) => option.value === value)?.label ?? value;
}

function readinessSummaryLabel(status: "ready" | "needs_attention" | "not_ready") {
  if (status === "ready") return "发布就绪";
  if (status === "needs_attention") return "需要处理";
  return "发布阻塞";
}

function readProductMedia(metadata: unknown) {
  const media = record(metadata).media;
  if (!Array.isArray(media)) return [];
  return media.flatMap((value) => {
    const item = record(value);
    const kind = item.kind;
    if (kind !== "video" && kind !== "attachment") return [];
    return [{
      id: text(item.id) || undefined,
      kind: kind as "video" | "attachment",
      fileName: text(item.fileName) || undefined,
      url: text(item.url) || undefined
    }];
  });
}

export default async function AdminProductsPage({
  searchParams
}: {
  searchParams: Promise<ProductListSearchParams>;
}) {
  noStore();

  const params = await searchParams;
  const activeFilter = normalizeProductListFilter({ readiness: params.readiness, issue: params.issue });
  const searchQuery = normalizedSearch(params.q);
  const selectedCategorySlug = params.category?.trim() || undefined;
  const selectedProductType = normalizedProductType(params.type);
  const selectedStockFilter = normalizedStockFilter(params.stock);
  const selectedStatus = normalizedStatus(params.status);
  const selectedSort = normalizeAdminProductListSort(params.sort);

  const [products, categories, cartSettings, contactSettings, currencySettings, siteLanguageSettings, libraryAssets] = await Promise.all([
    prisma.product.findMany({
      where: { deletedAt: null },
      include: {
        translations: true,
        images: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
        category: { include: { translations: true } }
      }
    }),
    prisma.category.findMany({
      include: { translations: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }]
    }),
    getCartSettings(),
    getContactSettings(),
    getCurrencySettings(),
    getSiteLanguageSettings(),
    getLibraryMediaAssets()
  ]);

  const enabledLocales = siteLanguageSettings.enabledLocales.length
    ? siteLanguageSettings.enabledLocales
    : [siteLanguageSettings.defaultLocale];
  const defaultLocale = siteLanguageSettings.defaultLocale;
  const libraryById = new Map(libraryAssets.map((asset) => [asset.id, asset]));
  const contactReadiness = buildProductContactReadiness(contactSettings);
  const categoryOptions = categories.map((item) => ({
    id: item.id,
    slug: item.slug,
    label: resolveAdminLocalizedTitle(item.translations, defaultLocale, item.slug),
    isActive: item.isActive
  }));
  const selectedCategory = selectedCategorySlug && selectedCategorySlug !== uncategorizedCategoryValue
    ? categoryOptions.find((item) => item.slug === selectedCategorySlug)
    : null;
  const hasInvalidCategory = Boolean(
    selectedCategorySlug && selectedCategorySlug !== uncategorizedCategoryValue && !selectedCategory
  );

  const enrichedProducts = products.map((product) => ({
    product,
    readiness: buildProductReadiness(product, { cartSettings, contactSettings, siteLanguageSettings })
  }));
  const baseFilteredProducts = enrichedProducts.filter(({ product }) => {
    if (hasInvalidCategory) return false;
    if (selectedStatus && product.status !== selectedStatus) return false;
    if (selectedCategorySlug === uncategorizedCategoryValue && product.categoryId !== null) return false;
    if (selectedCategory && product.categoryId !== selectedCategory.id) return false;
    if (selectedProductType && product.type !== selectedProductType) return false;
    if (!matchesStockFilter(product, selectedStockFilter)) return false;

    if (searchQuery) {
      const keyword = searchQuery.toLocaleLowerCase();
      const searchableText = [
        product.slug,
        product.type,
        product.category?.slug,
        ...(product.category?.translations.map((translation) => translation.name) ?? []),
        ...product.translations.flatMap((translation) => [
          translation.name,
          translation.slug,
          translation.shortDescription ?? "",
          translation.description ?? ""
        ])
      ].join(" ").toLocaleLowerCase();
      return searchableText.includes(keyword);
    }

    return true;
  });
  const filterCounts = buildProductListFilterCounts(baseFilteredProducts);
  const displayedProducts = baseFilteredProducts.filter((item) => productMatchesListFilter(item, activeFilter));
  const preservedFilterParams = {
    q: searchQuery,
    status: selectedStatus,
    category: selectedCategorySlug,
    type: selectedProductType,
    stock: selectedStockFilter,
    sort: selectedSort
  };
  const returnTo = adminProductsHref({
    ...preservedFilterParams,
    readiness: activeFilter.type === "readiness" ? activeFilter.value : undefined,
    issue: activeFilter.type === "issue" ? activeFilter.value : undefined
  });

  const preliminaryItems = displayedProducts.map<AdminProductListItem>(({ product, readiness }) => {
    const displayTitle = resolveAdminLocalizedTitle(product.translations, defaultLocale, product.slug);
    const localizedSlug = resolveAdminLocalizedSlug(product.translations, defaultLocale, product.slug);
    const primaryImage = product.images.find((image) => image.isPrimary) ?? product.images[0];
    const imageMetadata = record(primaryImage?.metadata);
    const libraryId = text(imageMetadata.libraryMediaId);
    const libraryAsset = libraryId ? libraryById.get(libraryId) : undefined;
    const imageSeo = primaryImage ? resolveMediaSeoForLocale({
      locale: defaultLocale,
      defaultLocale,
      productLocalizedSeo: readMediaLocalizedSeo(imageMetadata),
      libraryLocalizedSeo: libraryAsset?.localizedSeo,
      legacyProduct: {
        alt: primaryImage.alt || text(imageMetadata.alt),
        title: text(imageMetadata.title),
        caption: text(imageMetadata.caption),
        description: text(imageMetadata.description)
      },
      legacyLibrary: libraryAsset,
      productTitle: displayTitle
    }) : null;
    const metadata = record(product.metadata);
    const legacySeo = readLegacyProductSeo(product.metadata);
    const englishTranslation = product.translations.find((translation) => translation.locale === "en") ?? product.translations[0];
    const checklistImages = product.images.map((image) => {
      const currentMetadata = record(image.metadata);
      const currentLibraryId = text(currentMetadata.libraryMediaId);
      const currentLibrary = currentLibraryId ? libraryById.get(currentLibraryId) : undefined;
      return {
        id: image.id,
        url: image.url,
        alt: image.alt,
        fileName: text(currentMetadata.originalFileName) || text(currentMetadata.displayName),
        title: text(currentMetadata.title),
        caption: text(currentMetadata.caption),
        description: text(currentMetadata.description),
        recommendedFileName: text(currentMetadata.recommendedFileName),
        isPrimary: image.isPrimary,
        imageOptimization: currentMetadata.imageOptimization,
        localizedSeo: readMediaLocalizedSeo(currentMetadata),
        libraryLocalizedSeo: currentLibrary?.localizedSeo,
        libraryMediaId: currentLibraryId || undefined
      };
    });
    const translations = Object.fromEntries(product.translations.map((translation) => [translation.locale, {
      name: translation.name,
      shortDescription: translation.shortDescription ?? "",
      description: translation.description ?? "",
      slug: translation.slug,
      seoTitle: translation.seoTitle ?? "",
      metaDescription: translation.metaDescription ?? "",
      focusKeyword: translation.focusKeyword ?? "",
      seoTags: productSeoTagsText(translation.seoTags)
    }])) as ProductPublishChecklistInput["translations"];
    const auditInput: ProductPublishChecklistInput = {
      productId: product.id,
      isDeleted: false,
      status: product.status,
      productType: product.type,
      title: englishTranslation?.name ?? displayTitle,
      slug: englishTranslation?.slug || product.slug,
      categoryId: product.categoryId ?? "",
      shortDescription: englishTranslation?.shortDescription ?? "",
      description: englishTranslation?.description ?? "",
      seoTitle: englishTranslation?.seoTitle || legacySeo.seoTitle || "",
      seoDescription: englishTranslation?.metaDescription || legacySeo.metaDescription || "",
      seoFocusKeyword: englishTranslation?.focusKeyword || legacySeo.focusKeyword || "",
      seoTags: productSeoTagsText(englishTranslation?.seoTags ?? legacySeo.seoTags),
      basePrice: centsToAmount(product.basePriceCents),
      currency: product.currency,
      enabledCurrencies: currencySettings.enabledCurrencies,
      trackInventory: product.trackInventory,
      stockQuantity: product.stockQuantity,
      allowBackorder: product.allowBackorder,
      imageUrl: primaryImage?.url ?? "",
      images: checklistImages,
      media: readProductMedia(product.metadata),
      translations,
      detailSections: normalizeProductDetailSections(metadata.detailSections),
      enabledLocales,
      defaultLocale,
      cartEnabled: cartSettings.enabled,
      contactReadiness
    };
    const seoAudit = buildProductSeoAudit(auditInput);
    const categoryLabel = product.category
      ? resolveAdminLocalizedTitle(product.category.translations, defaultLocale, product.category.slug)
      : "未分类";
    const imageOptimization = readImageOptimization(primaryImage?.metadata) ?? libraryAsset?.imageOptimization;

    return {
      id: product.id,
      displayTitle,
      localizedSlug,
      editHref: `/admin/products/${product.id}/edit`,
      checklistHref: `/admin/products/${product.id}/publish-check`,
      viewHref: product.status === "ACTIVE"
        ? buildLocalizedPath(productLocalizedPath(localizedSlug), defaultLocale)
        : undefined,
      imageUrl: primaryImage
        ? getOptimizedImageUrl(primaryImage.url, imageOptimization, "thumbnail")
        : undefined,
      imageAlt: imageSeo?.alt || displayTitle,
      productTypeLabel: productTypeLabel(product.type),
      categoryLabel,
      categoryInactive: Boolean(product.category && !product.category.isActive),
      priceLabel: formatPrice(product.basePriceCents, product.currency, "zh"),
      inventory: buildAdminProductInventorySummary(product),
      status: product.status,
      readiness: {
        label: readinessSummaryLabel(readiness.overallStatus),
        overallStatus: readiness.overallStatus,
        blockers: readiness.blockers,
        warnings: readiness.warnings
      },
      language: buildAdminProductLanguageSummary(product.translations, enabledLocales),
      seoScore: seoAudit.score,
      isPinned: product.isPinned,
      pinnedSort: product.pinnedSort,
      pinnedAt: product.pinnedAt,
      basePriceCents: product.basePriceCents,
      stockQuantity: product.stockQuantity,
      trackInventory: product.trackInventory,
      updatedAt: product.updatedAt,
      createdAt: product.createdAt,
      pinnedIndex: -1,
      pinnedCount: 0
    };
  });
  const pinnedOrder = sortAdminProductList(products.filter((product) => product.isPinned).map((product) => ({
    id: product.id,
    displayTitle: resolveAdminLocalizedTitle(product.translations, defaultLocale, product.slug),
    basePriceCents: product.basePriceCents,
    stockQuantity: product.stockQuantity,
    trackInventory: product.trackInventory,
    isPinned: product.isPinned,
    pinnedSort: product.pinnedSort,
    pinnedAt: product.pinnedAt,
    updatedAt: product.updatedAt,
    createdAt: product.createdAt
  })), "featured");
  const listItems = preliminaryItems.map((item) => ({
    ...item,
    pinnedIndex: item.isPinned ? pinnedOrder.findIndex((pinned) => pinned.id === item.id) : -1,
    pinnedCount: pinnedOrder.length
  }));
  const groups = groupAdminProductList(listItems, selectedSort);
  const hasFilters = Boolean(
    activeFilter.type !== "all" || searchQuery || selectedStatus || selectedCategorySlug ||
    selectedProductType || selectedStockFilter || selectedSort !== "featured"
  );
  const moreFiltersOpen = Boolean(
    activeFilter.type !== "all" || selectedProductType || selectedStockFilter
  );
  const filterSections = productListFilterSections.filter((section) => section.label !== "产品状态");

  return (
    <AdminShell title="全部产品" description="管理产品内容、价格、库存、发布状态和 SEO 完整度。">
      <div className="space-y-5">
        <div className="flex flex-wrap justify-end gap-2">
          <Button asChild variant="outline"><Link href="/admin/products/deleted">已删除产品</Link></Button>
          <Button asChild><Link href="/admin/products/new">新增产品</Link></Button>
        </div>
        <AdminToast
          type={params.error ? "error" : "success"}
          message={params.error ? errorMessages[params.error] ?? "操作失败，请稍后再试。" : params.saved ? savedMessages[params.saved] : undefined}
        />
        {params.error ? (
          <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {errorMessages[params.error] ?? "操作失败，请稍后再试。"}
          </div>
        ) : null}

        <section className="rounded-lg border bg-card p-4" aria-labelledby="product-list-filters-title">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="product-list-filters-title" className="text-sm font-semibold">产品筛选</h2>
              <p className="mt-1 text-xs text-muted-foreground">先使用常用条件定位产品，需要时再展开类型、库存和发布检查。</p>
            </div>
            {hasFilters ? <Button asChild variant="outline" size="sm"><Link href="/admin/products">重置全部筛选</Link></Button> : null}
          </div>
          <form action="/admin/products" className="grid gap-3 lg:grid-cols-[minmax(220px,1.5fr)_minmax(120px,.7fr)_minmax(160px,1fr)_minmax(150px,.8fr)_auto_auto]">
            {activeFilter.type === "readiness" ? <input type="hidden" name="readiness" value={activeFilter.value} /> : null}
            {activeFilter.type === "issue" ? <input type="hidden" name="issue" value={activeFilter.value} /> : null}
            <label className="space-y-1 text-xs font-medium text-muted-foreground">
              <span>搜索</span>
              <input name="q" defaultValue={searchQuery ?? ""} placeholder="产品名称、Slug、描述、分类……" className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground" />
            </label>
            <label className="space-y-1 text-xs font-medium text-muted-foreground">
              <span>状态</span>
              <select name="status" defaultValue={selectedStatus ?? ""} className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground">
                <option value="">全部状态</option>
                {statusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>
            <label className="space-y-1 text-xs font-medium text-muted-foreground">
              <span>分类</span>
              <select name="category" defaultValue={selectedCategorySlug ?? ""} className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground">
                <option value="">全部分类</option>
                <option value={uncategorizedCategoryValue}>未分类产品</option>
                {hasInvalidCategory ? <option value={selectedCategorySlug}>无效分类：{selectedCategorySlug}</option> : null}
                {categoryOptions.map((item) => <option key={item.id} value={item.slug}>{item.label}{item.isActive ? "" : "（已停用）"}</option>)}
              </select>
            </label>
            <label className="space-y-1 text-xs font-medium text-muted-foreground">
              <span>排序</span>
              <select name="sort" defaultValue={selectedSort} className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground">
                {sortOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>
            <div className="flex items-end"><Button type="submit" className="h-10 w-full lg:w-auto">筛选</Button></div>
            <details className="group contents" open={moreFiltersOpen}>
              <summary className="flex h-10 cursor-pointer list-none items-center justify-center self-end rounded-md border bg-background px-4 text-sm font-medium hover:bg-muted lg:w-auto">
                更多筛选 <span className="ml-1 text-muted-foreground group-open:rotate-180" aria-hidden="true">⌄</span>
              </summary>
              <div className="col-span-full mt-1 space-y-4 rounded-md border bg-muted/20 p-4">
                <div className="grid gap-3 sm:grid-cols-2 lg:max-w-2xl">
                  <label className="space-y-1 text-xs font-medium text-muted-foreground">
                    <span>产品类型</span>
                    <select name="type" defaultValue={selectedProductType ?? ""} className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground">
                      <option value="">全部类型</option>
                      {productTypeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                  </label>
                  <label className="space-y-1 text-xs font-medium text-muted-foreground">
                    <span>库存状态</span>
                    <select name="stock" defaultValue={selectedStockFilter ?? ""} className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground">
                      <option value="">全部库存</option>
                      {stockFilterOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                  </label>
                </div>
                {filterSections.map((section) => (
                  <div key={section.label} className="flex flex-wrap items-center gap-2">
                    <span className="min-w-20 text-xs font-medium text-muted-foreground">{section.label}</span>
                    {section.options.map((option) => {
                      const isActive = isProductListFilterActive(activeFilter, option.filter);
                      const count = productListFilterCount(filterCounts, option.filter);
                      return (
                        <Link
                          key={`${option.filter.type}-${option.filter.type === "all" ? "all" : option.filter.value}`}
                          href={productListFilterHref(option.filter, preservedFilterParams)}
                          className={isActive
                            ? "inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground shadow-sm"
                            : "inline-flex items-center gap-1.5 rounded-full border bg-background px-3 py-1 text-xs text-foreground hover:bg-muted"}
                        >
                          <span>{option.label}</span><span className={isActive ? "text-primary-foreground/80" : "text-muted-foreground"}>{count}</span>
                        </Link>
                      );
                    })}
                  </div>
                ))}
              </div>
            </details>
          </form>

          {hasInvalidCategory ? (
            <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              分类不存在或已被删除：{selectedCategorySlug}
            </div>
          ) : hasFilters ? (
            <div className="mt-4 flex flex-wrap gap-2 text-xs text-muted-foreground">
              {searchQuery ? <span className="rounded-full bg-muted px-2.5 py-1">搜索：{searchQuery}</span> : null}
              {selectedStatus ? <span className="rounded-full bg-muted px-2.5 py-1">状态：{statusOptions.find((option) => option.value === selectedStatus)?.label}</span> : null}
              {selectedCategory ? <span className="rounded-full bg-muted px-2.5 py-1">分类：{selectedCategory.label}</span> : null}
              {selectedCategorySlug === uncategorizedCategoryValue ? <span className="rounded-full bg-muted px-2.5 py-1">分类：未分类</span> : null}
              {selectedProductType ? <span className="rounded-full bg-muted px-2.5 py-1">类型：{productTypeLabel(selectedProductType)}</span> : null}
              {selectedStockFilter ? <span className="rounded-full bg-muted px-2.5 py-1">库存：{stockFilterOptions.find((option) => option.value === selectedStockFilter)?.label}</span> : null}
              {activeFilter.type === "readiness" ? (
                <span className="rounded-full bg-muted px-2.5 py-1">发布状态：{readinessSummaryLabel(activeFilter.value)}</span>
              ) : null}
              {activeFilter.type === "issue" ? (
                <span className="rounded-full bg-muted px-2.5 py-1">
                  发布问题：{filterSections.flatMap((section) => section.options).find((option) => option.filter.type === "issue" && option.filter.value === activeFilter.value)?.label ?? activeFilter.value}
                </span>
              ) : null}
              {selectedSort !== "featured" ? <span className="rounded-full bg-muted px-2.5 py-1">排序：{sortOptions.find((option) => option.value === selectedSort)?.label}</span> : null}
            </div>
          ) : null}
        </section>

        {products.length === 0 ? (
          <div className="rounded-lg border border-dashed p-8 text-center">
            <h2 className="font-semibold">暂无产品</h2>
            <p className="mt-2 text-sm text-muted-foreground">创建第一个产品后，可以在这里管理内容、价格、库存和发布状态。</p>
            <Button asChild className="mt-4"><Link href="/admin/products/new">新增产品</Link></Button>
          </div>
        ) : listItems.length === 0 ? (
          <div className="rounded-lg border border-dashed p-8 text-center">
            <h2 className="font-semibold">当前筛选下没有匹配的产品</h2>
            <Button asChild variant="outline" className="mt-4"><Link href="/admin/products">重置筛选</Link></Button>
          </div>
        ) : (
          <AdminProductList groups={groups} returnTo={returnTo} />
        )}
      </div>
    </AdminShell>
  );
}
