import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { AdminShell } from "@/components/admin-shell";
import { ContactMessagesTable } from "@/components/admin/contact-messages-table";
import { Button } from "@/components/ui/button";
import {
  buildGuestInquiryResultsHref,
  buildGuestInquiryReturnTo,
  clearGuestInquiryQuickFilters,
  countActiveGuestInquiryAdvancedFilters,
  guestInquiryPageWindow,
  hasActiveGuestInquiryAdvancedFilters,
  parseGuestInquiryFilters,
  toggleGuestInquiryAttention,
  toggleGuestInquiryRange,
  toggleGuestInquiryStatus,
  type GuestInquiryFilters
} from "@/lib/admin/contact-messages-ui";
import {
  contactCategoryLabels,
  contactPriorityLabels,
  contactStatusLabels,
  getContactMessages
} from "@/lib/contact";
import { cn } from "@/lib/utils";

type InquirySearchParams = Partial<Record<keyof GuestInquiryFilters, string | string[]>>;

const statusOptions = [
  { value: "all", label: "全部状态" },
  ...Object.entries(contactStatusLabels).map(([value, label]) => ({ value, label }))
];

const rangeOptions = [
  { value: "all", label: "全部时间" },
  { value: "today", label: "今天" },
  { value: "7d", label: "最近 7 天" },
  { value: "30d", label: "最近 30 天" }
];

const attentionOptions = [
  { value: "all", label: "全部待处理类型" },
  { value: "unread_reply", label: "有新回复" },
  { value: "important", label: "高/紧急优先级" }
];

const sortOptions = [
  { value: "newest", label: "最新提交" },
  { value: "oldest", label: "最早提交" },
  { value: "recently_updated", label: "最近更新" }
];

function normalizedFilters(
  data: Awaited<ReturnType<typeof getContactMessages>>
): GuestInquiryFilters {
  return parseGuestInquiryFilters({
    q: data.query,
    status: data.selectedStatus,
    category: data.selectedCategory,
    priority: data.selectedPriority,
    range: data.selectedRange,
    attention: data.selectedAttention,
    sort: data.selectedSort,
    page: String(data.selectedPage),
    pageSize: String(data.selectedPageSize)
  });
}

function activeFilterSummary(filters: GuestInquiryFilters) {
  const summary: string[] = [];
  if (filters.q) summary.push(`搜索“${filters.q}”`);
  if (filters.status !== "all") summary.push(contactStatusLabels[filters.status]);
  if (filters.category !== "all") summary.push(contactCategoryLabels[filters.category]);
  if (filters.priority !== "all") summary.push(`${contactPriorityLabels[filters.priority]}优先级`);
  if (filters.range !== "all") summary.push(rangeOptions.find((item) => item.value === filters.range)?.label ?? filters.range);
  if (filters.attention === "unread_reply") summary.push("有新回复");
  if (filters.attention === "important") summary.push("高/紧急优先级");
  if (filters.sort !== "newest") summary.push(sortOptions.find((item) => item.value === filters.sort)?.label ?? filters.sort);
  return summary;
}

function StatCard({
  label,
  count,
  active,
  href,
  tone
}: {
  label: string;
  count: number;
  active: boolean;
  href: string;
  tone: string;
}) {
  const classes = cn(
    "block rounded-xl border bg-card p-4 shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
    active && "border-primary bg-primary/5 ring-1 ring-primary/20",
    count > 0 || active
      ? "hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md"
      : "cursor-not-allowed opacity-55"
  );
  const content = <><p className="text-sm text-muted-foreground">{label}</p><p className={cn("mt-2 text-2xl font-semibold", tone)}>{count}</p></>;

  return count > 0 || active ? (
    <Link href={href} className={classes} aria-current={active ? "page" : undefined}>{content}</Link>
  ) : (
    <div className={classes} aria-disabled="true">{content}</div>
  );
}

export default async function AdminContactMessagesPage({
  searchParams
}: {
  searchParams: Promise<InquirySearchParams>;
}) {
  const requested = parseGuestInquiryFilters(await searchParams);
  const messageData = await getContactMessages({
    audience: "guest",
    status: requested.status,
    category: requested.category,
    priority: requested.priority,
    query: requested.q,
    range: requested.range,
    attention: requested.attention,
    sort: requested.sort,
    page: String(requested.page),
    pageSize: String(requested.pageSize)
  });
  const filters = normalizedFilters(messageData);
  const returnTo = buildGuestInquiryReturnTo(filters);
  const advancedCount = countActiveGuestInquiryAdvancedFilters(filters);
  const advancedOpen = hasActiveGuestInquiryAdvancedFilters(filters);
  const summary = activeFilterSummary(filters);
  const allActive = summary.length === 0;
  const clearFilters = clearGuestInquiryQuickFilters(filters);
  const pageWindow = guestInquiryPageWindow(filters.page, messageData.pageCount);

  const stats = [
    {
      label: "全部访客询盘",
      count: messageData.stats.total,
      active: allActive,
      href: buildGuestInquiryResultsHref(clearFilters),
      tone: "text-foreground"
    },
    {
      label: "新询盘",
      count: messageData.stats.newCount,
      active: filters.status === "new",
      href: buildGuestInquiryResultsHref(toggleGuestInquiryStatus(filters, "new")),
      tone: "text-red-700"
    },
    {
      label: "有新回复",
      count: messageData.stats.unreadReplyCount,
      active: filters.attention === "unread_reply",
      href: buildGuestInquiryResultsHref(toggleGuestInquiryAttention(filters, "unread_reply")),
      tone: "text-fuchsia-700"
    },
    {
      label: "跟进中",
      count: messageData.stats.inProgressCount,
      active: filters.status === "in_progress",
      href: buildGuestInquiryResultsHref(toggleGuestInquiryStatus(filters, "in_progress")),
      tone: "text-amber-700"
    },
    {
      label: "高/紧急优先级",
      count: messageData.stats.importantCount,
      active: filters.attention === "important",
      href: buildGuestInquiryResultsHref(toggleGuestInquiryAttention(filters, "important")),
      tone: "text-orange-700"
    },
    {
      label: "最近 7 天",
      count: messageData.stats.recent7DaysCount,
      active: filters.range === "7d",
      href: buildGuestInquiryResultsHref(toggleGuestInquiryRange(filters, "7d")),
      tone: "text-blue-700"
    }
  ];

  return (
    <AdminShell
      title="访客留言与询盘"
      description="仅管理未登录访客从 Contact Us 或产品页提交的留言和销售询盘。登录客户消息不会显示在这里。"
      callbackUrl={returnTo}
    >
      <div className="space-y-5">
        <section aria-labelledby="inquiry-overview-title">
          <h2 id="inquiry-overview-title" className="mb-3 text-base font-semibold">处理概览</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
            {stats.map((item) => <StatCard key={item.label} {...item} />)}
          </div>
        </section>

        <details open={advancedOpen} className="group rounded-xl border bg-card shadow-sm">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-medium [&::-webkit-details-marker]:hidden">
            <span>高级筛选{advancedCount ? <span className="ml-2 text-sm font-normal text-muted-foreground">已启用 {advancedCount} 项条件</span> : null}</span>
            <ChevronDown className="h-4 w-4 transition group-open:rotate-180" />
          </summary>
          <form action="/admin/contact/messages#contact-results" className="grid gap-4 border-t p-4 md:grid-cols-2 xl:grid-cols-4">
            <input type="hidden" name="page" value="1" />
            <label className="space-y-2 text-sm xl:col-span-2">
              <span className="font-medium">搜索</span>
              <input name="q" defaultValue={filters.q} maxLength={100} placeholder="姓名、公司、邮箱、电话、主题、留言或产品" className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
            <label className="space-y-2 text-sm"><span className="font-medium">状态</span><select name="status" defaultValue={filters.status} className="h-10 w-full rounded-md border bg-background px-3">{statusOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
            <label className="space-y-2 text-sm"><span className="font-medium">分类</span><select name="category" defaultValue={filters.category} className="h-10 w-full rounded-md border bg-background px-3"><option value="all">全部分类</option>{Object.entries(contactCategoryLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label className="space-y-2 text-sm"><span className="font-medium">优先级</span><select name="priority" defaultValue={filters.priority} className="h-10 w-full rounded-md border bg-background px-3"><option value="all">全部优先级</option>{Object.entries(contactPriorityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label className="space-y-2 text-sm"><span className="font-medium">时间范围</span><select name="range" defaultValue={filters.range} className="h-10 w-full rounded-md border bg-background px-3">{rangeOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
            <label className="space-y-2 text-sm"><span className="font-medium">待处理类型</span><select name="attention" defaultValue={filters.attention} className="h-10 w-full rounded-md border bg-background px-3">{attentionOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
            <label className="space-y-2 text-sm"><span className="font-medium">排序方式</span><select name="sort" defaultValue={filters.sort} className="h-10 w-full rounded-md border bg-background px-3">{sortOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
            <label className="space-y-2 text-sm"><span className="font-medium">每页数量</span><select name="pageSize" defaultValue={String(filters.pageSize)} className="h-10 w-full rounded-md border bg-background px-3"><option value="20">20 条</option><option value="50">50 条</option></select></label>
            <div className="flex flex-wrap items-end gap-2 md:col-span-2 xl:col-span-4">
              <Button type="submit">应用筛选</Button>
              <Button asChild variant="outline"><Link href={buildGuestInquiryResultsHref(clearFilters)}>清除筛选</Link></Button>
            </div>
          </form>
        </details>

        {messageData.migrationPending ? <p className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">询盘数据库迁移尚未完成，请先完成部署迁移。</p> : null}
        {messageData.hasError ? <p className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">访客询盘读取失败，请稍后重试。</p> : null}

        <section id="contact-results" className="scroll-mt-28 space-y-4">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div><h2 className="text-base font-semibold">当前匹配 {messageData.totalFiltered} 条访客询盘</h2><p className="mt-1 text-sm text-muted-foreground">当前条件：{summary.length ? summary.join(" · ") : "全部访客询盘"}</p></div>
            <p className="text-sm text-muted-foreground">第 {filters.page} / {messageData.pageCount} 页</p>
          </div>

          <ContactMessagesTable messages={messageData.messages} hasFilters={summary.length > 0} returnTo={returnTo} />

          {messageData.pageCount > 1 ? (
            <nav aria-label="访客询盘分页" className="flex flex-wrap items-center justify-center gap-2">
              {filters.page > 1 ? <Button asChild variant="outline" size="sm"><Link href={buildGuestInquiryResultsHref({ ...filters, page: filters.page - 1 })}>上一页</Link></Button> : <Button variant="outline" size="sm" disabled>上一页</Button>}
              {pageWindow.map((pageNumber) => <Button key={pageNumber} asChild={pageNumber !== filters.page} variant={pageNumber === filters.page ? "default" : "outline"} size="sm">{pageNumber === filters.page ? <span aria-current="page">{pageNumber}</span> : <Link href={buildGuestInquiryResultsHref({ ...filters, page: pageNumber })}>{pageNumber}</Link>}</Button>)}
              {filters.page < messageData.pageCount ? <Button asChild variant="outline" size="sm"><Link href={buildGuestInquiryResultsHref({ ...filters, page: filters.page + 1 })}>下一页</Link></Button> : <Button variant="outline" size="sm" disabled>下一页</Button>}
            </nav>
          ) : null}
        </section>
      </div>
    </AdminShell>
  );
}
