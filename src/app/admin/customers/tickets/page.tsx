import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { AdminShell } from "@/components/admin-shell";
import { CustomerTicketsTable } from "@/components/admin/customer-tickets-table";
import { Button } from "@/components/ui/button";
import {
  buildCustomerTicketResultsHref,
  buildCustomerTicketReturnTo,
  clearCustomerTicketFilters,
  countActiveCustomerTicketFilters,
  customerTicketPageWindow,
  parseCustomerTicketFilters,
  toggleCustomerTicketAttention,
  toggleCustomerTicketStatus,
  type CustomerTicketFilters
} from "@/lib/admin/customer-tickets-ui";
import { getAdminCustomerTickets } from "@/lib/admin/customer-tickets";
import { contactCategoryLabels, contactPriorityLabels } from "@/lib/contact";
import { cn } from "@/lib/utils";

type TicketSearchParams = Partial<Record<keyof CustomerTicketFilters, string | string[]>>;

const statusLabels: Record<string, string> = {
  new: "新工单",
  read: "已读",
  in_progress: "处理中",
  resolved: "已解决",
  archived: "已关闭",
  spam: "垃圾信息"
};

function activeFilterSummary(filters: CustomerTicketFilters) {
  const summary: string[] = [];
  if (filters.q) summary.push(`搜索“${filters.q}”`);
  if (filters.status !== "all") summary.push(statusLabels[filters.status]);
  if (filters.category !== "all") summary.push(contactCategoryLabels[filters.category]);
  if (filters.priority !== "all") summary.push(`${contactPriorityLabels[filters.priority]}优先级`);
  if (filters.attention === "unread_reply") summary.push("客户有新回复");
  if (filters.attention === "important") summary.push("高/紧急优先级");
  if (filters.sort === "newest") summary.push("最新创建");
  if (filters.sort === "oldest") summary.push("最早创建");
  if (filters.pageSize !== 20) summary.push(`每页 ${filters.pageSize} 条`);
  return summary;
}

function StatCard({ label, count, active, href, tone }: { label: string; count: number; active: boolean; href: string; tone: string }) {
  const classes = cn(
    "block rounded-xl border bg-card p-3 shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    active && "border-primary bg-primary/5 ring-1 ring-primary/20",
    count > 0 || active ? "hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md" : "cursor-not-allowed opacity-55"
  );
  const content = <><p className="text-xs text-muted-foreground sm:text-sm">{label}</p><p className={cn("mt-1.5 text-xl font-semibold", tone)}>{count}</p></>;
  return count > 0 || active ? <Link href={href} className={classes} aria-current={active ? "page" : undefined}>{content}</Link> : <div className={classes}>{content}</div>;
}

export default async function AdminCustomerTicketsPage({ searchParams }: { searchParams: Promise<TicketSearchParams> }) {
  const filters = parseCustomerTicketFilters(await searchParams);
  const data = await getAdminCustomerTickets(filters);
  const appliedFilters = { ...filters, page: data.selectedPage };
  const returnTo = buildCustomerTicketReturnTo(appliedFilters);
  const clearFilters = clearCustomerTicketFilters(appliedFilters);
  const activeCount = countActiveCustomerTicketFilters(appliedFilters);
  const pageWindow = customerTicketPageWindow(data.selectedPage, data.pageCount);
  const hasFilters = activeCount > 0;
  const summary = activeFilterSummary(appliedFilters);
  const stats = [
    { label: "全部客户工单", count: data.stats.total, active: !hasFilters, href: buildCustomerTicketResultsHref(clearFilters), tone: "text-foreground" },
    { label: "新工单", count: data.stats.newCount, active: appliedFilters.status === "new", href: buildCustomerTicketResultsHref(toggleCustomerTicketStatus(appliedFilters, "new")), tone: "text-red-700" },
    { label: "客户有新回复", count: data.stats.unreadReplyCount, active: appliedFilters.attention === "unread_reply", href: buildCustomerTicketResultsHref(toggleCustomerTicketAttention(appliedFilters, "unread_reply")), tone: "text-fuchsia-700" },
    { label: "处理中", count: data.stats.inProgressCount, active: appliedFilters.status === "in_progress", href: buildCustomerTicketResultsHref(toggleCustomerTicketStatus(appliedFilters, "in_progress")), tone: "text-amber-700" },
    { label: "已解决", count: data.stats.resolvedCount, active: appliedFilters.status === "resolved", href: buildCustomerTicketResultsHref(toggleCustomerTicketStatus(appliedFilters, "resolved")), tone: "text-emerald-700" },
    { label: "已关闭", count: data.stats.archivedCount, active: appliedFilters.status === "archived", href: buildCustomerTicketResultsHref(toggleCustomerTicketStatus(appliedFilters, "archived")), tone: "text-slate-600" }
  ];

  return (
    <AdminShell title="客户工单" description="管理注册客户在账户中心提交的订单、支付、物流、售后和技术支持请求。" callbackUrl={returnTo}>
      <div className="space-y-5">
        <section aria-labelledby="ticket-overview-title">
          <h2 id="ticket-overview-title" className="mb-3 text-base font-semibold">处理概览</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">{stats.map((item) => <StatCard key={item.label} {...item} />)}</div>
        </section>

        <details className="group rounded-xl border bg-card shadow-sm">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-medium [&::-webkit-details-marker]:hidden">
            <span>高级筛选{activeCount ? <span className="ml-2 text-sm font-normal text-muted-foreground">已启用 {activeCount} 项条件</span> : null}</span>
            <ChevronDown className="h-4 w-4 transition group-open:rotate-180" />
          </summary>
          <form action="/admin/customers/tickets#customer-ticket-results" className="grid gap-4 border-t p-4 md:grid-cols-2 xl:grid-cols-4">
            <input type="hidden" name="page" value="1" />
            <label className="space-y-2 text-sm xl:col-span-2"><span className="font-medium">搜索</span><input name="q" defaultValue={appliedFilters.q} maxLength={100} placeholder="客户姓名、邮箱、主题或工单内容" className="h-10 w-full rounded-md border bg-background px-3" /></label>
            <label className="space-y-2 text-sm"><span className="font-medium">状态</span><select name="status" defaultValue={appliedFilters.status} className="h-10 w-full rounded-md border bg-background px-3"><option value="all">全部状态</option>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label className="space-y-2 text-sm"><span className="font-medium">分类</span><select name="category" defaultValue={appliedFilters.category} className="h-10 w-full rounded-md border bg-background px-3"><option value="all">全部分类</option>{Object.entries(contactCategoryLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label className="space-y-2 text-sm"><span className="font-medium">优先级</span><select name="priority" defaultValue={appliedFilters.priority} className="h-10 w-full rounded-md border bg-background px-3"><option value="all">全部优先级</option>{Object.entries(contactPriorityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label className="space-y-2 text-sm"><span className="font-medium">待处理类型</span><select name="attention" defaultValue={appliedFilters.attention} className="h-10 w-full rounded-md border bg-background px-3"><option value="all">全部</option><option value="unread_reply">客户有新回复</option><option value="important">高/紧急优先级</option></select></label>
            <label className="space-y-2 text-sm"><span className="font-medium">排序</span><select name="sort" defaultValue={appliedFilters.sort} className="h-10 w-full rounded-md border bg-background px-3"><option value="recently_updated">最近更新</option><option value="newest">最新创建</option><option value="oldest">最早创建</option></select></label>
            <label className="space-y-2 text-sm"><span className="font-medium">每页</span><select name="pageSize" defaultValue={String(appliedFilters.pageSize)} className="h-10 w-full rounded-md border bg-background px-3"><option value="20">20 条</option><option value="50">50 条</option></select></label>
            <div className="flex flex-wrap items-end gap-2 md:col-span-2 xl:col-span-4"><Button type="submit">应用筛选</Button><Button asChild variant="outline"><Link href={buildCustomerTicketResultsHref(clearFilters)}>清除筛选</Link></Button></div>
          </form>
        </details>

        {data.migrationPending ? <p className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">客户工单数据库字段尚未完成部署，请先完成迁移。</p> : null}
        {data.hasError ? <p className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">客户工单读取失败，请稍后重试。</p> : null}

        <section id="customer-ticket-results" className="scroll-mt-28 space-y-4">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between"><div><h2 className="text-base font-semibold">当前匹配 {data.totalFiltered} 条客户工单</h2><p className="mt-1 text-sm text-muted-foreground">当前条件：{summary.length ? summary.join(" · ") : "全部客户工单"}</p></div><p className="text-sm text-muted-foreground">第 {data.selectedPage} / {data.pageCount} 页</p></div>
          <CustomerTicketsTable tickets={data.messages} returnTo={returnTo} hasFilters={hasFilters} />
          {data.pageCount > 1 ? <nav aria-label="客户工单分页" className="flex flex-wrap items-center justify-center gap-2">
            {data.selectedPage > 1 ? <Button asChild size="sm" variant="outline"><Link href={buildCustomerTicketResultsHref({ ...appliedFilters, page: data.selectedPage - 1 })}>上一页</Link></Button> : <Button size="sm" variant="outline" disabled>上一页</Button>}
            {pageWindow.map((page) => page === data.selectedPage ? <Button key={page} size="sm"><span aria-current="page">{page}</span></Button> : <Button key={page} asChild size="sm" variant="outline"><Link href={buildCustomerTicketResultsHref({ ...appliedFilters, page })}>{page}</Link></Button>)}
            {data.selectedPage < data.pageCount ? <Button asChild size="sm" variant="outline"><Link href={buildCustomerTicketResultsHref({ ...appliedFilters, page: data.selectedPage + 1 })}>下一页</Link></Button> : <Button size="sm" variant="outline" disabled>下一页</Button>}
          </nav> : null}
        </section>
      </div>
    </AdminShell>
  );
}
