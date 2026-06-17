import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { ConfirmSubmitButton } from "@/components/admin/confirm-submit-button";
import { Button } from "@/components/ui/button";
import { deleteFaqCategory, deleteFaqItem, saveFaqCategory } from "@/lib/admin/faq-actions";
import { getAdminFaqData } from "@/lib/faq";

function buildFaqQuery({
  categoryId,
  status,
  query
}: {
  categoryId?: string;
  status?: string;
  query?: string;
}) {
  const params = new URLSearchParams();
  if (categoryId && categoryId !== "all") params.set("category", categoryId);
  if (status && status !== "all") params.set("status", status);
  if (query?.trim()) params.set("q", query.trim());
  const value = params.toString();
  return value ? `?${value}` : "";
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("zh-TW", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(value);
}

export default async function AdminFaqsPage({
  searchParams
}: {
  searchParams: Promise<{ category?: string; status?: string; q?: string; saved?: string; deleted?: string; error?: string }>;
}) {
  const { category, status, q, saved, deleted, error } = await searchParams;
  const data = await getAdminFaqData({ categoryId: category, status, query: q });

  return (
    <AdminShell title="FAQ 管理" description="管理常見問題分類、排序、發布狀態與前台 FAQ 內容。">
      <div className="space-y-8">
        {saved ? (
          <div className="rounded-md border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            已保存。
          </div>
        ) : null}
        {deleted ? (
          <div className="rounded-md border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            已刪除。
          </div>
        ) : null}
        {error ? (
          <div className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            操作失敗，請檢查必填欄位或 slug 是否重複。
          </div>
        ) : null}

        <section className="space-y-4 rounded-md border bg-card p-4">
          <div>
            <h2 className="text-lg font-semibold">FAQ 分類</h2>
            <p className="mt-1 text-sm text-muted-foreground">可建立分類並控制前台是否顯示。</p>
          </div>
          <form action={saveFaqCategory} className="grid gap-3 lg:grid-cols-[1fr_1fr_120px_auto_auto]">
            <input name="name" placeholder="分類名稱" className="h-10 rounded-md border bg-background px-3 text-sm" required />
            <input name="slug" placeholder="slug，例如 shipping" className="h-10 rounded-md border bg-background px-3 text-sm" />
            <input name="sortOrder" type="number" defaultValue={0} className="h-10 rounded-md border bg-background px-3 text-sm" />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="isActive" defaultChecked className="h-4 w-4" />
              啟用
            </label>
            <Button type="submit">新增分類</Button>
            <textarea name="description" placeholder="分類描述（可選）" className="min-h-20 rounded-md border bg-background px-3 py-2 text-sm lg:col-span-5" />
          </form>
          {data.categories.length ? (
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-muted/40">
                  <tr>
                    <th className="px-3 py-2">分類</th>
                    <th className="px-3 py-2">Slug</th>
                    <th className="px-3 py-2">排序</th>
                    <th className="px-3 py-2">狀態</th>
                    <th className="px-3 py-2">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {data.categories.map((item) => (
                    <tr key={item.id} className="border-t">
                      <td className="px-3 py-2">
                        <input
                          form={`faq-category-${item.id}`}
                          name="name"
                          defaultValue={item.name}
                          className="h-9 w-full rounded-md border bg-background px-2"
                          required
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          form={`faq-category-${item.id}`}
                          name="slug"
                          defaultValue={item.slug}
                          className="h-9 w-full rounded-md border bg-background px-2 text-muted-foreground"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          form={`faq-category-${item.id}`}
                          name="sortOrder"
                          type="number"
                          defaultValue={item.sortOrder}
                          className="h-9 w-20 rounded-md border bg-background px-2"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <label className="flex items-center gap-2">
                          <input
                            form={`faq-category-${item.id}`}
                            type="checkbox"
                            name="isActive"
                            defaultChecked={item.isActive}
                            className="h-4 w-4"
                          />
                          啟用
                        </label>
                        <textarea
                          form={`faq-category-${item.id}`}
                          name="description"
                          defaultValue={item.description ?? ""}
                          placeholder="分類描述"
                          className="mt-2 min-h-16 w-full rounded-md border bg-background px-2 py-1 text-xs"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <form id={`faq-category-${item.id}`} action={saveFaqCategory} className="mb-2">
                          <input type="hidden" name="categoryId" value={item.id} />
                          <Button type="submit" size="sm" variant="outline">
                            保存
                          </Button>
                        </form>
                        <form action={deleteFaqCategory}>
                          <input type="hidden" name="id" value={item.id} />
                          <ConfirmSubmitButton message="確定刪除此 FAQ 分類嗎？分類下的 FAQ 會保留但取消分類。" variant="ghost">
                            刪除
                          </ConfirmSubmitButton>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>

        <section className="space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="text-xl font-semibold">FAQ 條目</h2>
              <p className="mt-1 text-sm text-muted-foreground">管理問題、答案、排序、發布狀態和 SEO 文案。</p>
            </div>
            <Button asChild>
              <Link href="/admin/faqs/new">新增 FAQ</Link>
            </Button>
          </div>

          <form action="/admin/faqs" className="grid gap-3 rounded-md border bg-card p-4 md:grid-cols-[220px_180px_minmax(0,1fr)_auto]">
            <label className="space-y-2 text-sm">
              <span className="font-medium">分類</span>
              <select name="category" defaultValue={data.selectedCategoryId} className="h-10 w-full rounded-md border bg-background px-3">
                <option value="all">全部分類</option>
                {data.categories.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">狀態</span>
              <select name="status" defaultValue={data.selectedStatus} className="h-10 w-full rounded-md border bg-background px-3">
                <option value="all">全部</option>
                <option value="published">已發布</option>
                <option value="draft">草稿</option>
              </select>
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">搜尋</span>
              <input name="q" defaultValue={data.query} placeholder="搜尋問題或答案" className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
            <div className="flex items-end gap-2">
              <Button type="submit">套用</Button>
              {(data.selectedCategoryId !== "all" || data.selectedStatus !== "all" || data.query) ? (
                <Button asChild type="button" variant="outline"><Link href="/admin/faqs">清除</Link></Button>
              ) : null}
            </div>
          </form>

          <div className="flex flex-wrap gap-2">
            {["all", "published", "draft"].map((value) => (
              <Button key={value} asChild size="sm" variant={data.selectedStatus === value ? "default" : "outline"}>
                <Link href={`/admin/faqs${buildFaqQuery({ categoryId: data.selectedCategoryId, status: value, query: data.query })}`}>
                  {value === "all" ? "全部" : value === "published" ? "已發布" : "草稿"}
                </Link>
              </Button>
            ))}
          </div>

          {data.items.length ? (
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead className="bg-muted/40">
                  <tr>
                    <th className="px-3 py-2">問題</th>
                    <th className="px-3 py-2">分類</th>
                    <th className="px-3 py-2">狀態</th>
                    <th className="px-3 py-2">排序</th>
                    <th className="px-3 py-2">更新時間</th>
                    <th className="px-3 py-2">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((item) => (
                    <tr key={item.id} className="border-t align-top">
                      <td className="px-3 py-3 font-medium">{item.question}</td>
                      <td className="px-3 py-3">{item.category?.name || "未分類"}</td>
                      <td className="px-3 py-3">{item.isPublished ? "已發布" : "草稿"}</td>
                      <td className="px-3 py-3">{item.sortOrder}</td>
                      <td className="px-3 py-3 text-muted-foreground">{formatDate(item.updatedAt)}</td>
                      <td className="px-3 py-3">
                        <div className="flex gap-2">
                          <Button asChild size="sm" variant="outline"><Link href={`/admin/faqs/${item.id}`}>編輯</Link></Button>
                          <form action={deleteFaqItem}>
                            <input type="hidden" name="id" value={item.id} />
                            <ConfirmSubmitButton message="確定刪除此 FAQ 嗎？" variant="ghost">刪除</ConfirmSubmitButton>
                          </form>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="rounded-md border p-5 text-sm text-muted-foreground">暫無符合條件的 FAQ。</p>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
