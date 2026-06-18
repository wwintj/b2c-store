import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { ReviewDeleteButton } from "@/components/admin/review-delete-button";
import { updateProductReviewStatus, deleteProductReview } from "@/lib/admin/review-actions";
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

function statusHref(status?: string, q?: string) {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (q) params.set("q", q);
  const query = params.toString();
  return `/admin/reviews${query ? `?${query}` : ""}`;
}

export default async function AdminReviewsPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireSuperAdmin("/admin/reviews");
  const query = await searchParams;
  const status = first(query.status);
  const q = first(query.q)?.trim() ?? "";
  const deleted = first(query.deleted);
  const error = first(query.error);
  const validStatus = status && statusLabels[status] ? status : "";

  const reviews = await prisma.productReview.findMany({
    where: {
      ...(validStatus ? { status: validStatus } : {}),
      ...(q
        ? {
            OR: [
              { email: { contains: q } },
              { name: { contains: q } },
              { title: { contains: q } },
              { content: { contains: q } },
              {
                product: {
                  is: {
                    OR: [
                      { slug: { contains: q } },
                      {
                        translations: {
                          some: {
                            name: { contains: q }
                          }
                        }
                      }
                    ]
                  }
                }
              }
            ]
          }
        : {})
    },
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
          orderNumber: true
        }
      },
      editRequests: {
        where: { status: "pending" },
        select: { id: true },
        take: 1
      }
    },
    orderBy: {
      createdAt: "desc"
    }
  });

  return (
    <AdminShell title="評價管理" description="審核、隱藏或刪除客戶商品評價。" callbackUrl="/admin/reviews">
      <div className="space-y-5">
        {deleted ? (
          <div className="rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-700">
            評價已刪除。
          </div>
        ) : null}
        {error ? (
          <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            操作失敗，請稍後再試。
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <Link className={`rounded-md border px-3 py-2 text-sm ${!validStatus ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`} href={statusHref(undefined, q)}>
              全部
            </Link>
            {Object.entries(statusLabels).map(([key, label]) => (
              <Link
                key={key}
                className={`rounded-md border px-3 py-2 text-sm ${validStatus === key ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                href={statusHref(key, q)}
              >
                {label}
              </Link>
            ))}
          </div>
          <form action="/admin/reviews" className="flex gap-2">
            {validStatus ? <input type="hidden" name="status" value={validStatus} /> : null}
            <input
              name="q"
              defaultValue={q}
              placeholder="搜尋商品、郵箱或內容"
              className="h-10 w-64 rounded-md border bg-background px-3 text-sm"
            />
            <button className="h-10 rounded-md border px-4 text-sm hover:bg-muted">搜尋</button>
          </form>
        </div>

        <div className="overflow-hidden rounded-xl border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/50 text-muted-foreground">
              <tr>
                <th className="px-4 py-3">商品</th>
                <th className="px-4 py-3">客戶</th>
                <th className="px-4 py-3">星級</th>
                <th className="px-4 py-3">標題</th>
                <th className="px-4 py-3">狀態</th>
                <th className="px-4 py-3">已購買</th>
                <th className="px-4 py-3">提交時間</th>
                <th className="px-4 py-3">操作</th>
              </tr>
            </thead>
            <tbody>
              {reviews.map((review) => (
                <tr key={review.id} className="border-t">
                  <td className="px-4 py-3">
                    {review.product.translations[0]?.name || review.product.slug}
                    {review.order?.orderNumber ? (
                      <p className="mt-1 text-xs text-muted-foreground">訂單：{review.order.orderNumber}</p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    {review.name || "-"}
                    <p className="mt-1 text-xs text-muted-foreground">{review.email || "-"}</p>
                  </td>
                  <td className="px-4 py-3 text-amber-500">{"★".repeat(review.rating)}</td>
                  <td className="px-4 py-3">{review.title || "-"}</td>
                  <td className="px-4 py-3">
                    {statusLabels[review.status] ?? review.status}
                    {review.editRequests.length ? (
                      <p className="mt-1 inline-flex rounded-full bg-amber-50 px-2 py-1 text-xs text-amber-700">
                        有待审核修改
                      </p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">{review.isVerifiedPurchase ? "是" : "否"}</td>
                  <td className="px-4 py-3">{review.createdAt.toLocaleString("zh-CN")}</td>
                  <td className="px-4 py-3">
                    <Link href={`/admin/reviews/${review.id}`} className="text-primary hover:underline">
                      查看
                    </Link>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <form action={updateProductReviewStatus}>
                        <input type="hidden" name="id" value={review.id} />
                        <input type="hidden" name="status" value="approved" />
                        <input type="hidden" name="adminNote" value={review.adminNote || ""} />
                        <button className="rounded-md border px-2 py-1 text-xs hover:bg-muted">通過</button>
                      </form>
                      <form action={updateProductReviewStatus}>
                        <input type="hidden" name="id" value={review.id} />
                        <input type="hidden" name="status" value="hidden" />
                        <input type="hidden" name="adminNote" value={review.adminNote || ""} />
                        <button className="rounded-md border px-2 py-1 text-xs hover:bg-muted">隱藏</button>
                      </form>
                      <form action={deleteProductReview}>
                        <input type="hidden" name="id" value={review.id} />
                        <ReviewDeleteButton label="刪除" compact />
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
              {!reviews.length ? (
                <tr>
                  <td className="px-4 py-8 text-center text-muted-foreground" colSpan={8}>
                    暫無評價。
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}
