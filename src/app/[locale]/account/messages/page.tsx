import { noIndexMetadata } from "@/lib/seo/noindex";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { auth } from "@/auth";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";
import { normalizeContactCategory, normalizeContactStatus } from "@/lib/contact";

function formatDate(date: Date, locale: string) {
  return new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : locale, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

function pageWindow(page: number, pageCount: number) {
  const start = Math.max(1, Math.min(page - 2, Math.max(1, pageCount - 4)));
  const end = Math.min(pageCount, start + 4);
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

export const metadata = noIndexMetadata;

export default async function AccountMessagesPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { locale } = await params;
  const requestedPage = Number.parseInt((await searchParams).page || "1", 10);
  const currentLocale = locale as Locale;
  const [t, session] = await Promise.all([
    getTranslations({ locale, namespace: "accountMessages" }),
    auth()
  ]);
  const loginPath = `${localePathFor("/login", currentLocale)}?callbackUrl=${encodeURIComponent(localePathFor("/account/messages", currentLocale))}`;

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

  const pageSize = 20;
  const total = await prisma.contactMessage.count({ where: { userId: session.user.id } });
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1, pageCount);
  const messages = await prisma.contactMessage.findMany({
    where: {
      userId: session.user.id
    },
    include: {
      replies: {
        where: { isInternal: false },
        orderBy: { createdAt: "desc" },
        take: 1
      },
      _count: {
        select: {
          replies: {
            where: {
              isInternal: false,
              senderType: "admin",
              readByCustomerAt: null
            }
          }
        }
      }
    },
    orderBy: { updatedAt: "desc" },
    skip: (page - 1) * pageSize,
    take: pageSize
  });

  return (
    <StorefrontShell locale={currentLocale}>
      <section className="space-y-6 py-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold">{t("title")}</h1>
            <p className="mt-2 text-muted-foreground">{t("description")}</p>
          </div>
          <Button asChild>
            <Link href={localePathFor("/account/messages/new", currentLocale)}>{t("openTicket")}</Link>
          </Button>
        </div>

        {messages.length ? (
          <div className="space-y-4">
            {messages.map((message) => {
              const status = normalizeContactStatus(message.status);
              const category = normalizeContactCategory(message.category);
              const latestReply = message.replies[0];
              return (
                <Card key={message.id}>
                  <CardContent className="grid gap-4 p-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate text-lg font-semibold">
                          {message.subject || t("untitled")}
                        </h2>
                        {message._count.replies ? (
                          <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">
                            {t("unreadCount", { count: message._count.replies })}
                          </span>
                        ) : null}
                      </div>
                      <p className="line-clamp-2 text-sm text-muted-foreground">{message.message}</p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span>{t("status")}: {t(`statuses.${status}`)}</span>
                        <span>{t("category")}: {t(`categories.${category}`)}</span>
                        <span>{t("createdAt")}: {formatDate(message.createdAt, locale)}</span>
                        <span>{t("lastReply")}: {latestReply ? formatDate(latestReply.createdAt, locale) : t("noReplyYet")}</span>
                      </div>
                    </div>
                    <Button asChild variant="outline">
                      <Link href={localePathFor(`/account/messages/${message.id}`, currentLocale)}>
                        {t("viewDetails")}
                      </Link>
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : (
          <Card>
            <CardContent className="p-8 text-center text-muted-foreground">
              {t("empty")}
            </CardContent>
          </Card>
        )}

        {pageCount > 1 ? (
          <nav aria-label={t("paginationLabel")} className="flex flex-wrap items-center justify-center gap-2">
            {page > 1 ? <Button asChild variant="outline"><Link href={`${localePathFor("/account/messages", currentLocale)}?page=${page - 1}`}>{t("previousPage")}</Link></Button> : <Button variant="outline" disabled>{t("previousPage")}</Button>}
            {pageWindow(page, pageCount).map((pageNumber) => pageNumber === page
              ? <Button key={pageNumber} size="sm"><span aria-current="page">{pageNumber}</span></Button>
              : <Button key={pageNumber} asChild size="sm" variant="outline"><Link href={`${localePathFor("/account/messages", currentLocale)}?page=${pageNumber}`}>{pageNumber}</Link></Button>)}
            {page < pageCount ? <Button asChild variant="outline"><Link href={`${localePathFor("/account/messages", currentLocale)}?page=${page + 1}`}>{t("nextPage")}</Link></Button> : <Button variant="outline" disabled>{t("nextPage")}</Button>}
          </nav>
        ) : null}
      </section>
    </StorefrontShell>
  );
}
