import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { EmailSubscriberStatusButton } from "@/components/admin/email-subscriber-status-button";
import { EmailSubscriptionSettingsForm } from "@/components/admin/email-subscription-settings-form";
import { Button } from "@/components/ui/button";
import { emailSubscriberWhere, getEmailSubscriberStats, subscriberStatuses } from "@/lib/admin/email-subscription";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { getEmailSubscriptionSettings } from "@/lib/settings/email-subscription-settings";

const statusLabels: Record<string, string> = { confirmed: "已订阅", unsubscribed: "已退订", pending: "待确认", bounced: "退信", complained: "投诉", blocked: "已拉黑" };
const pageSize = 25;
const date = (value: Date | null) => value ? new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium", timeStyle: "short" }).format(value) : "-";

export default async function EmailSubscriptionAdminPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; locale?: string; source?: string; page?: string }> }) {
  noStore();
  await requireSuperAdmin("/admin/marketing/email-subscription");
  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const where = emailSubscriberWhere(params);
  const [settings, stats, subscribers, count, sourceRows] = await Promise.all([
    getEmailSubscriptionSettings(), getEmailSubscriberStats(),
    prisma.emailSubscriber.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
    prisma.emailSubscriber.count({ where }), prisma.emailSubscriber.findMany({ distinct: ["source"], select: { source: true }, where: { source: { not: null } } })
  ]);
  const pages = Math.max(1, Math.ceil(count / pageSize));
  const query = new URLSearchParams(Object.entries(params).filter(([, value]) => Boolean(value)) as [string, string][]);
  query.delete("page");
  const pageHref = (value: number) => `/admin/marketing/email-subscription?${new URLSearchParams([...query.entries(), ["page", String(value)]]).toString()}`;

  return <AdminShell title="邮件订阅" description="管理订阅入口、订阅者状态与数据导出。" callbackUrl="/admin/marketing/email-subscription"><div className="space-y-8">
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{[["总订阅数", stats.total], ["已订阅", stats.confirmed], ["已退订", stats.unsubscribed], ["今日新增", stats.today], ["本月新增", stats.month]].map(([label, value]) => <div key={label} className="rounded-xl border bg-card p-5"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-3xl font-semibold">{value}</p></div>)}</div>
    <section className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">订阅者</h2><Button asChild variant="outline"><a href={`/admin/marketing/email-subscription/export?${query.toString()}`}>导出 CSV</a></Button></div>
      <form className="grid gap-2 rounded-xl border bg-card p-4 sm:grid-cols-2 xl:grid-cols-5"><input name="q" defaultValue={params.q} placeholder="搜索邮箱" className="h-10 rounded-md border bg-background px-3" /><select name="status" defaultValue={params.status ?? ""} className="h-10 rounded-md border bg-background px-3"><option value="">全部状态</option>{subscriberStatuses.map((value) => <option key={value} value={value}>{statusLabels[value]}</option>)}</select><select name="locale" defaultValue={params.locale ?? ""} className="h-10 rounded-md border bg-background px-3"><option value="">全部语言</option>{["zh", "en", "es", "fr", "ru", "ar"].map((value) => <option key={value}>{value}</option>)}</select><select name="source" defaultValue={params.source ?? ""} className="h-10 rounded-md border bg-background px-3"><option value="">全部来源</option>{sourceRows.map(({ source }) => source ? <option key={source}>{source}</option> : null)}</select><Button type="submit">筛选</Button></form>
      <div className="overflow-x-auto rounded-xl border"><table className="min-w-[1150px] w-full text-left text-sm"><thead className="bg-muted/50"><tr>{["邮箱", "状态", "语言", "来源", "订阅时间", "确认时间", "退订时间", "最后发送", "操作"].map((label) => <th key={label} className="px-3 py-3 font-medium">{label}</th>)}</tr></thead><tbody>{subscribers.length ? subscribers.map((item) => <tr key={item.id} className="border-t"><td className="px-3 py-3 font-medium">{item.email}</td><td className="px-3 py-3"><span className="rounded-full bg-muted px-2 py-1 text-xs">{statusLabels[item.status] ?? item.status}</span></td><td className="px-3 py-3">{item.locale ?? "-"}</td><td className="px-3 py-3">{item.source ?? "-"}</td><td className="px-3 py-3">{date(item.createdAt)}</td><td className="px-3 py-3">{date(item.confirmedAt)}</td><td className="px-3 py-3">{date(item.unsubscribedAt)}</td><td className="px-3 py-3">{date(item.lastSentAt)}</td><td className="px-3 py-3">{item.status === "unsubscribed" ? <EmailSubscriberStatusButton id={item.id} status="confirmed" /> : <EmailSubscriberStatusButton id={item.id} status="unsubscribed" />}</td></tr>) : <tr><td colSpan={9} className="px-3 py-10 text-center text-muted-foreground">暂无订阅者</td></tr>}</tbody></table></div>
      <div className="flex items-center justify-between text-sm"><span>第 {page} / {pages} 页，共 {count} 条</span><div className="flex gap-2">{page > 1 ? <Button asChild size="sm" variant="outline"><Link href={pageHref(page - 1)}>上一页</Link></Button> : null}{page < pages ? <Button asChild size="sm" variant="outline"><Link href={pageHref(page + 1)}>下一页</Link></Button> : null}</div></div>
    </section>
    <EmailSubscriptionSettingsForm settings={settings} />
  </div></AdminShell>;
}
