import { StorefrontShell } from "@/components/storefront-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Locale } from "@/i18n/routing";

export function AuthPlaceholder({
  title,
  description,
  locale = "zh"
}: {
  title: string;
  description: string;
  locale?: Locale;
}) {
  return (
    <StorefrontShell locale={locale}>
      <section className="mx-auto max-w-md py-10">
        <Card>
          <CardHeader>
            <CardTitle>{title}</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {description}
          </CardContent>
        </Card>
      </section>
    </StorefrontShell>
  );
}
