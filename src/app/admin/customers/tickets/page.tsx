import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { ContactMessagesTable } from "@/components/admin/contact-messages-table";
import { Button } from "@/components/ui/button";
import {
  contactCategoryLabels,
  contactPriorityLabels,
  getContactMessages
} from "@/lib/contact";

type TicketSearchParams = {
  status?: string;
  source?: string;
  category?: string;
  priority?: string;
  range?: string;
  q?: string;
};

function buildTicketQuery(filters: TicketSearchParams) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value && value !== "all") params.set(key, value.trim());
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

const sourceFilters = [
  { value: "all", label: "全部" },
  { value: "guest", label: "訪客留言" },
  { value: "customer", label: "客戶工單" },
  { value: "unread", label: "未讀" }
];

const rangeFilters = [
  { value: "all", label: "全部时间" },
  { value: "today", label: "今天" },
  { value: "7d", label: "最近 7 天" },
  { value: "30d", label: "最近 30 天" }
];

const statCards = [
  { key: "newCount", label: "新询盘", tone: "text-red-700" },
  { key: "inProgressCount", label: "跟进中", tone: "text-amber-700" },
  { key: "highPriorityCount", label: "高优先级", tone: "text-orange-700" },
  { key: "recent7DaysCount", label: "最近 7 天", tone: "text-blue-700" },
  { key: "total", label: "全部", tone: "text-foreground" }
] as const;

export default async function AdminTicketCenterPage({
  searchParams
}: {
  searchParams: Promise<TicketSearchParams>;
}) {
  const { status, source, category, priority, range, q } = await searchParams;
  const messageData = await getContactMessages({ status, source, category, priority, range, query: q });
  const hasFilters =
    messageData.selectedStatus !== "all" ||
    messageData.selectedSource !== "all" ||
    messageData.selectedCategory !== "all" ||
    messageData.selectedPriority !== "all" ||
    messageData.selectedRange !== "all" ||
    Boolean(messageData.query);

  return (
    <AdminShell
      title="工單中心"
      description="统一管理访客 Contact Us 留言与登录客户工单，支持询盘状态、优先级、内部备注和快速跟进。"
      callbackUrl="/admin/customers/tickets"
    >
      <div className="space-y-5">
        <div className="grid gap-3 md:grid-cols-5">
          {statCards.map((card) => (
            <div key={card.key} className="rounded-lg border bg-card p-4 shadow-sm">
              <p className="text-sm text-muted-foreground">{card.label}</p>
              <p className={`mt-2 text-2xl font-semibold ${card.tone}`}>
                {messageData.stats[card.key]}
              </p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          {sourceFilters.map((filter) => (
            <Button
              key={filter.value}
              asChild
              size="sm"
              variant={messageData.selectedSource === filter.value ? "default" : "outline"}
            >
              <Link
                href={`/admin/customers/tickets${buildTicketQuery({
                  source: filter.value,
                  status: messageData.selectedStatus,
                  category: messageData.selectedCategory,
                  priority: messageData.selectedPriority,
                  range: messageData.selectedRange,
                  q: messageData.query
                })}`}
              >
                {filter.label}
              </Link>
            </Button>
          ))}
        </div>

        <form
          action="/admin/customers/tickets"
          className="grid gap-3 rounded-md border bg-card p-4 md:grid-cols-2 xl:grid-cols-[150px_160px_150px_150px_minmax(0,1fr)_auto]"
        >
          <input type="hidden" name="source" value={messageData.selectedSource} />
          <label className="space-y-2 text-sm">
            <span className="font-medium">询盘状态</span>
            <select name="status" defaultValue={messageData.selectedStatus} className="h-10 w-full rounded-md border bg-background px-3">
              {statusFilters.map((filter) => <option key={filter.value} value={filter.value}>{filter.label}</option>)}
            </select>
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">分類</span>
            <select name="category" defaultValue={messageData.selectedCategory} className="h-10 w-full rounded-md border bg-background px-3">
              <option value="all">全部分類</option>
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
            <span className="font-medium">搜尋工單</span>
            <input name="q" defaultValue={messageData.query} placeholder="按姓名、郵箱、電話、公司、主題或內容搜尋" className="h-10 w-full rounded-md border bg-background px-3" />
          </label>
          <div className="flex items-end gap-2">
            <Button type="submit">套用</Button>
            {hasFilters ? <Button asChild type="button" variant="outline"><Link href="/admin/customers/tickets">清除</Link></Button> : null}
          </div>
        </form>

        {messageData.migrationPending ? (
          <div className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            聯絡我們資料庫遷移尚未完成，請在 VPS 執行 deploy-b2c-store。
          </div>
        ) : messageData.hasError ? (
          <div className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            工單資料讀取失敗，請稍後再試。
          </div>
        ) : (
          <ContactMessagesTable messages={messageData.messages} />
        )}
      </div>
    </AdminShell>
  );
}
