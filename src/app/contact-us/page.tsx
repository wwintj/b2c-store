import type { Metadata } from "next";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { getSiteSettings } from "@/lib/settings/site-settings";

export const metadata: Metadata = {
  title: "聯絡我們 | B2C Store",
  description: "聯絡 B2C Store，詢問產品、服務或支援相關問題。"
};

export default async function ContactUsPage() {
  const settings = await getSiteSettings();
  const footer = settings.footerSettings;

  return (
    <StorefrontShell>
      <main className="grid gap-8 py-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(360px,1fr)]">
        <section className="space-y-5">
          <div className="space-y-3">
            <p className="text-sm uppercase tracking-wide text-muted-foreground">聯絡我們</p>
            <h1 className="text-4xl font-semibold">有問題？歡迎與我們聯絡。</h1>
            <p className="text-muted-foreground">
              您可以針對產品、服務或帳戶相關問題與我們聯絡。目前表單僅為前端 UI，
              尚未串接郵件發送或資料庫儲存。
            </p>
          </div>

          <div className="space-y-3 rounded-md border bg-card p-5 text-sm">
            <p>
              <span className="font-medium">電子郵件：</span>
              <span className="text-muted-foreground">{footer.contactEmail || "尚未設定"}</span>
            </p>
            <p>
              <span className="font-medium">電話：</span>
              <span className="text-muted-foreground">{footer.phone || "尚未設定"}</span>
            </p>
            <p>
              <span className="font-medium">地址：</span>
              <span className="text-muted-foreground">{footer.address || "尚未設定"}</span>
            </p>
            <p>
              <span className="font-medium">營業時間：</span>
              <span className="text-muted-foreground">週一至週五 09:00-18:00</span>
            </p>
          </div>
        </section>

        <section className="rounded-md border bg-card p-5">
          <h2 className="text-xl font-semibold">傳送訊息</h2>
          <form className="mt-5 space-y-4">
            <label className="block space-y-1 text-sm">
              <span>姓名</span>
              <input className="h-10 w-full rounded-md border bg-background px-3" placeholder="您的姓名" />
            </label>
            <label className="block space-y-1 text-sm">
              <span>電子郵件</span>
              <input className="h-10 w-full rounded-md border bg-background px-3" placeholder="you@example.com" />
            </label>
            <label className="block space-y-1 text-sm">
              <span>訊息</span>
              <textarea
                className="min-h-32 w-full rounded-md border bg-background px-3 py-2"
                placeholder="請簡要描述您的需求"
              />
            </label>
            <Button type="button" disabled>
              聯絡表單尚未開放
            </Button>
          </form>
        </section>
      </main>
    </StorefrontShell>
  );
}
