import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { ReviewDeleteButton } from "@/components/admin/review-delete-button";
import { Button } from "@/components/ui/button";
import {
  deleteProductReview,
  reviewProductReviewEditRequest,
  updateProductReviewStatus
} from "@/lib/admin/review-actions";
import {
  getProductReviewEditChanges,
  reviewStatusBadgeClass,
  reviewStatusLabel,
  reviewStatusLabels,
  reviewStatuses
} from "@/lib/admin/review-ui";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function statusBadge(status: string) {
  return <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${reviewStatusBadgeClass(status)}`}>{reviewStatusLabel(status)}</span>;
}

function ratingLabel(rating: number) {
  return (
    <span className="inline-flex items-center gap-2" aria-label={`评分 ${rating} 星`}>
      <span className="tracking-wide text-amber-500" aria-hidden="true">{"★".repeat(rating)}{"☆".repeat(5 - rating)}</span>
      <span className="text-sm font-medium text-muted-foreground">{rating}/5</span>
    </span>
  );
}

function ComparisonField({ label, changed, children }: { label: string; changed: boolean; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        {changed ? <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">{label}已修改</span> : null}
      </div>
      {children}
    </div>
  );
}

function toastMessage(saved: string | undefined, error: string | undefined) {
  if (error) return { type: "error" as const, message: "操作失败，请稍后再试。" };
  if (saved === "1") return { type: "success" as const, message: "评价审核结果已保存。" };
  if (saved === "follow_up_approved") return { type: "success" as const, message: "追加评价已通过。" };
  if (saved === "follow_up_rejected") return { type: "success" as const, message: "追加评价已拒绝。" };
  return undefined;
}

export default async function AdminReviewDetailPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  await requireSuperAdmin(`/admin/reviews/${id}`);
  const saved = first(query.saved);
  const error = first(query.error);
  const toast = toastMessage(saved, error);
  const review = await prisma.productReview.findUnique({
    where: { id },
    include: {
      product: { include: { translations: { take: 1 } } },
      order: { select: { id: true, orderNumber: true } },
      user: { select: { email: true, name: true } },
      editRequests: { orderBy: { createdAt: "desc" } }
    }
  });

  if (!review) notFound();

  const pendingEdit = review.editRequests.find((item) => item.status === "pending");
  const changes = pendingEdit ? getProductReviewEditChanges(review, pendingEdit) : null;
  const productName = review.product.translations[0]?.name || review.product.slug;
  const customerName = review.name || review.user?.name || "匿名客户";
  const customerEmail = review.email || review.user?.email;

  return (
    <AdminShell title="评价详情" description="查看评价来源，审核首次评价与追加评价。" callbackUrl={`/admin/reviews/${id}`}>
      <div className="space-y-6">
        <AdminToast type={toast?.type} message={toast?.message} clearQueryParams={["saved", "error"]} />

        <div className="sticky top-0 z-20 -mx-5 bg-background px-5 py-3 md:-mx-8 md:px-8">
          <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3 shadow-sm">
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              <Link href="/admin/reviews" className="text-sm text-muted-foreground hover:text-foreground">← 返回评价列表</Link>
              {statusBadge(review.status)}
              {ratingLabel(review.rating)}
              {review.isVerifiedPurchase ? <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800">已验证购买</span> : null}
            </div>
            <Button type="submit" form="review-moderation-form">保存审核结果</Button>
          </header>
        </div>

        <div className="grid items-start gap-6 xl:grid-cols-12">
          <main className="space-y-6 xl:col-span-8">
            <section className="rounded-xl border bg-card p-5">
              <h2 className="text-xl font-semibold">客户评价</h2>
              <div className="mt-4">{ratingLabel(review.rating)}</div>
              {review.title ? <h3 className="mt-3 text-lg font-semibold">{review.title}</h3> : null}
              <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-muted-foreground">{review.content}</p>
              <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                {review.isVerifiedPurchase ? <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 font-medium text-blue-800">已验证购买</span> : null}
                <span>提交于 {review.createdAt.toLocaleString("zh-CN")}</span>
              </div>
            </section>

            {pendingEdit && changes ? (
              <section className="rounded-xl border border-amber-200 bg-amber-50/40 p-5">
                <h2 className="text-xl font-semibold">待审核追加评价</h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">客户申请更新原评价。审核通过后，新内容才会在前台显示；原评价在审核完成前保持不变。</p>
                <div className="mt-5 grid gap-4 lg:grid-cols-2">
                  <article className="space-y-4 rounded-lg border bg-background p-4">
                    <h3 className="font-semibold">当前评价</h3>
                    <ComparisonField label="评分" changed={false}>{ratingLabel(review.rating)}</ComparisonField>
                    <ComparisonField label="标题" changed={false}><p className="break-words text-sm">{review.title?.trim() || "无标题"}</p></ComparisonField>
                    <ComparisonField label="正文" changed={false}><p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{review.content}</p></ComparisonField>
                  </article>
                  <article className="space-y-4 rounded-lg border border-amber-200 bg-background p-4">
                    <h3 className="font-semibold">客户提交的新内容</h3>
                    <ComparisonField label="评分" changed={changes.ratingChanged}>{ratingLabel(pendingEdit.rating)}</ComparisonField>
                    <ComparisonField label="标题" changed={changes.titleChanged}><p className="break-words text-sm">{pendingEdit.title?.trim() || "无标题"}</p></ComparisonField>
                    <ComparisonField label="正文" changed={changes.contentChanged}><p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{pendingEdit.content}</p></ComparisonField>
                  </article>
                </div>
                <form action={reviewProductReviewEditRequest} className="mt-5 space-y-3">
                  <input type="hidden" name="id" value={pendingEdit.id} />
                  <label className="block space-y-2 text-sm font-medium">
                    <span>审核备注</span>
                    <textarea name="adminNote" rows={3} className="w-full rounded-md border bg-background px-3 py-2" />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <Button name="decision" value="approved">通过追评</Button>
                    <Button name="decision" value="rejected" variant="outline" className="border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800">拒绝追评</Button>
                  </div>
                </form>
              </section>
            ) : null}

            <form id="review-moderation-form" action={updateProductReviewStatus} className="rounded-xl border bg-card p-5">
              <input type="hidden" name="id" value={review.id} />
              <h2 className="text-xl font-semibold">审核处理</h2>
              <p className="mt-1 text-sm text-muted-foreground">统一调整评价状态并记录管理员内部备注。</p>
              <label className="mt-4 block max-w-sm space-y-2 text-sm font-medium">
                <span>状态</span>
                <select name="status" defaultValue={review.status} className="h-10 w-full rounded-md border bg-background px-3">
                  {reviewStatuses.map((status) => <option key={status} value={status}>{reviewStatusLabels[status]}</option>)}
                </select>
              </label>
              <label className="mt-4 block space-y-2 text-sm font-medium">
                <span>管理员备注</span>
                <textarea name="adminNote" defaultValue={review.adminNote || ""} rows={5} className="w-full rounded-md border bg-background px-3 py-2" />
              </label>
              <Button className="mt-5" type="submit">保存审核结果</Button>
            </form>
          </main>

          <aside className="space-y-6 xl:sticky xl:top-24 xl:col-span-4">
            <section className="rounded-xl border bg-card p-5">
              <h2 className="text-lg font-semibold">评价状态</h2>
              <dl className="mt-4 space-y-4 text-sm">
                <div><dt className="text-muted-foreground">当前状态</dt><dd className="mt-1">{statusBadge(review.status)}</dd></div>
                <div><dt className="text-muted-foreground">评分</dt><dd className="mt-1">{ratingLabel(review.rating)}</dd></div>
                <div><dt className="text-muted-foreground">购买验证</dt><dd className="mt-1"><span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${review.isVerifiedPurchase ? "border-blue-200 bg-blue-50 text-blue-800" : "border-slate-200 bg-slate-100 text-slate-700"}`}>{review.isVerifiedPurchase ? "已验证购买" : "未验证购买"}</span></dd></div>
                <div><dt className="text-muted-foreground">提交时间</dt><dd className="mt-1 font-medium">{review.createdAt.toLocaleString("zh-CN")}</dd></div>
                <div><dt className="text-muted-foreground">最后更新</dt><dd className="mt-1 font-medium">{review.updatedAt.toLocaleString("zh-CN")}</dd></div>
              </dl>
            </section>

            <section className="rounded-xl border bg-card p-5">
              <h2 className="text-lg font-semibold">商品与订单</h2>
              <dl className="mt-4 space-y-4 text-sm">
                <div><dt className="text-muted-foreground">商品</dt><dd className="mt-1 break-words font-medium"><Link href={`/admin/products/${review.productId}/edit`} className="text-primary hover:underline">{productName}</Link></dd></div>
                <div><dt className="text-muted-foreground">来源订单</dt><dd className="mt-1 break-words font-medium">{review.order ? <Link href={`/admin/orders/${review.order.id}`} className="text-primary hover:underline">{review.order.orderNumber}</Link> : "无关联订单"}</dd></div>
              </dl>
            </section>

            <section className="rounded-xl border bg-card p-5">
              <h2 className="text-lg font-semibold">客户信息</h2>
              <dl className="mt-4 space-y-4 text-sm">
                <div><dt className="text-muted-foreground">客户</dt><dd className="mt-1 break-words font-medium">{customerName}</dd></div>
                <div><dt className="text-muted-foreground">邮箱</dt><dd className="mt-1 break-all font-medium">{customerEmail || "未提供邮箱"}</dd></div>
              </dl>
            </section>

            <section className="rounded-xl border border-red-200 bg-red-50/40 p-5">
              <h2 className="text-lg font-semibold text-red-900">危险操作</h2>
              <p className="mt-2 text-sm leading-6 text-red-800">删除后评价及其追加评价记录将无法恢复。</p>
              <form action={deleteProductReview} className="mt-4">
                <input type="hidden" name="id" value={review.id} />
                <ReviewDeleteButton label="删除评价" />
              </form>
            </section>
          </aside>
        </div>
      </div>
    </AdminShell>
  );
}
