import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { ConfirmSubmitButton } from "@/components/admin/confirm-submit-button";
import { Button } from "@/components/ui/button";
import { restoreProduct } from "@/lib/admin/catalog-actions";
import { prisma } from "@/lib/prisma";

const savedMessages: Record<string, string> = {
  product_restored: "產品已恢復。"
};

const errorMessages: Record<string, string> = {
  missing_required_fields: "找不到指定產品。",
  product_restore_failed: "產品恢復失敗，請稍後再試。"
};

function readTranslation<T extends { locale: string; name: string }>(items: T[]) {
  return items.find((item) => item.locale === "en") ?? items[0];
}

function statusLabel(status: string) {
  if (status === "ACTIVE") return "上架";
  if (status === "DRAFT") return "草稿";
  return "封存";
}

export default async function DeletedProductsPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  noStore();

  const { error, saved } = await searchParams;
  const products = await prisma.product.findMany({
    where: {
      deletedAt: {
        not: null
      }
    },
    include: {
      translations: true,
      category: {
        include: {
          translations: true
        }
      }
    },
    orderBy: {
      deletedAt: "desc"
    }
  });
  const deletedByIds = products
    .map((product) => product.deletedById)
    .filter((id): id is string => Boolean(id));
  const deletedByUsers = deletedByIds.length
    ? await prisma.user.findMany({
        where: {
          id: {
            in: Array.from(new Set(deletedByIds))
          }
        },
        select: {
          id: true,
          email: true,
          name: true
        }
      })
    : [];
  const deletedByName = new Map(
    deletedByUsers.map((user) => [user.id, user.name || user.email || user.id])
  );

  return (
    <AdminShell title="已刪除產品" description="查看已移入回收列表的產品，並按需恢復。">
      <div className="space-y-5">
        <div className="flex justify-end">
          <Button asChild variant="outline">
            <Link href="/admin/products">返回全部產品</Link>
          </Button>
        </div>
        <AdminToast
          type={error ? "error" : "success"}
          message={
            error
              ? errorMessages[error] ?? "操作失敗，請稍後再試。"
              : saved
                ? savedMessages[saved]
                : undefined
          }
        />
        {products.length === 0 ? (
          <p className="rounded-md border p-5 text-sm text-muted-foreground">暫無已刪除產品</p>
        ) : (
          <div className="overflow-x-auto rounded-md border">
            <table className="min-w-[980px] w-full text-left text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-3 py-2 font-medium">產品名稱</th>
                  <th className="px-3 py-2 font-medium">slug</th>
                  <th className="px-3 py-2 font-medium">分類</th>
                  <th className="px-3 py-2 font-medium">原狀態</th>
                  <th className="px-3 py-2 font-medium">刪除時間</th>
                  <th className="px-3 py-2 font-medium">刪除管理員</th>
                  <th className="px-3 py-2 font-medium">操作</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => {
                  const translation = readTranslation(product.translations);
                  const categoryTranslation = product.category
                    ? readTranslation(product.category.translations)
                    : null;

                  return (
                    <tr key={product.id} className="border-t align-top">
                      <td className="px-3 py-3">{translation?.name ?? product.slug}</td>
                      <td className="px-3 py-3">{product.slug}</td>
                      <td className="px-3 py-3">{categoryTranslation?.name ?? "-"}</td>
                      <td className="px-3 py-3">{statusLabel(product.status)}</td>
                      <td className="px-3 py-3">{product.deletedAt?.toLocaleString("zh-TW") ?? "-"}</td>
                      <td className="px-3 py-3">
                        {product.deletedById ? deletedByName.get(product.deletedById) ?? product.deletedById : "-"}
                      </td>
                      <td className="px-3 py-3">
                        <form action={restoreProduct}>
                          <input type="hidden" name="id" value={product.id} />
                          <ConfirmSubmitButton
                            message="恢復後，如果該產品狀態為已發布/啟用，將重新顯示到前台。"
                            variant="outline"
                          >
                            恢復產品
                          </ConfirmSubmitButton>
                        </form>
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
