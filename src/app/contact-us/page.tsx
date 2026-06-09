import type { Metadata } from "next";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { getSiteSettings } from "@/lib/settings/site-settings";

export const metadata: Metadata = {
  title: "Contact Us | B2C Store",
  description: "Contact B2C Store for product questions, service inquiries, and support requests."
};

export default async function ContactUsPage() {
  const settings = await getSiteSettings();
  const footer = settings.footerSettings;

  return (
    <StorefrontShell>
      <main className="grid gap-8 py-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(360px,1fr)]">
        <section className="space-y-5">
          <div className="space-y-3">
            <p className="text-sm uppercase tracking-wide text-muted-foreground">Contact Us</p>
            <h1 className="text-4xl font-semibold">We are here to help.</h1>
            <p className="text-muted-foreground">
              Send us your product questions, service inquiries, or account-related requests.
              The contact form is currently a front-end placeholder and does not send email yet.
            </p>
          </div>

          <div className="space-y-3 rounded-md border bg-card p-5 text-sm">
            <p>
              <span className="font-medium">Email:</span>{" "}
              <span className="text-muted-foreground">{footer.contactEmail || "Not configured yet"}</span>
            </p>
            <p>
              <span className="font-medium">Phone:</span>{" "}
              <span className="text-muted-foreground">{footer.phone || "Not configured yet"}</span>
            </p>
            <p>
              <span className="font-medium">Address:</span>{" "}
              <span className="text-muted-foreground">{footer.address || "Not configured yet"}</span>
            </p>
            <p>
              <span className="font-medium">Business hours:</span>{" "}
              <span className="text-muted-foreground">Monday to Friday, 9:00-18:00</span>
            </p>
          </div>
        </section>

        <section className="rounded-md border bg-card p-5">
          <h2 className="text-xl font-semibold">Send a message</h2>
          <form className="mt-5 space-y-4">
            <label className="block space-y-1 text-sm">
              <span>Name</span>
              <input className="h-10 w-full rounded-md border bg-background px-3" placeholder="Your name" />
            </label>
            <label className="block space-y-1 text-sm">
              <span>Email</span>
              <input className="h-10 w-full rounded-md border bg-background px-3" placeholder="you@example.com" />
            </label>
            <label className="block space-y-1 text-sm">
              <span>Message</span>
              <textarea
                className="min-h-32 w-full rounded-md border bg-background px-3 py-2"
                placeholder="How can we help?"
              />
            </label>
            <Button type="button" disabled>
              Contact form coming soon
            </Button>
          </form>
        </section>
      </main>
    </StorefrontShell>
  );
}
