"use client";

import Link from "next/link";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { moveCategory, toggleCategoryStatus } from "@/lib/admin/catalog-actions";
import type {
  AdminCategoryFilters,
  AdminCategoryListItem
} from "@/lib/admin/admin-category-list";

type CategoryOverviewStats = {
  total: number;
  active: number;
  needsContent: number;
  products: number;
};

function PendingButton({
  children,
  pendingLabel,
  disabled,
  variant = "outline",
  size = "sm",
  className,
  title
}: {
  children: React.ReactNode;
  pendingLabel: string;
  disabled?: boolean;
  variant?: "default" | "outline" | "secondary" | "ghost";
  size?: "default" | "sm" | "icon";
  className?: string;
  title?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant={variant} size={size} disabled={disabled || pending} className={className} title={title}>
      {pending ? pendingLabel : children}
    </Button>
  );
}

function CategorySortControls({ item, returnTo, compact = false }: { item: AdminCategoryListItem; returnTo: string; compact?: boolean }) {
  return (
    <div className="flex items-center gap-1.5">
      <form action={moveCategory}>
        <input type="hidden" name="id" value={item.id} />
        <input type="hidden" name="direction" value="up" />
        <input type="hidden" name="returnTo" value={returnTo} />
        <PendingButton
          pendingLabel="…"
          size={compact ? "sm" : "icon"}
          disabled={!item.canMoveUp}
          className={compact ? "gap-1" : undefined}
          title="上移分类"
        >
          <ArrowUp className="h-4 w-4" />
          {compact ? "上移" : <span className="sr-only">上移</span>}
        </PendingButton>
      </form>
      {!compact ? <span className="min-w-8 text-center font-mono text-xs text-muted-foreground">{item.sortOrder}</span> : null}
      <form action={moveCategory}>
        <input type="hidden" name="id" value={item.id} />
        <input type="hidden" name="direction" value="down" />
        <input type="hidden" name="returnTo" value={returnTo} />
        <PendingButton
          pendingLabel="…"
          size={compact ? "sm" : "icon"}
          disabled={!item.canMoveDown}
          className={compact ? "gap-1" : undefined}
          title="下移分类"
        >
          <ArrowDown className="h-4 w-4" />
          {compact ? "下移" : <span className="sr-only">下移</span>}
        </PendingButton>
      </form>
    </div>
  );
}

function CategoryStatusAction({ item, returnTo }: { item: AdminCategoryListItem; returnTo: string }) {
  return (
    <form action={toggleCategoryStatus}>
      <input type="hidden" name="id" value={item.id} />
      <input type="hidden" name="isActive" value={String(!item.isActive)} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <PendingButton pendingLabel="更新中...">
        {item.isActive ? "停用" : "启用"}
      </PendingButton>
    </form>
  );
}

function StatusBadge({ active }: { active: boolean }) {
  return (
    <span className={active
      ? "inline-flex rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
      : "inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200"}
    >
      {active ? "已启用" : "已停用"}
    </span>
  );
}

function ContentStatus({ item }: { item: AdminCategoryListItem }) {
  const seoLabel = item.seoStatus === "complete" ? "SEO 完整" : item.seoStatus === "partial" ? "SEO 待完善" : "SEO 未设置";
  return (
    <div className="space-y-1.5 text-xs">
      <p className={item.languageComplete ? "font-medium text-emerald-700 dark:text-emerald-300" : "font-medium text-amber-700 dark:text-amber-300"}>
        语言 {item.languageCompleted}/{item.languageTotal}
      </p>
      {item.missingLanguageLabels.length ? (
        <p className="leading-5 text-muted-foreground">缺：{item.missingLanguageLabels.join(" / ")}</p>
      ) : null}
      <p className="text-muted-foreground">描述 {item.descriptionCompleted}/{item.languageTotal}</p>
      <p className={item.seoStatus === "complete" ? "font-medium text-emerald-700 dark:text-emerald-300" : item.seoStatus === "partial" ? "font-medium text-amber-700 dark:text-amber-300" : "text-muted-foreground"}>
        {seoLabel}
      </p>
    </div>
  );
}

function CategoryActions({ item, returnTo }: { item: AdminCategoryListItem; returnTo: string }) {
  const editHref = `/admin/categories/${encodeURIComponent(item.id)}/edit?returnTo=${encodeURIComponent(returnTo)}`;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button asChild size="sm">
        <Link href={editHref}>编辑</Link>
      </Button>
      <CategoryStatusAction item={item} returnTo={returnTo} />
    </div>
  );
}

function DesktopTable({ items, returnTo }: { items: AdminCategoryListItem[]; returnTo: string }) {
  return (
    <div className="hidden overflow-x-auto rounded-lg border md:block">
      <table className="w-full min-w-[900px] text-left text-sm">
        <thead className="bg-muted/50">
          <tr>
            <th className="w-28 px-3 py-2.5 font-medium">排序</th>
            <th className="px-3 py-2.5 font-medium">分类信息</th>
            <th className="w-28 px-3 py-2.5 font-medium">产品</th>
            <th className="w-44 px-3 py-2.5 font-medium">内容完整度</th>
            <th className="w-24 px-3 py-2.5 font-medium">状态</th>
            <th className="w-40 px-3 py-2.5 font-medium">操作</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id} className="border-t align-top">
              <td className="px-3 py-3"><CategorySortControls item={item} returnTo={returnTo} /></td>
              <td className="max-w-md px-3 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold">{item.name}</p>
                  {item.parentId ? <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">子分类 · {item.parentLabel}</span> : null}
                </div>
                <code className="mt-1 block break-all text-xs text-muted-foreground">{item.slug}</code>
                <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">{item.description || "暂无描述"}</p>
              </td>
              <td className="px-3 py-3">
                {item.productsCount > 0 ? (
                  <Link href={`/admin/products?category=${encodeURIComponent(item.slug)}`} className="font-medium text-primary hover:underline">
                    {item.productsCount} 个产品
                  </Link>
                ) : <span className="text-muted-foreground">暂无产品</span>}
              </td>
              <td className="px-3 py-3"><ContentStatus item={item} /></td>
              <td className="px-3 py-3"><StatusBadge active={item.isActive} /></td>
              <td className="px-3 py-3"><CategoryActions item={item} returnTo={returnTo} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MobileCards({ items, returnTo }: { items: AdminCategoryListItem[]; returnTo: string }) {
  return (
    <div className="space-y-3 md:hidden">
      {items.map((item) => (
        <article key={item.id} className="rounded-lg border bg-card p-4 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="break-words font-semibold">{item.name}</h3>
              <code className="mt-1 block break-all text-xs text-muted-foreground">{item.slug}</code>
            </div>
            <StatusBadge active={item.isActive} />
          </div>
          {item.parentId ? <p className="mt-2 text-xs text-muted-foreground">子分类 · {item.parentLabel}</p> : null}
          <p className="mt-3 line-clamp-2 text-sm leading-6 text-muted-foreground">{item.description || "暂无描述"}</p>
          <dl className="mt-4 grid grid-cols-2 gap-3 rounded-md bg-muted/30 p-3 text-xs">
            <div><dt className="text-muted-foreground">产品</dt><dd className="mt-1 font-medium">{item.productsCount || "暂无"}</dd></div>
            <div><dt className="text-muted-foreground">排序</dt><dd className="mt-1 font-mono font-medium">{item.sortOrder}</dd></div>
            <div><dt className="text-muted-foreground">语言</dt><dd className="mt-1 font-medium">{item.languageCompleted}/{item.languageTotal}</dd></div>
            <div><dt className="text-muted-foreground">SEO</dt><dd className="mt-1 font-medium">{item.seoStatus === "complete" ? "完整" : item.seoStatus === "partial" ? "待完善" : "未设置"}</dd></div>
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            <CategorySortControls item={item} returnTo={returnTo} compact />
            <CategoryActions item={item} returnTo={returnTo} />
          </div>
        </article>
      ))}
    </div>
  );
}

export function CategoryAdminClient({
  items,
  stats,
  filters,
  returnTo,
  totalCategories
}: {
  items: AdminCategoryListItem[];
  stats: CategoryOverviewStats;
  filters: AdminCategoryFilters;
  returnTo: string;
  totalCategories: number;
}) {
  const hasFilters = Boolean(filters.q || filters.status !== "all" || filters.content !== "all" || filters.sort !== "display");
  const overview = [
    { label: "分类总数", value: stats.total },
    { label: "已启用", value: stats.active },
    { label: "内容待完善", value: stats.needsContent },
    { label: "关联产品", value: stats.products }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">分类概览</h2>
          <p className="mt-1 text-sm text-muted-foreground">快速查看分类内容、启用状态和产品关联情况。</p>
        </div>
        <Button asChild className="gap-2">
          <Link href={`/admin/categories/new?returnTo=${encodeURIComponent(returnTo)}`}><Plus className="h-4 w-4" />新增分类</Link>
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {overview.map((item) => (
          <div key={item.label} className="rounded-lg border bg-card p-4 shadow-sm">
            <p className="text-xs font-medium text-muted-foreground">{item.label}</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight">{item.value}</p>
          </div>
        ))}
      </div>

      <form method="get" action="/admin/categories" className="grid gap-3 rounded-lg border bg-card p-4 md:grid-cols-[minmax(220px,1fr)_150px_180px_150px_auto_auto] md:items-end">
        <label className="space-y-1.5 text-sm">
          <span className="font-medium">搜索</span>
          <input name="q" defaultValue={filters.q} placeholder="搜索分类名称或 Slug" className="h-10 w-full rounded-md border bg-background px-3" />
        </label>
        <label className="space-y-1.5 text-sm">
          <span className="font-medium">状态</span>
          <select name="status" defaultValue={filters.status} className="h-10 w-full rounded-md border bg-background px-3">
            <option value="all">全部状态</option><option value="active">已启用</option><option value="disabled">已停用</option>
          </select>
        </label>
        <label className="space-y-1.5 text-sm">
          <span className="font-medium">内容状态</span>
          <select name="content" defaultValue={filters.content} className="h-10 w-full rounded-md border bg-background px-3">
            <option value="all">全部内容状态</option><option value="complete">内容完整</option><option value="language-incomplete">语言待完善</option><option value="seo-incomplete">SEO 待完善</option>
          </select>
        </label>
        <label className="space-y-1.5 text-sm">
          <span className="font-medium">排序</span>
          <select name="sort" defaultValue={filters.sort} className="h-10 w-full rounded-md border bg-background px-3">
            <option value="display">前台顺序</option><option value="products-desc">产品最多</option><option value="updated-desc">最近更新</option><option value="name-asc">名称 A–Z</option>
          </select>
        </label>
        <Button type="submit">应用筛选</Button>
        <Button asChild variant={hasFilters ? "outline" : "ghost"}><Link href="/admin/categories">重置</Link></Button>
      </form>

      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold">分类列表</h2>
          <p className="mt-1 text-sm text-muted-foreground">管理展示顺序、内容完整度和启用状态；详细内容请进入独立编辑页。</p>
        </div>
        {items.length ? (
          <>
            <DesktopTable items={items} returnTo={returnTo} />
            <MobileCards items={items} returnTo={returnTo} />
          </>
        ) : totalCategories === 0 ? (
          <div className="rounded-lg border border-dashed p-8 text-center">
            <h3 className="font-semibold">暂无产品分类</h3>
            <p className="mt-2 text-sm text-muted-foreground">创建分类后，可用于前台商品筛选和产品归类。</p>
            <Button asChild className="mt-4"><Link href="/admin/categories/new">新增分类</Link></Button>
          </div>
        ) : (
          <div className="rounded-lg border border-dashed p-8 text-center">
            <h3 className="font-semibold">没有符合当前条件的分类</h3>
            <p className="mt-2 text-sm text-muted-foreground">请调整搜索或筛选条件。</p>
            <Button asChild variant="outline" className="mt-4"><Link href="/admin/categories">重置筛选</Link></Button>
          </div>
        )}
      </section>
    </div>
  );
}
