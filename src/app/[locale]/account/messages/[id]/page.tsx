import { noIndexMetadata } from "@/lib/seo/noindex";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { ContactMessageThreadReplyForm } from "@/components/account/contact-message-thread-reply-form";
import { AccountActionToast } from "@/components/account/account-action-toast";
import { MarkCustomerTicketAdminRepliesRead } from "@/components/account/mark-customer-ticket-admin-replies-read";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { normalizeContactCategory, normalizeContactStatus } from "@/lib/contact";
import { prisma } from "@/lib/prisma";

function formatDateTime(date: Date, locale: string) {
  return new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : locale, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

export const metadata = noIndexMetadata;

export default async function AccountMessageDetailPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  const { locale, id } = await params;
  const notice = (await searchParams).notice;
  const currentLocale = locale as Locale;
  const [t, session] = await Promise.all([
    getTranslations({ locale, namespace: "accountMessages" }),
    auth()
  ]);
  const loginPath = `${localePathFor("/login", currentLocale)}?callbackUrl=${encodeURIComponent(localePathFor(`/account/messages/${id}`, currentLocale))}`;

  if (!session?.user) {
    return (
      <StorefrontShell locale={currentLocale}>
        <section className="py-10">
          <Card className="max-w-xl">
            <CardHeader>
              <CardTitle>{t("loginRequiredTitle")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">{t("loginRequiredDescription")}</p>
              <Button asChild>
                <Link href={loginPath}>{t("loginAction")}</Link>
              </Button>
            </CardContent>
          </Card>
        </section>
      </StorefrontShell>
    );
  }

  const message = await prisma.contactMessage.findFirst({
    where: {
      id,
      userId: session.user.id
    },
    include: {
      replies: {
        where: { isInternal: false },
        orderBy: { createdAt: "asc" }
      }
    }
  });

  if (!message) {
    notFound();
  }

  const status = normalizeContactStatus(message.status);
  const category = normalizeContactCategory(message.category);
  const isArchived = status === "archived" || status === "spam";
  const hasUnreadAdminReply = message.replies.some((reply) => reply.senderType === "admin" && !reply.readByCustomerAt);

  return (
    <StorefrontShell locale={currentLocale}>
      <section className="space-y-6 py-10">
        {notice === "created" ? <AccountActionToast type="success" message={t("ticketCreated")} closeLabel={t("closeToast")} clearQueryParams={["notice"]} /> : null}
        {hasUnreadAdminReply ? <MarkCustomerTicketAdminRepliesRead id={message.id} /> : null}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold">{message.subject || t("untitled")}</h1>
            <p className="mt-2 text-muted-foreground">
              {t("status")}: {t(`statuses.${status}`)} · {t("category")}: {t(`categories.${category}`)} · {t("createdAt")}: {formatDateTime(message.createdAt, locale)}
            </p>
          </div>
          <Button asChild variant="outline">
            <Link href={localePathFor("/account/messages", currentLocale)}>{t("backToMessages")}</Link>
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{t("originalMessage")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
              {message.message}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("thread")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {message.replies.length ? (
              message.replies.map((reply) => (
                <article key={reply.id} className="rounded-md border bg-muted/30 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span>
                      {reply.senderType === "customer" ? t("you") : t("admin")} · {formatDateTime(reply.createdAt, locale)}
                    </span>
                    {reply.senderType === "admin" ? <span>{reply.readByCustomerAt ? t("read") : t("unread")}</span> : null}
                  </div>
                  <h2 className="mt-2 text-sm font-semibold">{reply.subject}</h2>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{reply.body}</p>
                </article>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">{t("noReplyYet")}</p>
            )}
          </CardContent>
        </Card>

        <ContactMessageThreadReplyForm
          id={message.id}
          disabled={isArchived}
          labels={{
            writeReply: t("writeReply"),
            sendReply: t("sendReply"),
            submitting: t("submitting"),
            replySent: t("replySent"),
            replyFailed: t("replyFailed"),
            archivedNotice: t("archivedNotice"),
            closeToast: t("closeToast")
          }}
        />
      </section>
    </StorefrontShell>
  );
}
