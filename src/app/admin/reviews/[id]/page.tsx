import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { ReviewDeleteButton } from "@/components/admin/review-delete-button";
import {
  deleteProductReview,
  reviewProductReviewEditRequest,
  updateProductReviewStatus
} from "@/lib/admin/review-actions";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";

const statusLabels: Record<string, string> = {
  pending: "待審核",
  approved: "已通過",
  hidden: "已隱藏",
  rejected: "已拒絕"
};

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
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

  const review = await prisma.productReview.findUnique({
    where: { id },
    include: {
      product: {
        include: {
          translations: {
            take: 1
          }
        }
      },
      order: {
        select: {
          id: true,
          orderNumber: true
        }
      },
      user: {
        select: {
          id: true,
          email: true,
          name: true
        }
      },
      editRequests: {
        orderBy: { createdAt: "desc" }
      }
    }
  });

  if (!review) {
    notFound();
  }
  const pendingEdit = review.editRequests.find((item) => item.status === "pending");

  return (
    <AdminShell title="評價詳情" description="查看評價來源，審核顯示狀態，或刪除不合規評價。" callbackUrl={`/admin/reviews/${id}`}>
      <div className="space-y-6">
        {saved ? (
          <div className="rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-700">
            評價已保存。
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/admin/reviews" className="text-sm text-muted-foreground hover:text-foreground">
            ← 返回評價列表
          </Link>
          <form action={deleteProductReview}>
            <input type="hidden" name="id" value={review.id} />
            <ReviewDeleteButton label="刪除評價" />
          </form>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <section className="space-y-6">
            <div className="rounded-xl border bg-card p-5">
              <h2 className="text-xl font-semibold">評價內容</h2>
              <div className="mt-4 text-amber-500">{"★".repeat(review.rating)}</div>
              {review.title ? <h3 className="mt-3 text-lg font-semibold">{review.title}</h3> : null}
              <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{review.content}</p>
            </div>

            {pendingEdit ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-5">
                <h2 className="text-xl font-semibold">待审核修改申请</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  客户提交了新的修改内容。审核通过前，前台仍显示上方已通过的原评价内容。
                </p>
                <div className="mt-4 rounded-md border bg-background p-4">
                  <div className="text-amber-500">{"★".repeat(pendingEdit.rating)}</div>
                  {pendingEdit.title ? <h3 className="mt-3 font-semibold">{pendingEdit.title}</h3> : null}
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{pendingEdit.content}</p>
                </div>
                <form action={reviewProductReviewEditRequest} className="mt-4 space-y-3">
                  <input type="hidden" name="id" value={pendingEdit.id} />
                  <label className="block space-y-2 text-sm font-medium">
                    <span>审核备注</span>
                    <textarea
                      name="adminNote"
                      rows={3}
                      className="w-full rounded-md border bg-background px-3 py-2"
                    />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      name="decision"
                      value="approved"
                      className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                    >
                      通过修改申请
                    </button>
                    <button
                      name="decision"
                      value="rejected"
                      className="inline-flex h-10 items-center rounded-md border border-red-200 px-4 text-sm text-red-700 hover:bg-red-50"
                    >
                      拒绝修改申请
                    </button>
                  </div>
                </form>
              </div>
            ) : null}

            <form action={updateProductReviewStatus} className="rounded-xl border bg-card p-5">
              <input type="hidden" name="id" value={review.id} />
              <h2 className="text-xl font-semibold">審核與備註</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="space-y-2 text-sm font-medium">
                  <span>狀態</span>
                  <select
                    name="status"
                    defaultValue={review.status}
                    className="h-10 w-full rounded-md border bg-background px-3"
                  >
                    {Object.entries(statusLabels).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="mt-4 block space-y-2 text-sm font-medium">
                <span>管理員備註</span>
                <textarea
                  name="adminNote"
                  defaultValue={review.adminNote || ""}
                  rows={5}
                  className="w-full rounded-md border bg-background px-3 py-2"
                />
              </label>
              <div className="mt-5">
                <button className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">
                  保存
                </button>
              </div>
            </form>
            <div className="rounded-xl border bg-card p-5">
              <h2 className="text-lg font-semibold">快捷操作</h2>
              <div className="mt-4 flex flex-wrap gap-2">
                {[
                  ["approved", "審核通過"],
                  ["hidden", "隱藏"],
                  ["rejected", "拒絕"]
                ].map(([status, label]) => (
                  <form key={status} action={updateProductReviewStatus}>
                    <input type="hidden" name="id" value={review.id} />
                    <input type="hidden" name="status" value={status} />
                    <input type="hidden" name="adminNote" value={review.adminNote || ""} />
                    <button className="inline-flex h-10 items-center rounded-md border px-4 text-sm hover:bg-muted">
                      {label}
                    </button>
                  </form>
                ))}
              </div>
            </div>
          </section>

          <aside className="space-y-6">
            <div className="rounded-xl border bg-card p-5">
              <h2 className="text-xl font-semibold">來源信息</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div>
                  <dt className="text-muted-foreground">商品</dt>
                  <dd className="font-medium">{review.product.translations[0]?.name || review.product.slug}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">客戶</dt>
                  <dd className="font-medium">{review.name || review.user?.name || "-"}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">郵箱</dt>
                  <dd className="font-medium">{review.email || review.user?.email || "-"}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">來源訂單</dt>
                  <dd className="font-medium">
                    {review.order ? (
                      <Link href={`/admin/orders/${review.order.id}`} className="text-primary hover:underline">
                        {review.order.orderNumber}
                      </Link>
                    ) : (
                      "-"
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">已驗證購買</dt>
                  <dd className="font-medium">{review.isVerifiedPurchase ? "是" : "否"}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">當前狀態</dt>
                  <dd className="font-medium">{statusLabels[review.status] ?? review.status}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">提交時間</dt>
                  <dd className="font-medium">{review.createdAt.toLocaleString("zh-CN")}</dd>
                </div>
              </dl>
            </div>
          </aside>
        </div>
      </div>
    </AdminShell>
  );
}
