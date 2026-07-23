import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { LegalComplianceSubnav } from "@/components/admin/legal-compliance-subnav";
import { Button } from "@/components/ui/button";
import { ensurePolicyPagesAction } from "@/lib/admin/content-page-actions";
import { requireSuperAdmin } from "@/lib/auth/guards";
import {
  getAdminPolicyPages,
  policyPageKeys,
  policyTitleTranslations
} from "@/lib/content/policies";
import { routing } from "@/i18n/routing";

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(value);
}

export default async function LegalCompliancePage({
  searchParams
}: {
  searchParams: Promise<{ repaired?: string; pages?: string; translations?: string; error?: string }>;
}) {
  await requireSuperAdmin("/admin/content/legal");
  const [query, pages] = await Promise.all([searchParams, getAdminPolicyPages()]);
  const pagesByKey = new Map(pages.map((page) => [page.key, page]));
  const published = pages.filter((page) => page.status === "published").length;
  const drafts = pages.filter((page) => page.status === "draft").length;
  const languageComplete = pages.filter((page) => routing.locales.every((locale) => {
    const translation = page.translations.find((item) => item.locale === locale);
    return Boolean(translation?.title.trim() && translation.content.trim());
  })).length;

  return (
    <AdminShell
      title="法律与合规"
      description="统一管理隐私政策、Cookie 政策、服务条款、运输、退款与支付政策，以及 Cookie 同意规则。"
      callbackUrl="/admin/content/legal"
    >
      <div className="space-y-6">
        <LegalComplianceSubnav />
        {query.repaired ? (
          <AdminToast
            type="success"
            message={`补齐完成：新增 ${query.pages ?? "0"} 个页面、${query.translations ?? "0"} 条翻译。现有内容和 SEO 未被覆盖。`}
            clearQueryParams={["repaired", "pages", "translations"]}
          />
        ) : null}
        {query.error ? (
          <AdminToast type="error" message="补齐政策页面失败，请稍后重试。" clearQueryParams={["error"]} />
        ) : null}

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ["政策页面总数", pages.length],
            ["已发布", published],
            ["草稿", drafts],
            ["语言完整页面", languageComplete]
          ].map(([label, value]) => (
            <div key={label} className="rounded-lg border bg-card p-4">
              <p className="text-sm text-muted-foreground">{label}</p>
              <p className="mt-2 text-2xl font-semibold">{value}</p>
            </div>
          ))}
        </section>

        <section className="space-y-3 rounded-lg border bg-card p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold">政策页面</h2>
              <p className="text-sm text-muted-foreground">
                六个固定政策页使用统一的 ContentPage 数据源。固定 Key 与 Slug 不可修改，也不能从此处删除。
              </p>
              <p className="text-sm text-amber-700">默认模板仅用于初始内容，请根据实际业务和适用法律进行审核。</p>
            </div>
            <form action={ensurePolicyPagesAction}>
              <Button type="submit" variant="outline">补齐缺失政策页</Button>
            </form>
          </div>
        </section>

        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full min-w-[1040px] text-left text-sm">
            <thead className="bg-muted/50">
              <tr>
                {['页面名称', '固定 Key', '状态', '语言完成度', 'SEO 完成度', '更新时间', '操作'].map((label) => (
                  <th key={label} className="px-3 py-2 font-medium">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {policyPageKeys.map((key) => {
                const page = pagesByKey.get(key);
                const languageCount = routing.locales.filter((locale) => {
                  const translation = page?.translations.find((item) => item.locale === locale);
                  return Boolean(translation?.title.trim() && translation.content.trim());
                }).length;
                const seoCount = routing.locales.filter((locale) => {
                  const translation = page?.translations.find((item) => item.locale === locale);
                  return Boolean(translation?.seoTitle?.trim() && translation.metaDescription?.trim());
                }).length;

                return (
                  <tr key={key} className="border-t">
                    <td className="px-3 py-3 font-medium">{policyTitleTranslations[key].zh}</td>
                    <td className="px-3 py-3 font-mono text-xs text-muted-foreground">{key}</td>
                    <td className="px-3 py-3">
                      <span className={page?.status === "published" ? "text-emerald-700" : "text-amber-700"}>
                        {!page ? "缺失" : page.status === "published" ? "已发布" : "草稿"}
                      </span>
                    </td>
                    <td className="px-3 py-3">{languageCount}/{routing.locales.length}</td>
                    <td className="px-3 py-3">{seoCount}/{routing.locales.length}</td>
                    <td className="px-3 py-3">{page ? formatDate(page.updatedAt) : "-"}</td>
                    <td className="px-3 py-3">
                      <div className="flex flex-nowrap items-center gap-2 whitespace-nowrap">
                        {page ? <Button asChild size="sm" variant="outline"><Link href={`/admin/content/policies/${key}/edit`}>编辑</Link></Button> : null}
                        {page?.status === "published" ? <Button asChild size="sm" variant="ghost"><Link href={`/${key}`} target="_blank">查看前台</Link></Button> : null}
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
