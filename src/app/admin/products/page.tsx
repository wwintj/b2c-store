import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";
import { deleteProduct, toggleProductStatus } from "@/lib/admin/catalog-actions";
import { formatPrice } from "@/lib/catalog";
import { prisma } from "@/lib/prisma";

const errorMessages: Record<string, string> = {
  missing_required_fields: "请填写必填字段。",
  slug_exists: "slug 已存在，请换一个。",
  unsupported_file_type: "上传文件类型不支持。",
  file_too_large: "上传文件超过大小限制。"
};

function readTranslation<T extends { locale: string; name: string }>(items: T[]) {
  return items.find((item) => item.locale === "en") ?? items[0];
}

export default async function AdminProductsPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  noStore();

  const { error } = await searchParams;
  const products = await prisma.product.findMany({
    include: {
      translations: true,
      category: {
        include: {
          translations: true
        }
      }
    },
    orderBy: {
      createdAt: "desc"
    }
  });

  return (
    <AdminShell title="产品列表" description="管理产品基础信息、价格、分类和上架状态。">
      <div className="space-y-5">
        <div className="flex justify-end">
          <Button asChild>
            <Link href="/admin/products/new">添加新产品</Link>
          </Button>
        </div>
        {error ? (
          <div className="rounded-md border bg-muted p-3 text-sm text-muted-foreground">
            {errorMessages[error] ?? "操作失败，请稍后再试。"}
          </div>
        ) : null}
        {products.length === 0 ? (
          <p className="rounded-md border p-5 text-sm text-muted-foreground">暂无记录</p>
        ) : (
          <div className="overflow-x-auto rounded-md border">
            <table className="min-w-[1060px] w-full text-left text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-3 py-2 font-medium">产品标题</th>
                  <th className="px-3 py-2 font-medium">slug</th>
                  <th className="px-3 py-2 font-medium">类型</th>
                  <th className="px-3 py-2 font-medium">分类</th>
                  <th className="px-3 py-2 font-medium">价格</th>
                  <th className="px-3 py-2 font-medium">状态</th>
                  <th className="px-3 py-2 font-medium">创建时间</th>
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
                      <td className="px-3 py-3">{product.type.toLowerCase()}</td>
                      <td className="px-3 py-3">{categoryTranslation?.name ?? "-"}</td>
                      <td className="px-3 py-3">{formatPrice(product.basePriceCents, product.currency)}</td>
                      <td className="px-3 py-3">{product.status === "ACTIVE" ? "上架" : product.status === "DRAFT" ? "草稿" : "归档"}</td>
                      <td className="px-3 py-3">{product.createdAt.toLocaleString("zh-CN")}</td>
                      <td className="space-y-2 px-3 py-3">
                        <Button asChild variant="outline" size="sm">
                          <Link href={`/admin/products/${product.id}/edit`}>编辑</Link>
                        </Button>
                        <div className="flex flex-wrap gap-2">
                          <form action={toggleProductStatus}>
                            <input type="hidden" name="id" value={product.id} />
                            <input type="hidden" name="status" value={product.status === "ACTIVE" ? "DRAFT" : "ACTIVE"} />
                            <Button type="submit" variant="outline" size="sm">
                              {product.status === "ACTIVE" ? "下架" : "上架"}
                            </Button>
                          </form>
                          <form action={deleteProduct}>
                            <input type="hidden" name="id" value={product.id} />
                            <Button type="submit" variant="destructive" size="sm">删除</Button>
                          </form>
                        </div>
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
