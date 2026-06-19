import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";
import { ensurePolicyPagesAction } from "@/lib/admin/content-page-actions";
import { getAdminPolicyPages, isPolicyPageKey } from "@/lib/content/policies";

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("zh-TW", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(value);
}

const statusLabels: Record<string, string> = {
  published: "已发布",
  draft: "草稿"
};

export default async function AdminPolicyPagesPage({
  searchParams
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const params = await searchParams;
  const pages = await getAdminPolicyPages();

  return (
    <AdminShell title="政策页面" description="管理隐私政策、服务条款、运输政策、退款政策和支付政策。">
      <div className="space-y-5">
        {params.saved ? (
          <div className="rounded-md border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            政策页面已初始化。
          </div>
        ) : null}
        {params.error ? (
          <div className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            操作失败，请稍后再试。
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            政策页面固定为 5 个，不建议删除；可编辑内容、状态和多语言 SEO。
          </p>
          <form action={ensurePolicyPagesAction}>
            <Button type="submit" variant="outline">初始化默认政策页</Button>
          </form>
        </div>

        <div className="overflow-x-auto rounded-md border">
          <table className="min-w-[860px] w-full text-left text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="px-3 py-2 font-medium">页面名称</th>
                <th className="px-3 py-2 font-medium">Key</th>
                <th className="px-3 py-2 font-medium">状态</th>
                <th className="px-3 py-2 font-medium">更新时间</th>
                <th className="px-3 py-2 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {pages.map((page) => {
                const zh = page.translations.find((translation) => translation.locale === "zh");
                const en = page.translations.find((translation) => translation.locale === "en");
                const title = zh?.title || en?.title || page.key;
                const href = isPolicyPageKey(page.key) ? `/${page.key}` : "/";

                return (
                  <tr key={page.id} className="border-t">
                    <td className="px-3 py-3 font-medium">{title}</td>
                    <td className="px-3 py-3 font-mono text-xs text-muted-foreground">{page.key}</td>
                    <td className="px-3 py-3">
                      <span className={page.status === "published" ? "text-emerald-700" : "text-amber-700"}>
                        {statusLabels[page.status] ?? page.status}
                      </span>
                    </td>
                    <td className="px-3 py-3">{formatDate(page.updatedAt)}</td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-2">
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/admin/content/policies/${page.key}/edit`}>编辑</Link>
                        </Button>
                        <Button asChild size="sm" variant="ghost">
                          <Link href={href} target="_blank">查看前台</Link>
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}
