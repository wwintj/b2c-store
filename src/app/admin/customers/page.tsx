import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";
import { getEmailSubscriberStats } from "@/lib/admin/email-subscription";
import {
  customerSourceMeta,
  getCustomerOverview,
  type CustomerOverviewItem,
  type CustomerSource
} from "@/lib/admin/customers";

type CustomerSearchParams = {
  q?: string;
  source?: string;
  page?: string;
  pageSize?: string;
};

const sourceFilters = [
  { value: "all", label: "全部来源" },
  { value: "registered_user", label: customerSourceMeta.registered_user.label },
  { value: "order_customer", label: customerSourceMeta.order_customer.label },
  { value: "inquiry_customer", label: customerSourceMeta.inquiry_customer.label }
];

const pageSizeFilters = [20, 50, 100];

async function getSafeEmailSubscriberStats() {
  try {
    return await getEmailSubscriberStats();
  } catch {
    return { total: 0, confirmed: 0, unsubscribed: 0, today: 0, month: 0 };
  }
}

function formatDateTime(value: Date | null) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("zh-TW", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(value);
}

function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency || "USD"
  }).format(amount);
}

function buildCustomersHref(params: CustomerSearchParams) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    const normalized = value?.trim();
    if (!normalized || normalized === "all") return;
    if (key === "page" && normalized === "1") return;
    if (key === "pageSize" && normalized === "20") return;
    query.set(key, normalized);
  });
  const value = query.toString();
  return `/admin/customers${value ? `?${value}` : ""}`;
}

function buildQuickFilterHref(source: CustomerSource | "all", pageSize: number) {
  return buildCustomersHref({
    source,
    page: "1",
    pageSize: String(pageSize)
  });
}

function SourceBadges({ sources }: { sources: CustomerOverviewItem["sources"] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {sources.map((source) => (
        <span key={source} className={`rounded-full border px-2 py-1 text-xs font-medium ${customerSourceMeta[source].badgeClassName}`}>
          {customerSourceMeta[source].label}
        </span>
      ))}
    </div>
  );
}

export default async function AdminCustomersPage({
  searchParams
}: {
  searchParams: Promise<CustomerSearchParams>;
}) {
  const { q, source, page, pageSize } = await searchParams;
  const [data, subscriberStats] = await Promise.all([
    getCustomerOverview({ q, source, page, pageSize }),
    getSafeEmailSubscriberStats()
  ]);
  const currentQuery = {
    q: data.query,
    source: data.selectedSource,
    pageSize: String(data.selectedPageSize)
  };
  const hasFilters = Boolean(data.query) || data.selectedSource !== "all" || data.selectedPageSize !== 20;
  const quickCards = [
    { label: "客户总数", value: data.stats.total, source: "all" as const },
    { label: customerSourceMeta.registered_user.label, value: data.stats.registeredUsers, source: "registered_user" as const },
    { label: customerSourceMeta.order_customer.label, value: data.stats.orderCustomers, source: "order_customer" as const },
    { label: customerSourceMeta.inquiry_customer.label, value: data.stats.inquiryCustomers, source: "inquiry_customer" as const }
  ];

  return (
    <AdminShell
      title="客户概览"
      description="汇总注册用户、订单客户和询盘客户，帮助快速了解客户与网站的互动记录。"
      callbackUrl="/admin/customers"
    >
      <div className="space-y-5">
        <div className="grid gap-3 md:grid-cols-4">
          {quickCards.map((card) => {
            const active = !data.query && data.selectedSource === card.source;
            return (
              <Link
                key={card.source}
                href={buildQuickFilterHref(card.source, data.selectedPageSize)}
                aria-label={`按${card.label}筛选客户`}
                aria-current={active ? "page" : undefined}
                className={`rounded-lg border bg-card p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/50 hover:bg-muted/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                  active ? "border-primary bg-primary/5 shadow-md ring-1 ring-primary/20" : ""
                }`}
              >
                <p className="text-sm text-muted-foreground">{card.label}</p>
                <p className="mt-2 text-2xl font-semibold">{card.value}</p>
              </Link>
            );
          })}
        </div>
        <p className="-mt-2 text-xs text-muted-foreground">
          客户来源可重叠，同一客户可能同时来自注册、订单和询盘，因此来源数量相加可能大于客户总数。
        </p>

        <section className="rounded-lg border bg-card p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">邮件订阅</h2>
              <p className="mt-1 text-sm text-muted-foreground">管理潜在客户订阅、语言、来源、确认、退订、退信和投诉状态。</p>
            </div>
            <Button asChild variant="outline"><Link href="/admin/marketing/email-subscription">进入邮件订阅</Link></Button>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            {[
              ["总订阅数", subscriberStats.total],
              ["已订阅", subscriberStats.confirmed],
              ["已退订", subscriberStats.unsubscribed],
              ["今日新增", subscriberStats.today],
              ["本月新增", subscriberStats.month]
            ].map(([label, value]) => (
              <div key={label} className="rounded-md border bg-muted/20 p-3">
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className="mt-1 text-xl font-semibold">{value}</p>
              </div>
            ))}
          </div>
        </section>

        <form
          action="/admin/customers"
          className="grid gap-3 rounded-md border bg-card p-4 md:grid-cols-[minmax(220px,1fr)_180px_140px_auto] md:items-end"
        >
          <input type="hidden" name="page" value="1" />
          <label className="space-y-2 text-sm">
            <span className="font-medium">搜索</span>
            <input
              name="q"
              defaultValue={data.query}
              placeholder="按姓名、邮箱、电话或公司搜索"
              className="h-10 w-full rounded-md border bg-background px-3"
            />
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">客户来源</span>
            <select name="source" defaultValue={data.selectedSource} className="h-10 w-full rounded-md border bg-background px-3">
              {sourceFilters.map((filter) => (
                <option key={filter.value} value={filter.value}>{filter.label}</option>
              ))}
            </select>
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">每页数量</span>
            <select name="pageSize" defaultValue={data.selectedPageSize} className="h-10 w-full rounded-md border bg-background px-3">
              {pageSizeFilters.map((size) => (
                <option key={size} value={size}>{size} 条</option>
              ))}
            </select>
          </label>
          <div className="flex gap-2">
            <Button type="submit">筛选</Button>
            {hasFilters ? (
              <Button asChild type="button" variant="outline">
                <Link href="/admin/customers">清除</Link>
              </Button>
            ) : null}
          </div>
        </form>

        {data.hasError ? (
          <div className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            客户概览读取失败，请稍后再试。
          </div>
        ) : data.customers.length ? (
          <>
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="px-3 py-2 font-medium">客户</th>
                    <th className="px-3 py-2 font-medium">邮箱</th>
                    <th className="px-3 py-2 font-medium">来源</th>
                    <th className="px-3 py-2 font-medium">订单数</th>
                    <th className="px-3 py-2 font-medium">累计消费</th>
                    <th className="px-3 py-2 font-medium">询盘数</th>
                    <th className="px-3 py-2 font-medium">最近活动</th>
                    <th className="px-3 py-2 font-medium">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {data.customers.map((customer) => (
                    <tr key={customer.email} className="border-t align-top">
                      <td className="px-3 py-3">
                        <p className="font-medium">{customer.name}</p>
                        <p className="mt-1 text-xs text-muted-foreground">电话：{customer.phone || "-"}</p>
                        <p className="mt-1 text-xs text-muted-foreground">公司：{customer.companyName || "-"}</p>
                      </td>
                      <td className="break-all px-3 py-3">{customer.email}</td>
                      <td className="px-3 py-3"><SourceBadges sources={customer.sources} /></td>
                      <td className="px-3 py-3">{customer.orderCount}</td>
                      <td className="px-3 py-3">{formatMoney(customer.totalSpent, customer.currency)}</td>
                      <td className="px-3 py-3">{customer.inquiryCount}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-muted-foreground">{formatDateTime(customer.lastActivityAt)}</td>
                      <td className="px-3 py-3">
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/admin/customers/${customer.key}`}>查看详情</Link>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col gap-3 rounded-md border bg-card p-4 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between">
              <p>
                共 {data.totalFiltered} 位客户，第 {data.selectedPage} / {data.pageCount} 页，每页 {data.selectedPageSize} 位
              </p>
              <div className="flex items-center gap-2">
                {data.selectedPage > 1 ? (
                  <Button asChild size="sm" variant="outline">
                    <Link href={buildCustomersHref({ ...currentQuery, page: String(data.selectedPage - 1) })}>上一页</Link>
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" disabled>上一页</Button>
                )}
                {data.selectedPage < data.pageCount ? (
                  <Button asChild size="sm" variant="outline">
                    <Link href={buildCustomersHref({ ...currentQuery, page: String(data.selectedPage + 1) })}>下一页</Link>
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" disabled>下一页</Button>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="rounded-md border bg-card p-5 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">{hasFilters ? "暂无匹配客户" : "暂无客户记录"}</p>
            <p className="mt-1">
              {hasFilters
                ? "可以清除搜索或来源筛选后查看全部客户。"
                : "当前还没有注册用户、订单客户或询盘客户。"}
            </p>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
