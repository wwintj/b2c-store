import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { ContactMessagesTable } from "@/components/admin/contact-messages-table";
import { Button } from "@/components/ui/button";
import {
  contactCategoryLabels,
  contactPriorityLabels,
  getContactMessages
} from "@/lib/contact";
import { cn } from "@/lib/utils";

type InquirySearchParams = {
  status?: string;
  category?: string;
  priority?: string;
  range?: string;
  page?: string;
  pageSize?: string;
  q?: string;
};

type QuickFilterStatKey =
  | "newCount"
  | "inProgressCount"
  | "highPriorityCount"
  | "recent7DaysCount"
  | "total";

type QuickFilterCard = {
  key: QuickFilterStatKey;
  label: string;
  tone: string;
  filters?: Partial<Pick<InquirySearchParams, "status" | "priority" | "range">>;
  clearFilters?: boolean;
};

function buildInquiryQuery(filters: InquirySearchParams) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (!value) return;
    const normalized = value.trim();
    if (!normalized || normalized === "all") return;
    if (key === "page" && normalized === "1") return;
    if (key === "pageSize" && normalized === "20") return;
    params.set(key, normalized);
  });
  const query = params.toString();
  return query ? `?${query}` : "";
}

const statusFilters = [
  { value: "all", label: "全部状态" },
  { value: "new", label: "新询盘" },
  { value: "in_progress", label: "跟进中" },
  { value: "resolved", label: "已回复" },
  { value: "archived", label: "已关闭" },
  { value: "spam", label: "垃圾信息" }
];

const rangeFilters = [
  { value: "all", label: "全部时间" },
  { value: "today", label: "今天" },
  { value: "7d", label: "最近 7 天" },
  { value: "30d", label: "最近 30 天" }
];

const pageSizeFilters = [10, 20, 50, 100];

const quickFilterCards: QuickFilterCard[] = [
  { key: "newCount", label: "新询盘", tone: "text-red-700", filters: { status: "new" } },
  { key: "inProgressCount", label: "跟进中", tone: "text-amber-700", filters: { status: "in_progress" } },
  { key: "highPriorityCount", label: "高优先级", tone: "text-orange-700", filters: { priority: "high" } },
  { key: "recent7DaysCount", label: "最近 7 天", tone: "text-blue-700", filters: { range: "7d" } },
  { key: "total", label: "全部", tone: "text-foreground", clearFilters: true }
];

function buildQuickFilterHref(
  currentQuery: InquirySearchParams,
  options:
    | { clearFilters: true; filters?: never }
    | { clearFilters?: false; filters: Partial<InquirySearchParams> }
) {
  const params = new URLSearchParams();

  if (currentQuery.pageSize && currentQuery.pageSize !== "20") {
    params.set("pageSize", currentQuery.pageSize);
  }

  if (!options.clearFilters) {
    (["status", "category", "priority", "range", "q"] as const).forEach((key) => {
      const value = currentQuery[key];
      if (!value || value === "all") return;
      params.set(key, value);
    });

    Object.entries(options.filters).forEach(([key, value]) => {
      if (!value || value === "all") {
        params.delete(key);
        return;
      }
      params.set(key, value);
    });
  }

  params.set("page", "1");

  const query = params.toString();
  return `/admin/contact/messages${query ? `?${query}` : ""}`;
}

export default async function AdminContactMessagesPage({
  searchParams
}: {
  searchParams: Promise<InquirySearchParams>;
}) {
  const { status, category, priority, range, page, pageSize, q } = await searchParams;
  const messageData = await getContactMessages({
    status,
    category,
    priority,
    range,
    page,
    pageSize,
    query: q
  });
  const hasFilters =
    messageData.selectedStatus !== "all" ||
    messageData.selectedCategory !== "all" ||
    messageData.selectedPriority !== "all" ||
    messageData.selectedRange !== "all" ||
    messageData.selectedPageSize !== 20 ||
    Boolean(messageData.query);
  const currentQuery = {
    status: messageData.selectedStatus,
    category: messageData.selectedCategory,
    priority: messageData.selectedPriority,
    range: messageData.selectedRange,
    pageSize: String(messageData.selectedPageSize),
    q: messageData.query
  };
  const hasPrimaryFilters =
    messageData.selectedStatus !== "all" ||
    messageData.selectedCategory !== "all" ||
    messageData.selectedPriority !== "all" ||
    messageData.selectedRange !== "all" ||
    Boolean(messageData.query);

  function isQuickFilterActive(card: (typeof quickFilterCards)[number]) {
    if (card.clearFilters) return !hasPrimaryFilters;
    const filters = card.filters ?? {};
    return (
      (!filters.status || messageData.selectedStatus === filters.status) &&
      (!filters.priority || messageData.selectedPriority === filters.priority) &&
      (!filters.range || messageData.selectedRange === filters.range)
    );
  }

  return (
    <AdminShell
      title="访客留言 / 询盘管理"
      description="这里显示来自前台 Contact Us 表单的访客留言和询盘。客户登录后提交的售后或支持请求属于客户工单。"
      callbackUrl="/admin/contact/messages"
    >
      <div className="space-y-5">
        <div className="grid gap-3 md:grid-cols-5">
          {quickFilterCards.map((card) => (
            <Link
              key={card.key}
              href={buildQuickFilterHref(
                currentQuery,
                card.clearFilters
                  ? { clearFilters: true }
                  : { filters: card.filters ?? {} }
              )}
              className={cn(
                "rounded-lg border bg-card p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/50 hover:bg-muted/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                isQuickFilterActive(card) && "border-primary bg-primary/5 shadow-md ring-1 ring-primary/20"
              )}
              aria-current={isQuickFilterActive(card) ? "page" : undefined}
            >
              <p className="text-sm text-muted-foreground">{card.label}</p>
              <p className={`mt-2 text-2xl font-semibold ${card.tone}`}>
                {messageData.stats[card.key]}
              </p>
            </Link>
          ))}
        </div>

        <form
          action="/admin/contact/messages"
          className="grid gap-3 rounded-md border bg-card p-4 md:grid-cols-2 xl:grid-cols-[150px_160px_150px_150px_130px_minmax(0,1fr)_auto]"
        >
          <input type="hidden" name="page" value="1" />
          <label className="space-y-2 text-sm">
            <span className="font-medium">询盘状态</span>
            <select name="status" defaultValue={messageData.selectedStatus} className="h-10 w-full rounded-md border bg-background px-3">
              {statusFilters.map((filter) => <option key={filter.value} value={filter.value}>{filter.label}</option>)}
            </select>
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">分类</span>
            <select name="category" defaultValue={messageData.selectedCategory} className="h-10 w-full rounded-md border bg-background px-3">
              <option value="all">全部分类</option>
              {Object.entries(contactCategoryLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">优先级</span>
            <select name="priority" defaultValue={messageData.selectedPriority} className="h-10 w-full rounded-md border bg-background px-3">
              <option value="all">全部优先级</option>
              {Object.entries(contactPriorityLabels)
                .filter(([value]) => value !== "urgent")
                .map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">时间范围</span>
            <select name="range" defaultValue={messageData.selectedRange} className="h-10 w-full rounded-md border bg-background px-3">
              {rangeFilters.map((filter) => <option key={filter.value} value={filter.value}>{filter.label}</option>)}
            </select>
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">每页数量</span>
            <select name="pageSize" defaultValue={messageData.selectedPageSize} className="h-10 w-full rounded-md border bg-background px-3">
              {pageSizeFilters.map((size) => <option key={size} value={size}>{size} 条</option>)}
            </select>
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">搜索</span>
            <input name="q" defaultValue={messageData.query} placeholder="按姓名、邮箱、电话、公司、主题或内容搜索" className="h-10 w-full rounded-md border bg-background px-3" />
          </label>
          <div className="flex items-end gap-2">
            <Button type="submit">套用</Button>
            {hasFilters ? <Button asChild type="button" variant="outline"><Link href="/admin/contact/messages">清除</Link></Button> : null}
          </div>
        </form>

        {messageData.migrationPending ? (
          <div className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            联络我们数据库迁移尚未完成，请在 VPS 执行 deploy-b2c-store。
          </div>
        ) : messageData.hasError ? (
          <div className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            访客留言读取失败，请稍后再试。
          </div>
        ) : (
          <>
            <ContactMessagesTable messages={messageData.messages} hasFilters={hasFilters} />
            <div className="flex flex-col gap-3 rounded-md border bg-card p-4 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between">
              <p>
                共 {messageData.totalFiltered} 条符合条件的访客留言，第 {messageData.selectedPage} / {messageData.pageCount} 页，每页 {messageData.selectedPageSize} 条
              </p>
              <div className="flex items-center gap-2">
                {messageData.selectedPage > 1 ? (
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/admin/contact/messages${buildInquiryQuery({ ...currentQuery, page: String(messageData.selectedPage - 1) })}`}>上一页</Link>
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" disabled>上一页</Button>
                )}
                {messageData.selectedPage < messageData.pageCount ? (
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/admin/contact/messages${buildInquiryQuery({ ...currentQuery, page: String(messageData.selectedPage + 1) })}`}>下一页</Link>
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" disabled>下一页</Button>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </AdminShell>
  );
}
