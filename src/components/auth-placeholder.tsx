import { StorefrontShell } from "@/components/storefront-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function AuthPlaceholder({
  title,
  description
}: {
  title: string;
  description: string;
}) {
  return (
    <StorefrontShell>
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
