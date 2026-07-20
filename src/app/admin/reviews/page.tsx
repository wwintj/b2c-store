import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import {
  buildReviewListHref,
  parseReviewListFilters,
  reviewStatusBadgeClass,
  reviewStatusLabel,
  reviewStatusLabels,
  reviewStatuses,
  type ReviewListFilters
} from "@/lib/admin/review-ui";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";

const PAGE_SIZE = 20;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function statusBadge(status: string) {
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${reviewStatusBadgeClass(status)}`}>
      {reviewStatusLabel(status)}
    </span>
  );
}

function ratingLabel(rating: number) {
  return (
    <span className="inline-flex items-center gap-2" aria-label={`评分 ${rating} 星`}>
      <span className="tracking-wide text-amber-500" aria-hidden="true">{"★".repeat(rating)}{"☆".repeat(5 - rating)}</span>
      <span className="text-xs font-medium text-muted-foreground">{rating}/5</span>
    </span>
  );
}

function reviewWhere(filters: ReviewListFilters): Prisma.ProductReviewWhereInput {
  const where: Prisma.ProductReviewWhereInput = {};
  if (filters.status) where.status = filters.status;
  if (filters.rating) where.rating = filters.rating;
  if (filters.verified) where.isVerifiedPurchase = filters.verified === "yes";
  if (filters.followUp) {
    where.editRequests = filters.followUp === "pending"
      ? { some: { status: "pending" } }
      : { none: { status: "pending" } };
  }
  if (filters.q) {
    where.OR = [
      { email: { contains: filters.q } },
      { name: { contains: filters.q } },
      { title: { contains: filters.q } },
      { content: { contains: filters.q } },
      { order: { is: { orderNumber: { contains: filters.q } } } },
      {
        product: {
          is: {
            OR: [
              { slug: { contains: filters.q } },
              { translations: { some: { name: { contains: filters.q } } } }
            ]
          }
        }
      }
    ];
  }
  return where;
}

export default async function AdminReviewsPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireSuperAdmin("/admin/reviews");
  const query = await searchParams;
  const filters = parseReviewListFilters(query);
  const where = reviewWhere(filters);
  const [totalCount, allCount, pendingCount, approvedCount, hiddenCount, rejectedCount, pendingFollowUpCount] = await Promise.all([
    prisma.productReview.count({ where }),
    prisma.productReview.count(),
    prisma.productReview.count({ where: { status: "pending" } }),
    prisma.productReview.count({ where: { status: "approved" } }),
    prisma.productReview.count({ where: { status: "hidden" } }),
    prisma.productReview.count({ where: { status: "rejected" } }),
    prisma.productReview.count({ where: { editRequests: { some: { status: "pending" } } } })
  ]);
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const page = Math.min(filters.page, totalPages);
  const reviews = await prisma.productReview.findMany({
    where,
    include: {
      product: { include: { translations: { take: 1 } } },
      order: { select: { id: true, orderNumber: true } },
      user: { select: { name: true, email: true } },
      editRequests: { where: { status: "pending" }, select: { id: true }, take: 1 }
    },
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE
  });
  const deleted = first(query.deleted);
  const error = first(query.error);
  const hasFilters = Boolean(filters.status || filters.rating || filters.verified || filters.followUp || filters.q);
  const statusCounts = { pending: pendingCount, approved: approvedCount, hidden: hiddenCount, rejected: rejectedCount };
  const currentFilters = { ...filters, page: 1 };

  return (
    <AdminShell title="评价管理" description="审核客户首次评价与追加评价。" callbackUrl="/admin/reviews">
      <div className="space-y-5">
        <AdminToast
          type={error ? "error" : "success"}
          message={error ? "操作失败，请稍后再试。" : deleted === "1" ? "评价已删除。" : undefined}
          clearQueryParams={["deleted", "error"]}
        />

        <section className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap" aria-label="评价状态统计">
          <Button asChild size="sm" variant={!filters.status && !filters.followUp ? "default" : "outline"}>
            <Link href={buildReviewListHref({ ...currentFilters, status: undefined, followUp: undefined })}>全部 {allCount}</Link>
          </Button>
          {reviewStatuses.map((status) => (
            <Button key={status} asChild size="sm" variant={filters.status === status ? "default" : "outline"}>
              <Link href={buildReviewListHref({ ...currentFilters, status, followUp: undefined })}>
                {reviewStatusLabels[status]} {statusCounts[status]}
              </Link>
            </Button>
          ))}
          <Button asChild size="sm" variant={filters.followUp === "pending" ? "default" : "outline"}>
            <Link href={buildReviewListHref({ ...currentFilters, followUp: "pending" })}>待审核追评 {pendingFollowUpCount}</Link>
          </Button>
        </section>

        <form action="/admin/reviews" method="get" className="grid gap-3 rounded-xl border bg-card p-4 md:grid-cols-2 xl:grid-cols-[150px_130px_160px_170px_minmax(240px,1fr)_auto]">
          <label className="space-y-1 text-sm">
            <span className="font-medium">状态</span>
            <select name="status" defaultValue={filters.status ?? "all"} className="h-10 w-full rounded-md border bg-background px-3">
              <option value="all">全部状态</option>
              {reviewStatuses.map((status) => <option key={status} value={status}>{reviewStatusLabels[status]}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-medium">星级</span>
            <select name="rating" defaultValue={filters.rating ?? "all"} className="h-10 w-full rounded-md border bg-background px-3">
              <option value="all">全部星级</option>
              {[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} 星</option>)}
            </select>
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-medium">购买验证</span>
            <select name="verified" defaultValue={filters.verified ?? "all"} className="h-10 w-full rounded-md border bg-background px-3">
              <option value="all">全部评价</option>
              <option value="yes">已验证购买</option>
              <option value="no">未验证购买</option>
            </select>
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-medium">追评状态</span>
            <select name="followUp" defaultValue={filters.followUp ?? "all"} className="h-10 w-full rounded-md border bg-background px-3">
              <option value="all">全部追评状态</option>
              <option value="pending">有待审核追评</option>
              <option value="none">无待审核追评</option>
            </select>
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-medium">搜索</span>
            <input name="q" defaultValue={filters.q} aria-label="搜索评价" placeholder="搜索商品、客户、邮箱、订单或评价内容" className="h-10 w-full rounded-md border bg-background px-3" />
          </label>
          <div className="flex items-end gap-2 md:col-span-2 xl:col-span-1">
            <Button type="submit">搜索</Button>
            <Button asChild variant="outline"><Link href="/admin/reviews">清除筛选</Link></Button>
          </div>
        </form>

        {reviews.length ? (
          <>
            <div className="hidden overflow-hidden rounded-xl border bg-card lg:block">
              <table className="w-full table-fixed text-left text-sm">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="w-[35%] px-4 py-3 font-medium">评价内容</th>
                    <th className="w-[20%] px-4 py-3 font-medium">商品与订单</th>
                    <th className="w-[17%] px-4 py-3 font-medium">客户</th>
                    <th className="w-[18%] px-4 py-3 font-medium">状态与时间</th>
                    <th className="w-[10%] px-4 py-3 font-medium">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {reviews.map((review) => {
                    const productName = review.product.translations[0]?.name || review.product.slug;
                    const customerName = review.name || review.user?.name || "匿名客户";
                    const customerEmail = review.email || review.user?.email;
                    return (
                      <tr key={review.id} className="border-t align-top">
                        <td className="px-4 py-4">
                          {ratingLabel(review.rating)}
                          {review.title ? <p className="mt-2 font-semibold">{review.title}</p> : null}
                          <p className="mt-1 line-clamp-3 whitespace-pre-wrap leading-6 text-muted-foreground">{review.content}</p>
                          {review.isVerifiedPurchase ? <span className="mt-2 inline-flex rounded-full border border-blue-200 bg-blue-50 px-2 py-1 text-xs text-blue-800">已验证购买</span> : null}
                        </td>
                        <td className="px-4 py-4">
                          <Link href={`/admin/products/${review.productId}/edit`} className="break-words font-medium text-primary hover:underline">{productName}</Link>
                          {review.order ? <Link href={`/admin/orders/${review.order.id}`} className="mt-2 block break-words text-xs text-muted-foreground hover:text-foreground">订单：{review.order.orderNumber}</Link> : <p className="mt-2 text-xs text-muted-foreground">无关联订单</p>}
                        </td>
                        <td className="px-4 py-4">
                          <p className="break-words font-medium">{customerName}</p>
                          {customerEmail ? <p className="mt-1 break-all text-xs text-muted-foreground">{customerEmail}</p> : null}
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex flex-wrap gap-2">{statusBadge(review.status)}{review.editRequests.length ? <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">有待审核追评</span> : null}</div>
                          <p className="mt-3 text-xs text-muted-foreground">{review.createdAt.toLocaleString("zh-CN")}</p>
                        </td>
                        <td className="px-4 py-4"><Button asChild size="sm" variant="outline"><Link href={`/admin/reviews/${review.id}`}>查看处理</Link></Button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="space-y-3 lg:hidden">
              {reviews.map((review) => {
                const productName = review.product.translations[0]?.name || review.product.slug;
                const customerName = review.name || review.user?.name || "匿名客户";
                return (
                  <article key={review.id} className="rounded-xl border bg-card p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">{ratingLabel(review.rating)}{statusBadge(review.status)}</div>
                    {review.title ? <h2 className="mt-3 font-semibold">{review.title}</h2> : null}
                    <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{review.content}</p>
                    <dl className="mt-4 space-y-2 text-sm">
                      <div className="flex gap-2"><dt className="shrink-0 text-muted-foreground">商品：</dt><dd className="min-w-0 break-words">{productName}</dd></div>
                      <div className="flex gap-2"><dt className="shrink-0 text-muted-foreground">客户：</dt><dd className="min-w-0 break-words">{customerName}</dd></div>
                      <div className="flex gap-2"><dt className="shrink-0 text-muted-foreground">订单：</dt><dd className="min-w-0 break-words">{review.order?.orderNumber || "无关联订单"}</dd></div>
                      <div className="flex gap-2"><dt className="shrink-0 text-muted-foreground">时间：</dt><dd>{review.createdAt.toLocaleString("zh-CN")}</dd></div>
                    </dl>
                    <div className="mt-3 flex flex-wrap gap-2">{review.isVerifiedPurchase ? <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs text-blue-800">已验证购买</span> : null}{review.editRequests.length ? <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs text-amber-800">有待审核追评</span> : null}</div>
                    <Button asChild className="mt-4 w-full" variant="outline"><Link href={`/admin/reviews/${review.id}`}>查看处理</Link></Button>
                  </article>
                );
              })}
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-dashed p-8 text-center">
            <h2 className="font-semibold">{allCount ? "没有符合当前筛选条件的评价。" : "暂无商品评价。"}</h2>
            {hasFilters ? <Button asChild variant="outline" className="mt-4"><Link href="/admin/reviews">清除筛选</Link></Button> : null}
          </div>
        )}

        <nav className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3 text-sm" aria-label="评价分页">
          <span>共 {totalCount} 条评价</span>
          <span className="text-muted-foreground">第 {page} / {totalPages} 页</span>
          <div className="flex gap-2">
            {page > 1 ? <Button asChild size="sm" variant="outline"><Link href={buildReviewListHref({ ...filters, page: page - 1 })}>上一页</Link></Button> : <Button size="sm" variant="outline" disabled>上一页</Button>}
            {page < totalPages ? <Button asChild size="sm" variant="outline"><Link href={buildReviewListHref({ ...filters, page: page + 1 })}>下一页</Link></Button> : <Button size="sm" variant="outline" disabled>下一页</Button>}
          </div>
        </nav>
      </div>
    </AdminShell>
  );
}
