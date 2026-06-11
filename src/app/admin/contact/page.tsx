import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { ContactSettingsForm } from "@/components/admin/contact-settings-form";
import { Button } from "@/components/ui/button";
import {
  contactStatusLabels,
  getContactMessages
} from "@/lib/contact";
import { getContactSettings } from "@/lib/settings/contact-settings";

function buildAdminContactQuery({
  status,
  query
}: {
  status?: string;
  query?: string;
}) {
  const params = new URLSearchParams();

  if (status && status !== "all") {
    params.set("status", status);
  }

  if (query?.trim()) {
    params.set("q", query.trim());
  }

  const queryString = params.toString();
  return queryString ? `?${queryString}` : "";
}

function formatDateTime(value: Date) {
  const parts = new Intl.DateTimeFormat("zh-TW", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).formatToParts(value);

  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}:${get("second")}`;
}

const statusFilters = [
  { value: "all", label: "全部" },
  { value: "new", label: "新留言" },
  { value: "read", label: "已讀" },
  { value: "replied", label: "已處理" },
  { value: "archived", label: "已歸檔" }
];

export default async function AdminContactPage({
  searchParams
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const { status, q } = await searchParams;
  const [settings, messageData] = await Promise.all([
    getContactSettings(),
    getContactMessages({
      status,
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
            className="grid gap-3 rounded-md border bg-card p-4 md:grid-cols-[220px_minmax(0,1fr)_auto]"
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
              {(messageData.selectedStatus !== "all" || messageData.query) ? (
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
                    query: messageData.query
                  })}`}
                >
                  {filter.label}
                </Link>
              </Button>
            ))}
          </div>

          {messageData.messages.length === 0 ? (
            <p className="rounded-md border p-5 text-sm text-muted-foreground">暫無符合條件的留言。</p>
          ) : (
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead className="bg-muted/40">
                  <tr>
                    <th className="px-3 py-2 font-medium">提交時間</th>
                    <th className="px-3 py-2 font-medium">姓名</th>
                    <th className="px-3 py-2 font-medium">郵箱</th>
                    <th className="px-3 py-2 font-medium">電話</th>
                    <th className="px-3 py-2 font-medium">主題</th>
                    <th className="px-3 py-2 font-medium">狀態</th>
                    <th className="px-3 py-2 font-medium">內容摘要</th>
                    <th className="px-3 py-2 font-medium">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {messageData.messages.map((message) => (
                    <tr key={message.id} className="border-t align-top">
                      <td className="px-3 py-3 text-muted-foreground">
                        {formatDateTime(message.createdAt)}
                      </td>
                      <td className="px-3 py-3 font-medium">{message.name}</td>
                      <td className="px-3 py-3">{message.email}</td>
                      <td className="px-3 py-3">{message.phone || "—"}</td>
                      <td className="px-3 py-3">{message.subject || "—"}</td>
                      <td className="px-3 py-3">
                        {contactStatusLabels[message.status as keyof typeof contactStatusLabels] || message.status}
                      </td>
                      <td className="max-w-xs px-3 py-3 text-muted-foreground">
                        <p className="line-clamp-2">{message.message}</p>
                      </td>
                      <td className="px-3 py-3">
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/admin/contact/${message.id}`}>查看詳情</Link>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
