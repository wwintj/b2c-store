import { requireSuperAdmin } from "@/lib/auth/guards";
import { emailSubscriberWhere } from "@/lib/admin/email-subscription";
import { prisma } from "@/lib/prisma";

const csv = (value: unknown) => { const text = value == null ? "" : value instanceof Date ? value.toISOString() : String(value); const safe = /^[=+\-@]/.test(text) ? `'${text}` : text; return `"${safe.replace(/"/g, '""')}"`; };

export async function GET(request: Request) {
  await requireSuperAdmin("/admin/marketing/email-subscription");
  const url = new URL(request.url);
  const where = emailSubscriberWhere({ q: url.searchParams.get("q") ?? undefined, status: url.searchParams.get("status") ?? undefined, locale: url.searchParams.get("locale") ?? undefined, source: url.searchParams.get("source") ?? undefined });
  const rows = await prisma.emailSubscriber.findMany({ where, orderBy: { createdAt: "desc" }, select: { email: true, status: true, locale: true, source: true, sourcePath: true, createdAt: true, confirmedAt: true, unsubscribedAt: true, lastSentAt: true } });
  const headers = ["email", "status", "locale", "source", "sourcePath", "createdAt", "confirmedAt", "unsubscribedAt", "lastSentAt"];
  const body = [headers.join(","), ...rows.map((row) => headers.map((key) => csv(row[key as keyof typeof row])).join(","))].join("\r\n");
  return new Response(`\uFEFF${body}`, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="email-subscribers-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" } });
}
