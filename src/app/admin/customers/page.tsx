import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";
import {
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

const sourceLabels: Record<CustomerSource, string> = {
  registered_user: "注册用户",
  order_customer: "订单客户",
  inquiry_customer: "询盘客户"
};

const sourceFilters = [
  { value: "all", label: "全部来源" },
  { value: "registered_user", label: "注册用户" },
  { value: "order_customer", label: "订单客户" },
  { value: "inquiry_customer", label: "询盘客户" }
];

const pageSizeFilters = [20, 50, 100];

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

function SourceBadges({ sources }: { sources: CustomerOverviewItem["sources"] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {sources.map((source) => (
        <span key={source} className="rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">
          {sourceLabels[source]}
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
  const data = await getCustomerOverview({ q, source, page, pageSize });
  const currentQuery = {
    q: data.query,
    source: data.selectedSource,
    pageSize: String(data.selectedPageSize)
  };
  const hasFilters = Boolean(data.query) || data.selectedSource !== "all" || data.selectedPageSize !== 20;

  return (
    <AdminShell
      title="客户概览"
      description="汇总注册用户、订单客户和询盘客户，帮助快速了解客户与网站的互动记录。"
      callbackUrl="/admin/customers"
    >
      <div className="space-y-5">
        <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
          {[
            ["客户总数", data.stats.total],
            ["注册用户", data.stats.registeredUsers],
            ["订单客户", data.stats.orderCustomers],
            ["询盘客户", data.stats.inquiryCustomers],
            ["有订单客户", data.stats.hasOrders],
            ["有询盘客户", data.stats.hasInquiries]
          ].map(([label, value]) => (
            <div key={label} className="rounded-lg border bg-card p-4 shadow-sm">
              <p className="text-sm text-muted-foreground">{label}</p>
              <p className="mt-2 text-2xl font-semibold">{value}</p>
            </div>
          ))}
        </div>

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
            <p className="font-medium text-foreground">暂无匹配客户</p>
            <p className="mt-1">可以清除搜索或来源筛选后查看全部客户。</p>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
