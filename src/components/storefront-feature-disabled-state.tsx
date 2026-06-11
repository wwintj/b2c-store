export function StorefrontFeatureDisabledState({
  title,
  description
}: {
  title: string;
  description: string;
}) {
  return (
    <section className="py-10">
      <div className="rounded-md border bg-muted/30 p-8">
        <h1 className="text-3xl font-semibold">{title}</h1>
        <p className="mt-3 text-muted-foreground">{description}</p>
      </div>
    </section>
  );
}
