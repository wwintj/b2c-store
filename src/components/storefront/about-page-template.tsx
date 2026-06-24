/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Globe2, MessageCircle, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import type { AboutPageLocaleSettings } from "@/lib/settings/about-settings";

function isExternalUrl(value: string) {
  return value.startsWith("http://") || value.startsWith("https://");
}

function SectionHeading({ title, description }: { title: string; description: string }) {
  if (!title && !description) return null;
  return (
    <div className="mx-auto max-w-2xl text-center">
      {title ? <h2 className="text-3xl font-semibold tracking-tight">{title}</h2> : null}
      {description ? <p className="mt-3 text-muted-foreground">{description}</p> : null}
    </div>
  );
}

function AdvantageIcon({ value }: { value: string }) {
  const iconClass = "h-5 w-5";
  const normalized = value.toLowerCase();
  if (normalized === "shield" || normalized === "shieldcheck") return <ShieldCheck className={iconClass} aria-hidden="true" />;
  if (normalized === "messagecircle") return <MessageCircle className={iconClass} aria-hidden="true" />;
  if (normalized === "globe" || normalized === "globe2") return <Globe2 className={iconClass} aria-hidden="true" />;
  return <span>{value}</span>;
}

export function AboutPageTemplate({ settings, locale }: { settings: AboutPageLocaleSettings; locale: Locale }) {
  const missionItems = [
    [settings.missionVision.missionTitle, settings.missionVision.missionDescription],
    [settings.missionVision.visionTitle, settings.missionVision.visionDescription],
    [settings.missionVision.valuesTitle, settings.missionVision.valuesDescription]
  ].filter(([title, description]) => title || description);
  const advantages = settings.advantages.items.filter((item) => item.title || item.description || item.icon);
  const stats = settings.stats.items.filter((item) => item.value || item.label);
  const gallery = settings.gallery.items.filter((item) => item.imageUrl);
  const ctaHref = settings.cta.buttonUrl
    ? isExternalUrl(settings.cta.buttonUrl)
      ? settings.cta.buttonUrl
      : localePathFor(settings.cta.buttonUrl.startsWith("/") ? settings.cta.buttonUrl : `/${settings.cta.buttonUrl}`, locale)
    : "";

  return (
    <>
      {settings.hero.enabled && (settings.hero.eyebrow || settings.hero.title || settings.hero.description || settings.hero.imageUrl) ? (
        <section className={`grid items-center gap-8 rounded-2xl border bg-muted/30 p-6 shadow-sm sm:p-10 ${settings.hero.imageUrl ? "lg:grid-cols-[minmax(0,1.1fr)_minmax(280px,0.9fr)]" : ""}`}>
          <div className="max-w-3xl space-y-4">
            {settings.hero.eyebrow ? <p className="text-sm font-medium uppercase tracking-[0.18em] text-primary">{settings.hero.eyebrow}</p> : null}
            {settings.hero.title ? <h1 className="text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">{settings.hero.title}</h1> : null}
            {settings.hero.description ? <p className="text-lg leading-8 text-muted-foreground">{settings.hero.description}</p> : null}
          </div>
          {settings.hero.imageUrl ? (
            <div className="overflow-hidden rounded-xl bg-muted">
              <img src={settings.hero.imageUrl} alt={settings.hero.imageAlt} className="aspect-[4/3] h-full w-full object-cover" />
            </div>
          ) : null}
        </section>
      ) : null}

      {settings.intro.enabled && (settings.intro.title || settings.intro.content || settings.intro.imageUrl) ? (
        <section className={`grid items-center gap-8 ${settings.intro.imageUrl ? "lg:grid-cols-2" : ""}`}>
          <div className={`space-y-4 ${settings.intro.imageUrl && settings.intro.imagePosition === "left" ? "lg:order-2" : ""}`}>
            {settings.intro.title ? <h2 className="text-3xl font-semibold tracking-tight">{settings.intro.title}</h2> : null}
            {settings.intro.content ? <p className="whitespace-pre-line text-base leading-8 text-muted-foreground">{settings.intro.content}</p> : null}
          </div>
          {settings.intro.imageUrl ? (
            <div className={`overflow-hidden rounded-xl border bg-muted ${settings.intro.imagePosition === "left" ? "lg:order-1" : ""}`}>
              <img src={settings.intro.imageUrl} alt={settings.intro.imageAlt} className="aspect-[4/3] h-full w-full object-cover" />
            </div>
          ) : null}
        </section>
      ) : null}

      {settings.missionVision.enabled && missionItems.length ? (
        <section className="grid gap-5 md:grid-cols-3">
          {missionItems.map(([title, description]) => (
            <article key={`${title}-${description}`} className="rounded-xl border bg-card p-6 shadow-sm">
              {title ? <h2 className="text-lg font-semibold">{title}</h2> : null}
              {description ? <p className="mt-3 text-sm leading-6 text-muted-foreground">{description}</p> : null}
            </article>
          ))}
        </section>
      ) : null}

      {settings.advantages.enabled && advantages.length ? (
        <section className="space-y-7">
          <SectionHeading title={settings.advantages.title} description={settings.advantages.description} />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {advantages.map((item, index) => (
              <article key={`${item.title}-${index}`} className="rounded-xl border bg-card p-6">
                {item.icon ? <div className="mb-4 inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg bg-primary/10 px-3 text-sm font-semibold text-primary"><AdvantageIcon value={item.icon} /></div> : null}
                {item.title ? <h3 className="font-semibold">{item.title}</h3> : null}
                {item.description ? <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.description}</p> : null}
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {settings.stats.enabled && stats.length ? (
        <section className="grid gap-4 rounded-2xl border bg-muted/30 p-6 shadow-sm sm:grid-cols-2 sm:p-8 lg:grid-cols-3">
          {stats.map((item, index) => (
            <div key={`${item.value}-${index}`} className="rounded-xl border bg-card p-5 text-center">
              {item.value ? <p className="text-3xl font-semibold text-foreground">{item.value}</p> : null}
              {item.label ? <p className="mt-2 text-sm text-muted-foreground">{item.label}</p> : null}
            </div>
          ))}
        </section>
      ) : null}

      {settings.gallery.enabled && gallery.length ? (
        <section className="space-y-7">
          <SectionHeading title={settings.gallery.title} description={settings.gallery.description} />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {gallery.map((item, index) => (
              <figure key={`${item.imageUrl}-${index}`} className="overflow-hidden rounded-xl border bg-card">
                <img src={item.imageUrl} alt={item.imageAlt} className="aspect-[4/3] w-full object-cover" loading="lazy" />
                {item.title ? <figcaption className="p-4 text-sm font-medium">{item.title}</figcaption> : null}
              </figure>
            ))}
          </div>
        </section>
      ) : null}

      {settings.cta.enabled && (settings.cta.title || settings.cta.description || (settings.cta.buttonText && ctaHref)) ? (
        <section className="rounded-2xl border bg-muted/40 p-6 sm:p-10">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="max-w-2xl">
              {settings.cta.title ? <h2 className="text-3xl font-semibold tracking-tight">{settings.cta.title}</h2> : null}
              {settings.cta.description ? <p className="mt-3 text-muted-foreground">{settings.cta.description}</p> : null}
            </div>
            {settings.cta.buttonText && ctaHref ? (
              <Button asChild size="lg" className="w-full md:w-auto">
                {isExternalUrl(ctaHref) ? (
                  <a href={ctaHref} target="_blank" rel="noopener noreferrer">{settings.cta.buttonText}</a>
                ) : (
                  <Link href={ctaHref}>{settings.cta.buttonText}</Link>
                )}
              </Button>
            ) : null}
          </div>
        </section>
      ) : null}
    </>
  );
}
