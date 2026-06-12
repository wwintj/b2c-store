import { getTranslations } from "next-intl/server";
import { StorefrontShell } from "@/components/storefront-shell";
import type { Locale } from "@/i18n/routing";

export default async function LocalizedSearchPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const [{ locale }, { q }] = await Promise.all([params, searchParams]);
  const query = q?.trim() ?? "";
  const t = await getTranslations({ locale, namespace: "search" });

  return (
    <StorefrontShell locale={locale as Locale}>
      <section className="space-y-4 py-10">
        <div>
          <h1 className="text-3xl font-semibold">{t("title")}</h1>
          <p className="mt-2 text-muted-foreground">{t("description")}</p>
        </div>
        {query ? (
          <p className="text-sm text-muted-foreground">
            {t("keyword")}<span className="font-medium text-foreground">{query}</span>
          </p>
        ) : null}
        <div className="rounded-md border bg-muted/30 p-6 text-sm text-muted-foreground">
          {t("comingSoon")}
        </div>
      </section>
    </StorefrontShell>
  );
}
