import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";
import {
  deleteProduct,
  saveProduct,
  toggleProductStatus
} from "@/lib/admin/catalog-actions";
import { formatPrice } from "@/lib/catalog";
import { prisma } from "@/lib/prisma";

const errorMessages: Record<string, string> = {
  missing_required_fields: "请填写商品标题、slug 和商品类型。",
  slug_exists: "slug 已存在，请换一个。"
};

function readTranslation<T extends { locale: string; name: string; shortDescription?: string | null; description?: string | null }>(items: T[]) {
  return items.find((item) => item.locale === "en") ?? items[0];
}

function readSortOrder(metadata: unknown) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return 0;
  }

  const value = (metadata as Record<string, unknown>).sortOrder;
  return Number.isFinite(Number(value)) ? Number(value) : 0;
}

function centsToAmount(cents: bigint) {
  return (Number(cents) / 100).toFixed(2);
}

export default async function AdminProductsPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  noStore();

  const { error } = await searchParams;
  const [products, categories] = await Promise.all([
    prisma.product.findMany({
      include: {
        translations: true,
        images: {
          orderBy: {
            sortOrder: "asc"
          },
          take: 1
        },
        category: {
          include: {
            translations: true
          }
        }
      },
      orderBy: {
        createdAt: "desc"
      }
    }),
    prisma.category.findMany({
      where: {
        isActive: true
      },
      include: {
        translations: true
      },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }]
    })
  ]);

  return (
    <AdminShell title="商品管理" description="管理商品基础信息、价格、分类和上架状态。">
      <div className="space-y-8">
        {error ? (
          <div className="rounded-md border bg-muted p-3 text-sm text-muted-foreground">
            {errorMessages[error] ?? "操作失败，请稍后再试。"}
          </div>
        ) : null}

        <section className="rounded-md border bg-card p-5">
          <h2 className="text-lg font-semibold">新增商品</h2>
          <ProductFields categories={categories} />
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-semibold">商品列表</h2>
          {products.length === 0 ? (
            <p className="rounded-md border p-5 text-sm text-muted-foreground">暂无记录</p>
          ) : (
            <div className="overflow-x-auto rounded-md border">
              <table className="min-w-[1160px] w-full text-left text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="px-3 py-2 font-medium">商品标题</th>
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
                        <td className="space-y-3 px-3 py-3">
                          <details>
                            <summary className="cursor-pointer text-primary">编辑商品</summary>
                            <ProductFields
                              product={{
                                id: product.id,
                                title: translation?.name ?? "",
                                slug: product.slug,
                                productType: product.type,
                                categoryId: product.categoryId ?? "",
                                basePrice: centsToAmount(product.basePriceCents),
                                currency: product.currency,
                                shortDescription: translation?.shortDescription ?? "",
                                description: translation?.description ?? "",
                                status: product.status,
                                imageUrl: product.images[0]?.url ?? "",
                                sortOrder: readSortOrder(product.metadata)
                              }}
                              categories={categories}
                            />
                          </details>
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
        </section>
      </div>
    </AdminShell>
  );
}

function ProductFields({
  product,
  categories
}: {
  product?: {
    id: string;
    title: string;
    slug: string;
    productType: string;
    categoryId: string;
    basePrice: string;
    currency: string;
    shortDescription: string;
    description: string;
    status: string;
    imageUrl: string;
    sortOrder: number;
  };
  categories: Array<{
    id: string;
    slug: string;
    translations: Array<{ locale: string; name: string }>;
  }>;
}) {
  return (
    <form action={saveProduct} className="mt-4 grid gap-4 md:grid-cols-2">
      {product ? <input type="hidden" name="id" value={product.id} /> : null}
      <input name="title" defaultValue={product?.title ?? ""} placeholder="商品标题" className="h-10 rounded-md border bg-background px-3" required />
      <input name="slug" defaultValue={product?.slug ?? ""} placeholder="slug" className="h-10 rounded-md border bg-background px-3" required />
      <select name="productType" defaultValue={product?.productType ?? "PHYSICAL"} className="h-10 rounded-md border bg-background px-3">
        <option value="PHYSICAL">physical</option>
        <option value="DIGITAL">digital</option>
        <option value="SERVICE">service</option>
      </select>
      <select name="categoryId" defaultValue={product?.categoryId ?? ""} className="h-10 rounded-md border bg-background px-3">
        <option value="">未分类</option>
        {categories.map((category) => (
          <option key={category.id} value={category.id}>
            {readTranslation(category.translations)?.name ?? category.slug}
          </option>
        ))}
      </select>
      <input name="basePrice" type="number" step="0.01" min="0" defaultValue={product?.basePrice ?? "0.00"} placeholder="价格" className="h-10 rounded-md border bg-background px-3" />
      <input name="currency" defaultValue={product?.currency ?? "USD"} placeholder="货币" className="h-10 rounded-md border bg-background px-3" />
      <input name="imageUrl" defaultValue={product?.imageUrl ?? ""} placeholder="图片 URL（可选）" className="h-10 rounded-md border bg-background px-3 md:col-span-2" />
      <input name="sortOrder" type="number" defaultValue={product?.sortOrder ?? 0} placeholder="排序" className="h-10 rounded-md border bg-background px-3" />
      <select name="status" defaultValue={product?.status ?? "DRAFT"} className="h-10 rounded-md border bg-background px-3">
        <option value="DRAFT">草稿</option>
        <option value="ACTIVE">上架</option>
        <option value="ARCHIVED">归档</option>
      </select>
      <textarea name="shortDescription" defaultValue={product?.shortDescription ?? ""} placeholder="简介" className="min-h-20 rounded-md border bg-background px-3 py-2 md:col-span-2" />
      <textarea name="description" defaultValue={product?.description ?? ""} placeholder="详情描述" className="min-h-28 rounded-md border bg-background px-3 py-2 md:col-span-2" />
      <div className="md:col-span-2">
        <Button type="submit">保存</Button>
      </div>
    </form>
  );
}
