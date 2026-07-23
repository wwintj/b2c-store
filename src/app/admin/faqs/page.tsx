import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { FaqItemsManager } from "@/components/admin/faq-items-manager";
import { FaqSubnav } from "@/components/admin/faq-subnav";
import { Button } from "@/components/ui/button";
import { requireSuperAdmin } from "@/lib/auth/guards";
import {
  resolveFaqCategoryLocale,
  resolveFaqItemLocale
} from "@/lib/faq-localization";
import { getAdminFaqData } from "@/lib/faq";

type SearchParams = {
  category?: string;
  status?: string;
  completeness?: string;
  q?: string;
  page?: string;
  pageSize?: string;
};

function queryString(params: SearchParams, updates: Partial<SearchParams>) {
  const next = new URLSearchParams();
  const values = { ...params, ...updates };
  for (const [key, value] of Object.entries(values)) {
    if (value && value !== "all" && !(key === "page" && value === "1")) next.set(key, value);
  }
  const query = next.toString();
  return query ? `?${query}` : "";
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("zh-CN", {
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
  searchParams: Promise<SearchParams>;
}) {
  await requireSuperAdmin("/admin/faqs");
  const params = await searchParams;
  const data = await getAdminFaqData({
    categoryId: params.category,
    status: params.status,
    completeness: params.completeness,
    query: params.q,
    page: Number(params.page || 1),
    pageSize: Number(params.pageSize || 20)
  });
  const rows = data.items.map((item) => ({
    id: item.id,
    question: resolveFaqItemLocale(item, "zh").question || "无可用内容",
    categoryName: item.category
      ? resolveFaqCategoryLocale(item.category, "zh").name || item.category.name
      : "未分类",
    isPublished: item.isPublished,
    completeCount: item.translationStatus.completeCount,
    completeness: item.translationStatus.status,
    sortOrder: item.sortOrder,
    updatedAt: formatDate(item.updatedAt)
  }));

  return (
    <AdminShell
      title="FAQ 条目"
      description="集中管理六语言问题与答案、发布状态、翻译完整度和排序。"
      callbackUrl="/admin/faqs"
      actions={<Button asChild><Link href="/admin/faqs/new">新增 FAQ</Link></Button>}
    >
      <div className="space-y-6">
        <FaqSubnav active="items" />

        <form action="/admin/faqs" className="grid gap-4 rounded-xl border bg-card p-5 lg:grid-cols-5">
          <label className="space-y-2 text-sm">
            <span className="font-medium">分类</span>
            <select name="category" defaultValue={data.selectedCategoryId} className="h-10 w-full rounded-md border bg-background px-3">
              <option value="all">全部分类</option>
              <option value="uncategorized">未分类</option>
              {data.categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {resolveFaqCategoryLocale(category, "zh").name || category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">状态</span>
            <select name="status" defaultValue={data.selectedStatus} className="h-10 w-full rounded-md border bg-background px-3">
              <option value="all">全部状态</option>
              <option value="published">已发布</option>
              <option value="draft">草稿</option>
            </select>
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">翻译完整度</span>
            <select name="completeness" defaultValue={data.selectedCompleteness} className="h-10 w-full rounded-md border bg-background px-3">
              <option value="all">全部</option>
              <option value="complete">六语言完整</option>
              <option value="partial">部分语言</option>
              <option value="legacy">仅 legacy</option>
              <option value="empty">无可用内容</option>
            </select>
          </label>
          <label className="space-y-2 text-sm lg:col-span-2">
            <span className="font-medium">搜索</span>
            <input name="q" defaultValue={data.query} placeholder="搜索六语言问题、答案或旧内容" className="h-10 w-full rounded-md border bg-background px-3" />
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">每页</span>
            <select name="pageSize" defaultValue={String(data.pageSize)} className="h-10 w-full rounded-md border bg-background px-3">
              <option value="20">20 条</option>
              <option value="50">50 条</option>
            </select>
          </label>
          <div className="flex items-end gap-2 lg:col-span-4">
            <Button type="submit">应用筛选</Button>
            <Button asChild type="button" variant="outline"><Link href="/admin/faqs">清除</Link></Button>
          </div>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
          <span>共 {data.total} 条，当前第 {data.page}/{data.totalPages} 页</span>
          <span>排序：数字升序，其次按最近更新</span>
        </div>

        <FaqItemsManager rows={rows} />

        {data.totalPages > 1 ? (
          <nav className="flex flex-wrap items-center justify-center gap-2" aria-label="FAQ 分页">
            <Button asChild size="sm" variant="outline" aria-disabled={data.page <= 1}>
              <Link href={`/admin/faqs${queryString(params, { page: String(Math.max(1, data.page - 1)) })}`}>上一页</Link>
            </Button>
            {Array.from({ length: data.totalPages }, (_, index) => index + 1)
              .filter((page) => page === 1 || page === data.totalPages || Math.abs(page - data.page) <= 2)
              .map((page) => (
                <Button key={page} asChild size="sm" variant={page === data.page ? "default" : "outline"}>
                  <Link href={`/admin/faqs${queryString(params, { page: String(page) })}`}>{page}</Link>
                </Button>
              ))}
            <Button asChild size="sm" variant="outline" aria-disabled={data.page >= data.totalPages}>
              <Link href={`/admin/faqs${queryString(params, { page: String(Math.min(data.totalPages, data.page + 1)) })}`}>下一页</Link>
            </Button>
          </nav>
        ) : null}
      </div>
    </AdminShell>
  );
}
