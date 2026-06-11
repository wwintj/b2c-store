import type { Metadata } from "next";
import { StorefrontShell } from "@/components/storefront-shell";
import { ContactForm } from "@/components/contact/contact-form";
import { getContactSettings } from "@/lib/settings/contact-settings";

export const metadata: Metadata = {
  title: "聯絡我們 | B2C Store",
  description: "聯絡 B2C Store，詢問產品、服務或支援相關問題。"
};

export default async function ContactUsPage() {
  const settings = await getContactSettings();
  const contactItems = [
    { label: "公司名稱", value: settings.companyName },
    { label: "電子郵件", value: settings.contactEmail },
    { label: "電話", value: settings.phoneNumber ? `${settings.phoneCountryCode} ${settings.phoneNumber}` : settings.phone },
    { label: "WhatsApp", value: settings.whatsappNumber ? `${settings.whatsappCountryCode} ${settings.whatsappNumber}` : settings.whatsapp },
    { label: "微信", value: settings.wechatId || settings.wechat },
    { label: "地址", value: settings.address },
    { label: "營業時間", value: settings.businessHours }
  ].filter((item) => item.value);

  return (
    <StorefrontShell>
      <main className="grid gap-8 py-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(360px,1fr)]">
        <section className="space-y-5">
          <div className="space-y-3">
            <p className="text-sm uppercase tracking-wide text-muted-foreground">聯絡我們</p>
            <h1 className="text-4xl font-semibold">有問題？歡迎與我們聯絡。</h1>
            <p className="text-muted-foreground">
              您可以透過以下聯絡方式與我們取得聯繫，也可以直接提交線上留言，我們會盡快回覆。
            </p>
          </div>

          <div className="space-y-3 rounded-md border bg-card p-5 text-sm">
            {contactItems.length > 0 ? (
              contactItems.map((item) => (
                <p key={item.label}>
                  <span className="font-medium">{item.label}：</span>
                  <span className="whitespace-pre-wrap text-muted-foreground">{item.value}</span>
                </p>
              ))
            ) : (
              <p className="text-muted-foreground">
                尚未設定對外聯絡資訊，請稍後再試或由管理員在後台補充。
              </p>
            )}
          </div>
        </section>

        <section className="rounded-md border bg-card p-5">
          <h2 className="text-xl font-semibold">傳送訊息</h2>
          {settings.formEnabled ? (
            <ContactForm />
          ) : (
            <p className="mt-5 text-sm text-muted-foreground">
              當前暫未開放線上留言，請透過頁面上的聯絡方式與我們聯繫。
            </p>
          )}
        </section>
      </main>
    </StorefrontShell>
  );
}
