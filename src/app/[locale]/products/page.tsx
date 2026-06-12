import { getTranslations } from "next-intl/server";
import { StorefrontShell } from "@/components/storefront-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Locale } from "@/i18n/routing";

export default async function ProductsPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "products" });

  return (
    <StorefrontShell locale={locale as Locale}>
      <section className="space-y-6 py-12">
        <div>
          <h1 className="text-3xl font-semibold">{t("title")}</h1>
          <p className="mt-2 text-muted-foreground">{t("description")}</p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {["physical", "digital", "service"].map((type) => (
            <Card key={type}>
              <CardHeader>
                <CardTitle>{t(`types.${type}.title`)}</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                {t(`types.${type}.description`)}
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </StorefrontShell>
  );
}
