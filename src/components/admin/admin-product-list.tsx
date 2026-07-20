import Image from "next/image";
import Link from "next/link";
import { AdminProductActionsMenu } from "@/components/admin/admin-product-actions-menu";
import { Button } from "@/components/ui/button";
import type { AdminProductListGroup, AdminProductListItem } from "@/lib/admin/admin-product-list";

type AdminProductListProps = {
  groups: AdminProductListGroup<AdminProductListItem>[];
  returnTo: string;
};

function productStatus(status: string) {
  if (status === "ACTIVE") return { label: "已上架", className: "border-emerald-200 bg-emerald-50 text-emerald-800" };
  if (status === "ARCHIVED") return { label: "已封存", className: "border-slate-300 bg-slate-100 text-slate-700" };
  return { label: "草稿", className: "border-amber-200 bg-amber-50 text-amber-800" };
}

function readinessClassName(status: AdminProductListItem["readiness"]["overallStatus"]) {
  if (status === "ready") return "text-emerald-700";
  if (status === "needs_attention") return "text-amber-700";
  return "text-red-700";
}

function inventoryClassName(tone: AdminProductListItem["inventory"]["tone"]) {
  if (tone === "success") return "text-emerald-700";
  if (tone === "warning") return "text-amber-700";
  if (tone === "danger") return "text-red-700";
  return "text-muted-foreground";
}

function languageClassName(item: AdminProductListItem) {
  return item.language.completed === item.language.total ? "text-emerald-700" : "text-amber-700";
}

function seoClassName(score: number) {
  if (score >= 70) return "text-emerald-700";
  if (score >= 50) return "text-amber-700";
  return "text-red-700";
}

function formatDateTime(value: Date) {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(value);
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(value);
}

function ProductThumbnail({ item, mobile = false }: { item: AdminProductListItem; mobile?: boolean }) {
  const size = mobile ? 72 : 64;
  return item.imageUrl ? (
    <div className="shrink-0 overflow-hidden rounded-md border bg-muted/30" style={{ width: size, height: size }}>
      <Image
        src={item.imageUrl}
        alt={item.imageAlt}
        width={size}
        height={size}
        unoptimized
        className="h-full w-full object-contain"
      />
    </div>
  ) : (
    <div
      className="flex shrink-0 items-center justify-center rounded-md border border-dashed bg-muted/40 px-1 text-center text-[10px] text-muted-foreground"
      style={{ width: size, height: size }}
      aria-label={`${item.displayTitle}暂无图片`}
    >
      暂无图片
    </div>
  );
}

function ProductIdentity({ item, mobile = false }: { item: AdminProductListItem; mobile?: boolean }) {
  return (
    <div className="flex min-w-0 gap-3">
      <ProductThumbnail item={item} mobile={mobile} />
      <div className="min-w-0 space-y-1">
        <Link
          href={item.editHref}
          className="line-clamp-2 font-medium leading-5 text-foreground hover:text-primary hover:underline"
          dir="auto"
        >
          {item.displayTitle}
        </Link>
        <p className="truncate text-xs text-muted-foreground" title={item.localizedSlug} dir="ltr">
          {item.localizedSlug}
        </p>
        <p className="truncate text-xs text-muted-foreground" title={`${item.productTypeLabel} · ${item.categoryLabel}`}>
          {item.productTypeLabel} · {item.categoryLabel}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {item.isPinned ? (
            <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
              已置顶{item.pinnedSort === null ? "" : ` #${item.pinnedSort}`}
            </span>
          ) : null}
          {item.categoryInactive ? (
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] text-amber-700">
              已停用分类
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function StatusSummary({ item }: { item: AdminProductListItem }) {
  const status = productStatus(item.status);
  return (
    <div className="space-y-1.5">
      <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${status.className}`}>
        {status.label}
      </span>
      <Link href={item.checklistHref} className={`block text-xs font-medium hover:underline ${readinessClassName(item.readiness.overallStatus)}`}>
        {item.readiness.label}
      </Link>
      <p className="text-[11px] text-muted-foreground">
        {item.readiness.blockers} 阻塞 / {item.readiness.warnings} 提醒
      </p>
    </div>
  );
}

function LanguageSeoSummary({ item }: { item: AdminProductListItem }) {
  return (
    <div className="space-y-1 text-xs font-medium">
      <Link href={`${item.editHref}#content`} className={`block hover:underline ${languageClassName(item)}`}>
        语言 {item.language.completed} / {item.language.total}
      </Link>
      <Link href={`${item.editHref}#seo-audit`} className={`block hover:underline ${seoClassName(item.seoScore)}`}>
        SEO {item.seoScore}
      </Link>
    </div>
  );
}

function RowActions({ item, returnTo, mobile = false }: { item: AdminProductListItem; returnTo: string; mobile?: boolean }) {
  return (
    <div className={`flex items-center gap-2 ${mobile ? "justify-between" : "justify-end"}`}>
      <Button asChild size="sm" variant={mobile ? "default" : "outline"} className={mobile ? "flex-1" : undefined}>
        <Link href={item.editHref}>{mobile ? "编辑产品" : "编辑"}</Link>
      </Button>
      <AdminProductActionsMenu
        id={item.id}
        title={item.displayTitle}
        status={item.status}
        isPinned={item.isPinned}
        pinnedIndex={item.pinnedIndex}
        pinnedCount={item.pinnedCount}
        viewHref={item.viewHref}
        checklistHref={item.checklistHref}
        returnTo={returnTo}
      />
    </div>
  );
}

function DesktopTable({ items, returnTo }: { items: AdminProductListItem[]; returnTo: string }) {
  return (
    <div className="hidden overflow-x-auto rounded-lg border lg:block">
      <table className="w-full min-w-[960px] table-fixed text-left text-sm">
        <thead className="bg-muted/50 text-xs text-muted-foreground">
          <tr>
            <th className="w-[32%] px-3 py-2.5 font-medium">产品</th>
            <th className="w-[15%] px-3 py-2.5 font-medium">销售与库存</th>
            <th className="w-[14%] px-3 py-2.5 font-medium">状态</th>
            <th className="w-[12%] px-3 py-2.5 font-medium">语言 / SEO</th>
            <th className="w-[14%] px-3 py-2.5 font-medium">最近更新</th>
            <th className="w-[13%] px-3 py-2.5 text-right font-medium">操作</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id} className="border-t align-middle transition-colors hover:bg-muted/30">
              <td className="px-3 py-3"><ProductIdentity item={item} /></td>
              <td className="px-3 py-3">
                <p className="font-medium tabular-nums text-foreground">{item.priceLabel}</p>
                <p className={`mt-1 text-xs ${inventoryClassName(item.inventory.tone)}`}>{item.inventory.label}</p>
              </td>
              <td className="px-3 py-3"><StatusSummary item={item} /></td>
              <td className="px-3 py-3"><LanguageSeoSummary item={item} /></td>
              <td className="px-3 py-3">
                <time className="block text-sm tabular-nums" dateTime={item.updatedAt.toISOString()} title={item.updatedAt.toLocaleString()}>
                  {formatDateTime(item.updatedAt)}
                </time>
                <span className="mt-1 block text-[11px] text-muted-foreground">创建于 {formatDate(item.createdAt)}</span>
              </td>
              <td className="px-3 py-3"><RowActions item={item} returnTo={returnTo} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MobileCards({ items, returnTo }: { items: AdminProductListItem[]; returnTo: string }) {
  return (
    <div className="grid gap-3 lg:hidden">
      {items.map((item) => {
        const status = productStatus(item.status);
        return (
          <article key={item.id} className="min-w-0 rounded-lg border bg-card p-4 shadow-sm">
            <ProductIdentity item={item} mobile />
            <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-y py-3 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">销售与库存</p>
                <p className="mt-1 font-medium tabular-nums">{item.priceLabel}</p>
                <p className={`text-xs ${inventoryClassName(item.inventory.tone)}`}>{item.inventory.label}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">状态</p>
                <span className={`mt-1 inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${status.className}`}>{status.label}</span>
                <Link href={item.checklistHref} className={`mt-1 block text-xs hover:underline ${readinessClassName(item.readiness.overallStatus)}`}>
                  {item.readiness.label} · {item.readiness.blockers} 阻塞 / {item.readiness.warnings} 提醒
                </Link>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">语言 / SEO</p>
                <div className="mt-1"><LanguageSeoSummary item={item} /></div>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">最近更新</p>
                <time className="mt-1 block tabular-nums" dateTime={item.updatedAt.toISOString()}>{formatDateTime(item.updatedAt)}</time>
              </div>
            </div>
            <div className="mt-4"><RowActions item={item} returnTo={returnTo} mobile /></div>
          </article>
        );
      })}
    </div>
  );
}

export function AdminProductList({ groups, returnTo }: AdminProductListProps) {
  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <section key={group.key} className="space-y-3" aria-labelledby={group.label ? `product-group-${group.key}` : undefined}>
          {group.label ? (
            <div className="flex items-center gap-3">
              <h2 id={`product-group-${group.key}`} className="shrink-0 text-sm font-semibold text-foreground">{group.label}</h2>
              <div className="h-px flex-1 bg-border" />
            </div>
          ) : null}
          <DesktopTable items={group.items} returnTo={returnTo} />
          <MobileCards items={group.items} returnTo={returnTo} />
        </section>
      ))}
    </div>
  );
}
