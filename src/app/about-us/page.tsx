import type { Metadata } from "next";
import Link from "next/link";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { buildMapUrls, getAboutMapSettings } from "@/lib/settings/about-settings";

export const metadata: Metadata = {
  title: "關於我們 | B2C Store",
  description: "了解 B2C Store 的品牌定位、使命與產品選品理念。"
};

export default async function AboutUsPage() {
  const aboutMapSettings = await getAboutMapSettings();
  const mapUrls = buildMapUrls(aboutMapSettings);
  const shouldShowMap =
    aboutMapSettings.enabled &&
    Boolean(
      aboutMapSettings.address ||
      mapUrls.embedUrl ||
      mapUrls.navigationUrl
    );

  return (
    <StorefrontShell>
      <main className="space-y-10 py-12">
        <section className="max-w-3xl space-y-4">
          <p className="text-sm uppercase tracking-wide text-muted-foreground">關於我們</p>
          <h1 className="text-4xl font-semibold">專注於清楚、實用且可信賴的 B2C 產品體驗。</h1>
          <p className="text-muted-foreground">
            B2C Store 是單商戶獨立商城，用於展示實體產品、數位商品與服務型產品。
            我們目前正在逐步完善產品內容、媒體管理與後台營運工具。
          </p>
        </section>

        <section className="grid gap-5 md:grid-cols-3">
          <article className="rounded-md border bg-card p-5">
            <h2 className="font-semibold">我們的使命</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              以穩定的網站體驗呈現產品資訊，讓客戶能清楚了解產品與服務內容。
            </p>
          </article>
          <article className="rounded-md border bg-card p-5">
            <h2 className="font-semibold">我們服務的客戶</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              需要明確產品資料、可靠內容與後續支援的個人或企業客戶。
            </p>
          </article>
          <article className="rounded-md border bg-card p-5">
            <h2 className="font-semibold">品質與選品理念</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              重視產品實用性、資訊透明度與長期可維護性，而不是單純追求大量品項。
            </p>
          </article>
        </section>

        <section className="rounded-md border bg-muted/30 p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold">查看目前產品</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                在後續功能完善前，您可以先瀏覽目前已建立的產品目錄。
              </p>
            </div>
            <Button asChild>
              <Link href="/products">瀏覽產品</Link>
            </Button>
          </div>
        </section>

        {shouldShowMap ? (
          <section className="space-y-4 rounded-md border bg-card p-6">
            <div className="space-y-2">
              <h2 className="text-2xl font-semibold">{aboutMapSettings.title}</h2>
              {aboutMapSettings.description ? (
                <p className="text-muted-foreground">{aboutMapSettings.description}</p>
              ) : null}
              {aboutMapSettings.address ? (
                <p className="text-sm text-muted-foreground">{aboutMapSettings.address}</p>
              ) : null}
            </div>

            {mapUrls.embedUrl ? (
              <div className="overflow-hidden rounded-md border">
                <iframe
                  src={mapUrls.embedUrl}
                  title={aboutMapSettings.title}
                  className="h-[320px] w-full md:h-[380px]"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            ) : (
              <div className="rounded-md border bg-muted/30 p-6">
                <p className="text-sm text-muted-foreground">
                  目前使用 {mapUrls.providerLabel} 提供位置資訊。若需內嵌地圖，可在後台填寫地圖嵌入連結。
                </p>
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              {mapUrls.navigationUrl ? (
                <>
                  <Button asChild>
                    <a href={mapUrls.navigationUrl} target="_blank" rel="noopener noreferrer">
                      打開地圖
                    </a>
                  </Button>
                  <Button asChild variant="outline">
                    <a href={mapUrls.navigationUrl} target="_blank" rel="noopener noreferrer">
                      導航到這裡
                    </a>
                  </Button>
                </>
              ) : null}
            </div>
          </section>
        ) : null}
      </main>
    </StorefrontShell>
  );
}
