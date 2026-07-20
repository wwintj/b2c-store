"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  adminProductAdvancedFilterCount,
  clearAdminProductAdvancedFiltersHref,
  shouldOpenAdminProductAdvancedFilters
} from "@/lib/admin/admin-product-list";
import {
  isProductListFilterActive,
  productListFilterCount,
  productListFilterHref,
  productListFilterSections,
  type ProductListFilter,
  type ProductListFilterCounts
} from "@/lib/admin/product-list-filters";

type FilterOption = {
  value: string;
  label: string;
};

type CategoryOption = {
  id: string;
  slug: string;
  label: string;
  isActive: boolean;
};

type AdminProductFiltersProps = {
  searchQuery?: string;
  selectedStatus?: string;
  selectedCategorySlug?: string;
  selectedCategoryLabel?: string;
  selectedProductType?: string;
  selectedStockFilter?: string;
  selectedSort: string;
  uncategorizedCategoryValue: string;
  categoryOptions: CategoryOption[];
  productTypeOptions: readonly FilterOption[];
  stockFilterOptions: readonly FilterOption[];
  statusOptions: readonly FilterOption[];
  sortOptions: readonly FilterOption[];
  activeFilter: ProductListFilter;
  filterCounts: ProductListFilterCounts;
  preservedFilterParams: Record<string, string | undefined>;
  hasFilters: boolean;
  hasInvalidCategory: boolean;
};

function readinessSummaryLabel(value: string) {
  if (value === "ready") return "发布就绪";
  if (value === "needs_attention") return "需要处理";
  return "发布阻塞";
}

export function AdminProductFilters({
  searchQuery,
  selectedStatus,
  selectedCategorySlug,
  selectedCategoryLabel,
  selectedProductType,
  selectedStockFilter,
  selectedSort,
  uncategorizedCategoryValue,
  categoryOptions,
  productTypeOptions,
  stockFilterOptions,
  statusOptions,
  sortOptions,
  activeFilter,
  filterCounts,
  preservedFilterParams,
  hasFilters,
  hasInvalidCategory
}: AdminProductFiltersProps) {
  const advancedValues = {
    type: selectedProductType,
    stock: selectedStockFilter,
    readiness: activeFilter.type === "readiness" ? activeFilter.value : undefined,
    issue: activeFilter.type === "issue" ? activeFilter.value : undefined
  };
  const [open, setOpen] = useState(() => shouldOpenAdminProductAdvancedFilters(advancedValues));
  const advancedCount = adminProductAdvancedFilterCount(advancedValues);
  const filterSections = productListFilterSections.filter((section) => section.label !== "产品状态");
  const issueLabel = activeFilter.type === "issue"
    ? filterSections
      .flatMap((section) => section.options)
      .find((option) => option.filter.type === "issue" && option.filter.value === activeFilter.value)?.label
    : undefined;
  const clearAdvancedHref = clearAdminProductAdvancedFiltersHref({
    ...preservedFilterParams,
    readiness: advancedValues.readiness,
    issue: advancedValues.issue
  });

  return (
    <section className="rounded-lg border bg-card p-4" aria-labelledby="product-list-filters-title">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="product-list-filters-title" className="text-sm font-semibold">产品筛选</h2>
          <p className="mt-1 text-xs text-muted-foreground">先使用常用条件定位产品，需要时再展开类型、库存和发布检查。</p>
        </div>
        {hasFilters ? (
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/products">重置全部筛选</Link>
          </Button>
        ) : null}
      </div>

      <form action="/admin/products">
        {activeFilter.type === "readiness" ? <input type="hidden" name="readiness" value={activeFilter.value} /> : null}
        {activeFilter.type === "issue" ? <input type="hidden" name="issue" value={activeFilter.value} /> : null}
        {!open && selectedProductType ? <input type="hidden" name="type" value={selectedProductType} /> : null}
        {!open && selectedStockFilter ? <input type="hidden" name="stock" value={selectedStockFilter} /> : null}

        <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-2 xl:grid-cols-[minmax(240px,1.5fr)_140px_minmax(160px,1fr)_170px_auto_auto]">
          <label className="space-y-1 text-xs font-medium text-muted-foreground">
            <span>搜索</span>
            <input
              name="q"
              defaultValue={searchQuery ?? ""}
              placeholder="产品名称、Slug、描述、分类……"
              className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground"
            />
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
              {categoryOptions.map((item) => (
                <option key={item.id} value={item.slug}>{item.label}{item.isActive ? "" : "（已停用）"}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs font-medium text-muted-foreground">
            <span>排序</span>
            <select name="sort" defaultValue={selectedSort} className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground">
              {sortOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
          <Button type="submit" className="h-10 w-full xl:w-auto">筛选</Button>
          <Button
            type="button"
            variant="outline"
            aria-expanded={open}
            aria-controls="admin-product-advanced-filters"
            onClick={() => setOpen((current) => !current)}
            className="h-10 w-full gap-2 xl:w-auto"
          >
            <span>更多筛选</span>
            {advancedCount > 0 ? (
              <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] leading-none text-primary-foreground">{advancedCount}</span>
            ) : null}
            <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
          </Button>
        </div>

        {open ? (
          <div id="admin-product-advanced-filters" className="mt-4 space-y-5 rounded-lg border bg-muted/20 p-4 sm:p-5">
            <div>
              <h3 className="text-sm font-semibold">商品条件</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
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
            </div>

            {filterSections.map((section) => (
              <div key={section.label}>
                <h3 className="text-sm font-semibold">{section.label === "发布状态" ? "发布就绪状态" : "具体问题"}</h3>
                {section.label === "发布状态" ? (
                  <p className="mt-1 text-xs text-muted-foreground">按当前产品资料的发布完整度快速定位。</p>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  {section.options.map((option) => {
                    const isActive = isProductListFilterActive(activeFilter, option.filter);
                    const count = productListFilterCount(filterCounts, option.filter);
                    return (
                      <Link
                        key={`${option.filter.type}-${option.filter.type === "all" ? "all" : option.filter.value}`}
                        href={productListFilterHref(option.filter, preservedFilterParams)}
                        className={isActive
                          ? "inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground shadow-sm"
                          : `inline-flex items-center gap-1.5 rounded-full border bg-background px-3 py-1.5 text-xs text-foreground hover:bg-muted ${count === 0 ? "opacity-60" : ""}`}
                      >
                        <span>{option.label}</span>
                        <span className={isActive ? "text-primary-foreground/80" : "text-muted-foreground"}>{count}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}

            <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
              <Button asChild type="button" variant="outline">
                <Link href={clearAdvancedHref}>清除高级筛选</Link>
              </Button>
              <Button type="submit">应用筛选</Button>
            </div>
          </div>
        ) : null}
      </form>

      {hasInvalidCategory ? (
        <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          分类不存在或已被删除：{selectedCategorySlug}
        </div>
      ) : hasFilters ? (
        <div className="mt-4 flex flex-wrap gap-2 text-xs text-muted-foreground">
          {searchQuery ? <span className="rounded-full bg-muted px-2.5 py-1">搜索：{searchQuery}</span> : null}
          {selectedStatus ? <span className="rounded-full bg-muted px-2.5 py-1">状态：{statusOptions.find((option) => option.value === selectedStatus)?.label}</span> : null}
          {selectedCategoryLabel ? <span className="rounded-full bg-muted px-2.5 py-1">分类：{selectedCategoryLabel}</span> : null}
          {selectedCategorySlug === uncategorizedCategoryValue ? <span className="rounded-full bg-muted px-2.5 py-1">分类：未分类</span> : null}
          {selectedProductType ? <span className="rounded-full bg-muted px-2.5 py-1">类型：{productTypeOptions.find((option) => option.value === selectedProductType)?.label}</span> : null}
          {selectedStockFilter ? <span className="rounded-full bg-muted px-2.5 py-1">库存：{stockFilterOptions.find((option) => option.value === selectedStockFilter)?.label}</span> : null}
          {activeFilter.type === "readiness" ? <span className="rounded-full bg-muted px-2.5 py-1">发布状态：{readinessSummaryLabel(activeFilter.value)}</span> : null}
          {activeFilter.type === "issue" ? <span className="rounded-full bg-muted px-2.5 py-1">发布问题：{issueLabel ?? activeFilter.value}</span> : null}
          {selectedSort !== "featured" ? <span className="rounded-full bg-muted px-2.5 py-1">排序：{sortOptions.find((option) => option.value === selectedSort)?.label}</span> : null}
        </div>
      ) : null}
    </section>
  );
}
