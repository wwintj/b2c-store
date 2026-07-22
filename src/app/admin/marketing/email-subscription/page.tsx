import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { EmailSubscriberStatusButton } from "@/components/admin/email-subscriber-status-button";
import { EmailSubscriptionSettingsForm } from "@/components/admin/email-subscription-settings-form";
import { EmailSubscriptionSubnav, type EmailSubscriptionView } from "@/components/admin/email-subscription-subnav";
import { Button } from "@/components/ui/button";
import { emailSubscriberWhere, getEmailSubscriptionWorkspaceStats, subscriberStatuses } from "@/lib/admin/email-subscription";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { getAiLocalizationSettings, toPublicAiLocalizationSettings } from "@/lib/settings/ai-localization-settings";
import { getEmailSubscriptionSettings } from "@/lib/settings/email-subscription-settings";

const statusLabels: Record<string, string> = { confirmed: "已订阅", unsubscribed: "已退订", pending: "待确认", bounced: "退信", complained: "投诉", blocked: "已拉黑" };
const localeLabels: Record<string, string> = { zh: "中文", en: "English", es: "Español", fr: "Français", ru: "Русский", ar: "العربية" };
const footerModeLabels = { banner: "Footer 顶部横幅", compact: "Footer 第一列下方", column: "Footer 独立栏目" } as const;
const pageSize = 25;
const date = (value: Date | null) => value ? new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium", timeStyle: "short" }).format(value) : "-";

type PageParams = { view?: string; q?: string; status?: string; locale?: string; source?: string; page?: string };

function parseView(value: string | undefined): EmailSubscriptionView {
  return value === "subscribers" || value === "settings" ? value : "overview";
}

function SubscriberStatusAction({ id, status }: { id: string; status: string }) {
  return status === "unsubscribed"
    ? <EmailSubscriberStatusButton id={id} status="confirmed" />
    : <EmailSubscriberStatusButton id={id} status="unsubscribed" />;
}

async function OverviewWorkspace() {
  const [stats, settings] = await Promise.all([
    getEmailSubscriptionWorkspaceStats(),
    getEmailSubscriptionSettings()
  ]);
  const cards = [
    ["总订阅数", stats.total], ["已订阅", stats.confirmed], ["待确认", stats.pending], ["已退订", stats.unsubscribed],
    ["风险状态", stats.risk], ["今日新增", stats.today], ["本月新增", stats.month]
  ] as const;
  const statuses = [
    ["总开关", settings.enabled], ["首页订阅框", settings.showOnHome], ["Footer 订阅框", settings.showOnFooter], ["Blog 文章订阅框", settings.showOnBlogPost]
  ] as const;

  return <div className="space-y-5">
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-7">{cards.map(([label, value]) => <div key={label} className="rounded-lg border bg-card p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-xl font-semibold tabular-nums">{value}</p></div>)}</div>
    <section className="space-y-4 rounded-xl border bg-card p-5">
      <div><h2 className="text-lg font-semibold">订阅功能状态</h2><p className="mt-1 text-sm text-muted-foreground">快速确认订阅入口与邮件确认策略。</p></div>
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {statuses.map(([label, enabled]) => <div key={label} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"><dt>{label}</dt><dd className={enabled ? "font-medium text-emerald-700" : "text-muted-foreground"}>{enabled ? "已启用" : "已关闭"}</dd></div>)}
        <div className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"><dt>Footer 显示方式</dt><dd className="font-medium">{footerModeLabels[settings.footerDisplayMode]}</dd></div>
        <div className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"><dt>邮件确认</dt><dd className={settings.requireDoubleOptIn ? "font-medium text-amber-700" : "text-muted-foreground"}>{settings.requireDoubleOptIn ? "尚未完整接入" : "未启用"}</dd></div>
      </dl>
      {settings.requireDoubleOptIn ? <div className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">邮件确认已开启，但确认邮件发送尚未完整接入，新订阅者可能停留在“待确认”状态。</div> : null}
    </section>
    <section className="flex flex-wrap gap-3 rounded-xl border bg-card p-4">
      <Button asChild><Link href="/admin/marketing/email-subscription?view=subscribers">管理订阅者</Link></Button>
      <Button asChild variant="outline"><Link href="/admin/marketing/email-subscription?view=settings">编辑订阅设置</Link></Button>
      <Button asChild variant="outline"><a href="/" target="_blank" rel="noopener noreferrer">打开前台首页</a></Button>
    </section>
  </div>;
}

async function SubscribersWorkspace({ params }: { params: PageParams }) {
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const filters = { q: params.q, status: params.status, locale: params.locale, source: params.source };
  const where = emailSubscriberWhere(filters);
  const [subscribers, count, sourceRows] = await Promise.all([
    prisma.emailSubscriber.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
    prisma.emailSubscriber.count({ where }),
    prisma.emailSubscriber.findMany({ distinct: ["source"], select: { source: true }, where: { source: { not: null } } })
  ]);
  const pages = Math.max(1, Math.ceil(count / pageSize));
  const filterEntries = Object.entries(filters).filter((entry): entry is [string, string] => Boolean(entry[1]));
  const exportQuery = new URLSearchParams(filterEntries);
  const pageHref = (value: number) => {
    const query = new URLSearchParams(filterEntries);
    query.set("view", "subscribers");
    query.set("page", String(value));
    return `/admin/marketing/email-subscription?${query.toString()}`;
  };
  const hasFilters = filterEntries.length > 0;

  return <section className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">订阅者管理</h2><p className="mt-1 text-sm text-muted-foreground">筛选、导出并维护订阅状态。</p></div><Button asChild variant="outline"><a href={`/admin/marketing/email-subscription/export?${exportQuery.toString()}`}>导出 CSV</a></Button></div>
    <form className="grid gap-2 rounded-xl border bg-card p-4 sm:grid-cols-2 xl:grid-cols-[minmax(180px,1fr)_160px_160px_180px_auto_auto]">
      <input type="hidden" name="view" value="subscribers" />
      <input name="q" defaultValue={params.q} placeholder="搜索邮箱" className="h-10 min-w-0 rounded-md border bg-background px-3" />
      <select name="status" defaultValue={params.status ?? ""} className="h-10 min-w-0 rounded-md border bg-background px-3"><option value="">全部状态</option>{subscriberStatuses.map((value) => <option key={value} value={value}>{statusLabels[value]}</option>)}</select>
      <select name="locale" defaultValue={params.locale ?? ""} className="h-10 min-w-0 rounded-md border bg-background px-3"><option value="">全部语言</option>{Object.entries(localeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
      <select name="source" defaultValue={params.source ?? ""} className="h-10 min-w-0 rounded-md border bg-background px-3"><option value="">全部来源</option>{sourceRows.map(({ source }) => source ? <option key={source} value={source}>{source}</option> : null)}</select>
      <Button type="submit">筛选</Button>
      <Button asChild type="button" variant="outline"><Link href="/admin/marketing/email-subscription?view=subscribers">清除筛选</Link></Button>
    </form>

    <div className="space-y-3 md:hidden">{subscribers.length ? subscribers.map((item) => <article key={item.id} className="space-y-3 rounded-xl border bg-card p-4 text-sm">
      <div className="flex items-start justify-between gap-3"><p className="min-w-0 break-all font-medium">{item.email}</p><span className="shrink-0 rounded-full bg-muted px-2 py-1 text-xs">{statusLabels[item.status] ?? item.status}</span></div>
      <dl className="grid grid-cols-[96px_minmax(0,1fr)] gap-x-3 gap-y-2 text-xs"><dt className="text-muted-foreground">语言</dt><dd>{localeLabels[item.locale ?? ""] ?? "-"}</dd><dt className="text-muted-foreground">来源</dt><dd className="break-words">{item.source ?? "-"}</dd><dt className="text-muted-foreground">订阅时间</dt><dd>{date(item.createdAt)}</dd><dt className="text-muted-foreground">确认 / 退订</dt><dd>{item.confirmedAt ? date(item.confirmedAt) : date(item.unsubscribedAt)}</dd><dt className="text-muted-foreground">最后发送</dt><dd>{date(item.lastSentAt)}</dd></dl>
      <div className="border-t pt-3"><SubscriberStatusAction id={item.id} status={item.status} /></div>
    </article>) : <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">暂无符合当前筛选条件的订阅者。{hasFilters ? <div className="mt-3"><Link className="font-medium text-primary hover:underline" href="/admin/marketing/email-subscription?view=subscribers">清除筛选</Link></div> : null}</div>}</div>

    <div className="hidden overflow-x-auto rounded-xl border md:block"><table className="w-full min-w-[1050px] text-left text-sm"><thead className="bg-muted/50"><tr>{["邮箱", "状态", "语言", "来源", "订阅时间", "确认时间", "退订时间", "最后发送", "操作"].map((label) => <th key={label} className="px-3 py-2.5 font-medium">{label}</th>)}</tr></thead><tbody>{subscribers.length ? subscribers.map((item) => <tr key={item.id} className="border-t"><td className="max-w-[240px] break-all px-3 py-2.5 font-medium">{item.email}</td><td className="px-3 py-2.5"><span className="rounded-full bg-muted px-2 py-1 text-xs">{statusLabels[item.status] ?? item.status}</span></td><td className="px-3 py-2.5">{localeLabels[item.locale ?? ""] ?? "-"}</td><td className="max-w-[150px] truncate px-3 py-2.5">{item.source ?? "-"}</td><td className="px-3 py-2.5 text-xs">{date(item.createdAt)}</td><td className="px-3 py-2.5 text-xs">{date(item.confirmedAt)}</td><td className="px-3 py-2.5 text-xs">{date(item.unsubscribedAt)}</td><td className="px-3 py-2.5 text-xs">{date(item.lastSentAt)}</td><td className="px-3 py-2.5"><SubscriberStatusAction id={item.id} status={item.status} /></td></tr>) : <tr><td colSpan={9} className="px-3 py-10 text-center text-muted-foreground">暂无符合当前筛选条件的订阅者。{hasFilters ? <Link className="ml-2 font-medium text-primary hover:underline" href="/admin/marketing/email-subscription?view=subscribers">清除筛选</Link> : null}</td></tr>}</tbody></table></div>
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm"><span>第 {page} / {pages} 页，共 {count} 条</span><div className="flex gap-2">{page > 1 ? <Button asChild size="sm" variant="outline"><Link href={pageHref(page - 1)}>上一页</Link></Button> : null}{page < pages ? <Button asChild size="sm" variant="outline"><Link href={pageHref(page + 1)}>下一页</Link></Button> : null}</div></div>
  </section>;
}

async function SettingsWorkspace() {
  const [settings, aiSettings] = await Promise.all([getEmailSubscriptionSettings(), getAiLocalizationSettings()]);
  return <EmailSubscriptionSettingsForm settings={settings} aiSettings={toPublicAiLocalizationSettings(aiSettings)} />;
}

export default async function EmailSubscriptionAdminPage({ searchParams }: { searchParams: Promise<PageParams> }) {
  noStore();
  await requireSuperAdmin("/admin/marketing/email-subscription");
  const params = await searchParams;
  const view = parseView(params.view);

  return <AdminShell title="邮件订阅" description="查看订阅健康状态、管理订阅者并维护六语言订阅文案。" callbackUrl="/admin/marketing/email-subscription">
    <div className="space-y-5">
      <EmailSubscriptionSubnav currentView={view} />
      {view === "overview" ? <OverviewWorkspace /> : view === "subscribers" ? <SubscribersWorkspace params={params} /> : <SettingsWorkspace />}
    </div>
  </AdminShell>;
}
