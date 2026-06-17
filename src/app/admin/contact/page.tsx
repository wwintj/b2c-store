import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { ContactMessagesTable } from "@/components/admin/contact-messages-table";
import { ContactSettingsForm } from "@/components/admin/contact-settings-form";
import { Button } from "@/components/ui/button";
import {
  contactCategoryLabels,
  contactPriorityLabels,
  getContactMessages
} from "@/lib/contact";
import { getContactSettings } from "@/lib/settings/contact-settings";

function buildAdminContactQuery({
  status,
  category,
  priority,
  query
}: {
  status?: string;
  category?: string;
  priority?: string;
  query?: string;
}) {
  const params = new URLSearchParams();

  if (status && status !== "all") {
    params.set("status", status);
  }

  if (category && category !== "all") {
    params.set("category", category);
  }

  if (priority && priority !== "all") {
    params.set("priority", priority);
  }

  if (query?.trim()) {
    params.set("q", query.trim());
  }

  const queryString = params.toString();
  return queryString ? `?${queryString}` : "";
}

const statusFilters = [
  { value: "all", label: "全部" },
  { value: "new", label: "新留言" },
  { value: "read", label: "已讀" },
  { value: "in_progress", label: "處理中" },
  { value: "resolved", label: "已處理" },
  { value: "archived", label: "已歸檔" }
];

export default async function AdminContactPage({
  searchParams
}: {
  searchParams: Promise<{ status?: string; category?: string; priority?: string; q?: string }>;
}) {
  const { status, category, priority, q } = await searchParams;
  const [settings, messageData] = await Promise.all([
    getContactSettings(),
    getContactMessages({
      status,
      category,
      priority,
      query: q
    })
  ]);

  return (
    <AdminShell
      title="聯絡我們"
      description="管理前端聯絡頁面設定，並查看與跟進客戶留言。"
    >
      <div className="space-y-8">
        <ContactSettingsForm settings={settings} />

        <section className="space-y-4">
          <div className="flex flex-col gap-2">
            <h2 className="text-xl font-semibold">留言管理</h2>
            <p className="text-sm text-muted-foreground">
              可按狀態與關鍵字篩選，點擊留言後進入詳情頁更新狀態與後台備註。
            </p>
          </div>

          <form
            action="/admin/contact"
            className="grid gap-3 rounded-md border bg-card p-4 md:grid-cols-2 xl:grid-cols-[180px_180px_160px_minmax(0,1fr)_auto]"
          >
            <label className="space-y-2 text-sm">
              <span className="font-medium">留言狀態</span>
              <select
                name="status"
                defaultValue={messageData.selectedStatus}
                className="h-10 w-full rounded-md border bg-background px-3"
              >
                {statusFilters.map((filter) => (
                  <option key={filter.value} value={filter.value}>
                    {filter.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-2 text-sm">
              <span className="font-medium">留言分類</span>
              <select
                name="category"
                defaultValue={messageData.selectedCategory}
                className="h-10 w-full rounded-md border bg-background px-3"
              >
                <option value="all">全部分類</option>
                {Object.entries(contactCategoryLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-2 text-sm">
              <span className="font-medium">優先級</span>
              <select
                name="priority"
                defaultValue={messageData.selectedPriority}
                className="h-10 w-full rounded-md border bg-background px-3"
              >
                <option value="all">全部優先級</option>
                {Object.entries(contactPriorityLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-2 text-sm">
              <span className="font-medium">搜尋留言</span>
              <input
                name="q"
                defaultValue={messageData.query}
                placeholder="按姓名、郵箱、主題或留言內容搜尋"
                className="h-10 w-full rounded-md border bg-background px-3"
              />
            </label>

            <div className="flex items-end gap-2">
              <Button type="submit">套用</Button>
              {(messageData.selectedStatus !== "all" ||
              messageData.selectedCategory !== "all" ||
              messageData.selectedPriority !== "all" ||
              messageData.query) ? (
                <Button asChild type="button" variant="outline">
                  <Link href="/admin/contact">清除</Link>
                </Button>
              ) : null}
            </div>
          </form>

          <div className="flex flex-wrap gap-2">
            {statusFilters.map((filter) => (
              <Button
                key={filter.value}
                asChild
                size="sm"
                variant={messageData.selectedStatus === filter.value ? "default" : "outline"}
              >
                <Link
                  href={`/admin/contact${buildAdminContactQuery({
                    status: filter.value,
                    category: messageData.selectedCategory,
                    priority: messageData.selectedPriority,
                    query: messageData.query
                  })}`}
                >
                  {filter.label}
                </Link>
              </Button>
            ))}
          </div>

          {messageData.migrationPending ? (
            <div className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              联络我们数据库迁移尚未完成，请在 VPS 执行 deploy-b2c-store。
            </div>
          ) : messageData.hasError ? (
            <div className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
              聯絡我們資料讀取失敗，請稍後再試。
            </div>
          ) : (
            <ContactMessagesTable messages={messageData.messages} />
          )}
        </section>
      </div>
    </AdminShell>
  );
}
