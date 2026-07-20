import Image from "next/image";
import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import { Prisma } from "@prisma/client";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { ConfirmSubmitButton } from "@/components/admin/confirm-submit-button";
import { PermanentProductDeleteDialog } from "@/components/admin/permanent-product-delete-dialog";
import { Button } from "@/components/ui/button";
import { restoreProduct } from "@/lib/admin/catalog-actions";
import {
  buildDeletedProductsHref,
  deletedProductStatusBadgeClass,
  deletedProductStatusLabel,
  deletedProductStatuses,
  deletedProductTypeLabel,
  deletedProductTypes,
  parseDeletedProductFilters,
  resolveDeletedProductIdentity,
  type DeletedProductFilters
} from "@/lib/admin/deleted-product-ui";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { getOptimizedImageUrl, readImageOptimization } from "@/lib/media-image-variants";
import { prisma } from "@/lib/prisma";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";

const PAGE_SIZE = 20;

type DeletedProductRow = Prisma.ProductGetPayload<{
  include: {
    translations: true;
    images: true;
    category: { include: { translations: true } };
  };
}>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function statusBadge(status: string) {
  return <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${deletedProductStatusBadgeClass(status)}`}>{deletedProductStatusLabel(status)}</span>;
}

function typeBadge(type: string) {
  return <span className="inline-flex rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800">{deletedProductTypeLabel(type)}</span>;
}

function deletedProductWhere(filters: DeletedProductFilters, deletedByIds: string[]): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = { deletedAt: { not: null } };
  if (filters.status) where.status = filters.status;
  if (filters.type) where.type = filters.type;
  if (filters.q) {
    where.OR = [
      { slug: { contains: filters.q } },
      { translations: { some: { OR: [{ name: { contains: filters.q } }, { slug: { contains: filters.q } }] } } },
      { category: { is: { OR: [{ slug: { contains: filters.q } }, { translations: { some: { name: { contains: filters.q } } } }] } } },
      ...(deletedByIds.length ? [{ deletedById: { in: deletedByIds } }] : [])
    ];
  }
  return where;
}

async function titleSortedProductIds(
  filters: DeletedProductFilters,
  deletedByIds: string[],
  defaultLocale: string,
  page: number
) {
  const conditions: Prisma.Sql[] = [Prisma.sql`p.deletedAt IS NOT NULL`];
  if (filters.status) conditions.push(Prisma.sql`p.status = ${filters.status}`);
  if (filters.type) conditions.push(Prisma.sql`p.type = ${filters.type}`);
  if (filters.q) {
    const keyword = `%${filters.q}%`;
    const search: Prisma.Sql[] = [
      Prisma.sql`p.slug LIKE ${keyword}`,
      Prisma.sql`EXISTS (SELECT 1 FROM product_translations pts WHERE pts.productId = p.id AND (pts.name LIKE ${keyword} OR pts.slug LIKE ${keyword}))`,
      Prisma.sql`EXISTS (SELECT 1 FROM categories c LEFT JOIN category_translations cts ON cts.categoryId = c.id WHERE c.id = p.categoryId AND (c.slug LIKE ${keyword} OR cts.name LIKE ${keyword}))`
    ];
    if (deletedByIds.length) search.push(Prisma.sql`p.deletedById IN (${Prisma.join(deletedByIds)})`);
    conditions.push(Prisma.sql`(${Prisma.join(search, " OR ")})`);
  }
  const offset = (page - 1) * PAGE_SIZE;
  return prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT p.id
    FROM products p
    LEFT JOIN product_translations preferred ON preferred.productId = p.id AND preferred.locale = ${defaultLocale}
    LEFT JOIN product_translations english ON english.productId = p.id AND english.locale = 'en'
    WHERE ${Prisma.join(conditions, " AND ")}
    ORDER BY COALESCE(
      NULLIF(TRIM(preferred.name), ''),
      NULLIF(TRIM(english.name), ''),
      (SELECT NULLIF(TRIM(any_translation.name), '') FROM product_translations any_translation WHERE any_translation.productId = p.id ORDER BY any_translation.createdAt ASC LIMIT 1),
      p.slug
    ) ASC, p.id ASC
    LIMIT ${PAGE_SIZE} OFFSET ${offset}
  `);
}

function ProductThumbnail({ product, name, mobile = false }: { product: DeletedProductRow; name: string; mobile?: boolean }) {
  const image = product.images.find((item) => item.isPrimary) ?? product.images[0];
  const size = mobile ? 72 : 64;
  if (!image) {
    return <div className="flex shrink-0 items-center justify-center rounded-md border border-dashed bg-muted/40 px-1 text-center text-[10px] text-muted-foreground" style={{ width: size, height: size }} aria-label={`${name}暂无图片`}>暂无图片</div>;
  }
  const url = getOptimizedImageUrl(image.url, readImageOptimization(image.metadata), "thumbnail");
  return (
    <div className="shrink-0 overflow-hidden rounded-md border bg-muted/30" style={{ width: size, height: size }}>
      <Image src={url} alt={image.alt || name} width={size} height={size} unoptimized className="h-full w-full object-contain" />
    </div>
  );
}

function ProductActions({ product, name, returnTo, mobile = false }: { product: DeletedProductRow; name: string; returnTo: string; mobile?: boolean }) {
  return (
    <div className={`flex gap-2 ${mobile ? "flex-col" : "flex-col items-start"}`}>
      <form action={restoreProduct} className={mobile ? "w-full" : undefined}>
        <input type="hidden" name="id" value={product.id} />
        <input type="hidden" name="returnTo" value={returnTo} />
        <ConfirmSubmitButton
          message={`确定恢复“${name}”吗？\n\n产品将恢复为草稿，不会立即出现在前台。\n恢复后可在全部产品中继续编辑并重新发布。`}
          variant="outline"
          className={mobile ? "w-full" : undefined}
        >
          恢复为草稿
        </ConfirmSubmitButton>
      </form>
      <PermanentProductDeleteDialog
        productId={product.id}
        productName={name}
        returnTo={returnTo}
        triggerClassName={mobile ? "w-full" : undefined}
      />
    </div>
  );
}

export default async function DeletedProductsPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  noStore();
  await requireSuperAdmin("/admin/products/deleted");
  const query = await searchParams;
  const filters = parseDeletedProductFilters(query);
  const saved = first(query.saved);
  const error = first(query.error);
  const deletedByMatches = filters.q
    ? await prisma.user.findMany({
        where: {
          role: "super_admin",
          OR: [{ name: { contains: filters.q } }, { email: { contains: filters.q } }]
        },
        select: { id: true }
      })
    : [];
  const deletedByIds = deletedByMatches.map((item) => item.id);
  const where = deletedProductWhere(filters, deletedByIds);
  const [totalDeletedCount, filteredCount, languageSettings] = await Promise.all([
    prisma.product.count({ where: { deletedAt: { not: null } } }),
    prisma.product.count({ where }),
    getSiteLanguageSettings()
  ]);
  const totalPages = Math.max(1, Math.ceil(filteredCount / PAGE_SIZE));
  const page = Math.min(filters.page, totalPages);
  const include = {
    translations: true,
    images: { orderBy: [{ sortOrder: "asc" as const }, { createdAt: "asc" as const }] },
    category: { include: { translations: true } }
  } satisfies Prisma.ProductInclude;
  let products: DeletedProductRow[];
  if (filters.sort === "title_asc") {
    const ids = await titleSortedProductIds(filters, deletedByIds, languageSettings.defaultLocale, page);
    const rows = ids.length ? await prisma.product.findMany({ where: { id: { in: ids.map((item) => item.id) } }, include }) : [];
    const byId = new Map(rows.map((product) => [product.id, product]));
    products = ids.flatMap(({ id }) => {
      const product = byId.get(id);
      return product ? [product] : [];
    });
  } else {
    products = await prisma.product.findMany({
      where,
      include,
      orderBy: { deletedAt: filters.sort === "deleted_asc" ? "asc" : "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE
    });
  }
  const deletedByUserIds = Array.from(new Set(products.flatMap((product) => product.deletedById ? [product.deletedById] : [])));
  const deletedByUsers = deletedByUserIds.length ? await prisma.user.findMany({
    where: { id: { in: deletedByUserIds } },
    select: { id: true, name: true, email: true }
  }) : [];
  const deletedByUser = new Map(deletedByUsers.map((user) => [user.id, user]));
  const currentHref = buildDeletedProductsHref({ ...filters, page });
  const hasFilters = Boolean(filters.q || filters.status || filters.type || filters.sort !== "deleted_desc");
  const savedMessages: Record<string, string> = {
    product_restored: "产品已恢复为草稿。",
    product_permanently_deleted: "产品已彻底删除。",
    product_permanently_deleted_with_file_warnings: "产品已彻底删除，但部分本地文件未能清理，请检查服务器日志。"
  };
  const errorMessages: Record<string, string> = {
    missing_required_fields: "找不到指定产品。",
    product_restore_failed: "产品恢复失败，请稍后重试。",
    permanent_not_found: "找不到指定的已删除产品。",
    confirmation_required: "请输入完整产品名称以确认彻底删除。",
    confirmation_mismatch: "输入的产品名称不正确。",
    product_not_deleted: "该产品已恢复或尚未移入已删除产品，不能彻底删除。",
    permanent_delete_conflict: "产品仍有关联关系，无法安全删除。",
    permanent_delete_failed: "彻底删除失败，请稍后重试。"
  };

  return (
    <AdminShell title="已删除产品" description="查看、恢复或彻底删除已移入回收列表的产品。" callbackUrl="/admin/products/deleted">
      <div className="space-y-5 pb-6">
        <AdminToast type={error ? "error" : "success"} message={error ? errorMessages[error] ?? "操作失败，请稍后再试。" : saved ? savedMessages[saved] : undefined} clearQueryParams={["saved", "error"]} />

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3">
          <p className="text-sm"><strong>共 {totalDeletedCount} 个已删除产品</strong>{hasFilters ? `，当前筛选 ${filteredCount} 个` : ""}</p>
          <Button asChild variant="outline"><Link href="/admin/products">返回全部产品</Link></Button>
        </div>

        <section className="rounded-lg border border-amber-200 bg-amber-50/60 px-4 py-3 text-sm leading-6 text-amber-950">
          <p>已删除产品不会在前台显示。恢复后将统一转为草稿，需要重新检查并手动发布；彻底删除后无法恢复。</p>
          <p>历史订单及订单商品快照会保留，但不再关联被彻底删除的产品。</p>
        </section>

        <form action="/admin/products/deleted" method="get" className="grid gap-3 rounded-xl border bg-card p-4 md:grid-cols-2 xl:grid-cols-[minmax(260px,1fr)_170px_150px_160px_auto]">
          <label className="space-y-1 text-sm"><span className="font-medium">搜索</span><input name="q" defaultValue={filters.q} maxLength={100} placeholder="搜索产品名称、Slug、分类或删除管理员" className="h-10 w-full rounded-md border bg-background px-3" /></label>
          <label className="space-y-1 text-sm"><span className="font-medium">原状态</span><select name="status" defaultValue={filters.status ?? "all"} className="h-10 w-full rounded-md border bg-background px-3"><option value="all">全部原状态</option>{deletedProductStatuses.map((status) => <option key={status} value={status}>原状态：{deletedProductStatusLabel(status)}</option>)}</select></label>
          <label className="space-y-1 text-sm"><span className="font-medium">产品类型</span><select name="type" defaultValue={filters.type ?? "all"} className="h-10 w-full rounded-md border bg-background px-3"><option value="all">全部类型</option>{deletedProductTypes.map((type) => <option key={type} value={type}>{deletedProductTypeLabel(type)}</option>)}</select></label>
          <label className="space-y-1 text-sm"><span className="font-medium">排序</span><select name="sort" defaultValue={filters.sort} className="h-10 w-full rounded-md border bg-background px-3"><option value="deleted_desc">最近删除</option><option value="deleted_asc">最早删除</option><option value="title_asc">产品名称 A–Z</option></select></label>
          <div className="flex items-end gap-2 md:col-span-2 xl:col-span-1"><Button type="submit">搜索</Button><Button asChild variant="outline"><Link href="/admin/products/deleted">清除筛选</Link></Button></div>
        </form>

        {products.length ? (
          <>
            <div className="hidden overflow-hidden rounded-xl border bg-card lg:block">
              <table className="w-full table-fixed text-left text-sm">
                <thead className="bg-muted/50 text-muted-foreground"><tr><th className="w-[38%] px-4 py-3 font-medium">产品信息</th><th className="w-[22%] px-4 py-3 font-medium">分类与原状态</th><th className="w-[24%] px-4 py-3 font-medium">删除信息</th><th className="w-[16%] px-4 py-3 font-medium">操作</th></tr></thead>
                <tbody>{products.map((product) => {
                  const identity = resolveDeletedProductIdentity(product.translations, languageSettings.defaultLocale, product.slug);
                  const categoryName = product.category ? resolveDeletedProductIdentity(product.category.translations, languageSettings.defaultLocale, product.category.slug).name : "未分类";
                  const deletedBy = product.deletedById ? deletedByUser.get(product.deletedById) : null;
                  return <tr key={product.id} className="border-t align-top">
                    <td className="px-4 py-4"><div className="flex min-w-0 gap-3"><ProductThumbnail product={product} name={identity.name} /><div className="min-w-0"><p className="break-words font-semibold">{identity.name}</p><p className="mt-1 break-all font-mono text-xs text-muted-foreground">{identity.slug}</p><div className="mt-2">{typeBadge(product.type)}</div></div></div></td>
                    <td className="px-4 py-4"><p className="text-xs text-muted-foreground">分类</p><p className="mt-1 break-words font-medium">{categoryName}</p>{product.category && !product.category.isActive ? <p className="mt-1 text-xs text-amber-700">分类已停用</p> : null}<p className="mt-4 text-xs text-muted-foreground">原状态</p><div className="mt-1">{statusBadge(product.status)}</div></td>
                    <td className="px-4 py-4"><p className="text-xs text-muted-foreground">删除时间</p><p className="mt-1 font-medium">{product.deletedAt?.toLocaleString("zh-CN") ?? "—"}</p><p className="mt-4 text-xs text-muted-foreground">删除管理员</p><p className="mt-1 break-words font-medium">{deletedBy?.name || deletedBy?.email || "系统或未知管理员"}</p>{deletedBy?.email && deletedBy.name ? <p className="mt-1 break-all text-xs text-muted-foreground">{deletedBy.email}</p> : null}</td>
                    <td className="px-4 py-4"><ProductActions product={product} name={identity.name} returnTo={currentHref} /></td>
                  </tr>;
                })}</tbody>
              </table>
            </div>

            <div className="space-y-3 lg:hidden">{products.map((product) => {
              const identity = resolveDeletedProductIdentity(product.translations, languageSettings.defaultLocale, product.slug);
              const categoryName = product.category ? resolveDeletedProductIdentity(product.category.translations, languageSettings.defaultLocale, product.category.slug).name : "未分类";
              const deletedBy = product.deletedById ? deletedByUser.get(product.deletedById) : null;
              return <article key={product.id} className="rounded-xl border bg-card p-4"><div className="flex min-w-0 gap-3"><ProductThumbnail product={product} name={identity.name} mobile /><div className="min-w-0"><h2 className="break-words font-semibold">{identity.name}</h2><p className="mt-1 break-all font-mono text-xs text-muted-foreground">{identity.slug}</p></div></div><div className="mt-3 flex flex-wrap gap-2">{typeBadge(product.type)}{statusBadge(product.status)}</div><dl className="mt-4 space-y-2 text-sm"><div className="flex gap-2"><dt className="shrink-0 text-muted-foreground">分类：</dt><dd className="min-w-0 break-words">{categoryName}</dd></div><div className="flex gap-2"><dt className="shrink-0 text-muted-foreground">删除时间：</dt><dd>{product.deletedAt?.toLocaleString("zh-CN") ?? "—"}</dd></div><div className="flex gap-2"><dt className="shrink-0 text-muted-foreground">删除管理员：</dt><dd className="min-w-0 break-words">{deletedBy?.name || deletedBy?.email || "系统或未知管理员"}</dd></div>{deletedBy?.email && deletedBy.name ? <div className="flex gap-2"><dt className="shrink-0 text-muted-foreground">管理员邮箱：</dt><dd className="min-w-0 break-all">{deletedBy.email}</dd></div> : null}</dl><div className="mt-5"><ProductActions product={product} name={identity.name} returnTo={currentHref} mobile /></div></article>;
            })}</div>
          </>
        ) : (
          <div className="rounded-xl border border-dashed p-8 text-center"><h2 className="font-semibold">{totalDeletedCount ? "没有符合当前筛选条件的已删除产品。" : "回收列表为空"}</h2><p className="mt-2 text-sm text-muted-foreground">{totalDeletedCount ? "请调整搜索或筛选条件。" : "当前没有已删除产品。"}</p><Button asChild variant="outline" className="mt-4"><Link href={totalDeletedCount ? "/admin/products/deleted" : "/admin/products"}>{totalDeletedCount ? "清除筛选" : "返回全部产品"}</Link></Button></div>
        )}

        <nav className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3 text-sm" aria-label="已删除产品分页"><span>共 {filteredCount} 个已删除产品</span><span className="text-muted-foreground">第 {page} / {totalPages} 页</span><div className="flex gap-2">{page > 1 ? <Button asChild size="sm" variant="outline"><Link href={buildDeletedProductsHref({ ...filters, page: page - 1 })}>上一页</Link></Button> : <Button size="sm" variant="outline" disabled>上一页</Button>}{page < totalPages ? <Button asChild size="sm" variant="outline"><Link href={buildDeletedProductsHref({ ...filters, page: page + 1 })}>下一页</Link></Button> : <Button size="sm" variant="outline" disabled>下一页</Button>}</div></nav>
      </div>
    </AdminShell>
  );
}
