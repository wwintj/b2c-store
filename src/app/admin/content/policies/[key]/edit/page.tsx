import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { LegalComplianceSubnav } from "@/components/admin/legal-compliance-subnav";
import { PolicyPageEditorForm } from "@/components/admin/policy-page-editor-form";
import { requireSuperAdmin } from "@/lib/auth/guards";
import {
  fallbackPolicyPage,
  getAdminPolicyPage,
  isPolicyPageKey,
  staticPolicyPages
} from "@/lib/content/policies";
import { routing, type Locale } from "@/i18n/routing";

const localeLabels: Record<Locale, string> = {
  zh: "中文",
  en: "English",
  es: "Español",
  fr: "Français",
  ru: "Русский",
  ar: "العربية"
};

function translationFor(
  page: Awaited<ReturnType<typeof getAdminPolicyPage>>,
  key: Parameters<typeof fallbackPolicyPage>[0],
  locale: Locale
) {
  const existing = page?.translations.find((translation) => translation.locale === locale);
  const fallback = fallbackPolicyPage(key, locale).translation;

  return {
    locale,
    label: localeLabels[locale],
    title: existing?.title ?? fallback.title,
    slug: key,
    content: existing?.content ?? fallback.content,
    seoTitle: existing?.seoTitle ?? fallback.seoTitle ?? "",
    focusKeyword: existing?.focusKeyword ?? fallback.focusKeyword ?? "",
    metaDescription: existing?.metaDescription ?? fallback.metaDescription ?? "",
    ogTitle: existing?.ogTitle ?? fallback.ogTitle ?? "",
    ogDescription: existing?.ogDescription ?? fallback.ogDescription ?? "",
    ogImageUrl: existing?.ogImageUrl ?? fallback.ogImageUrl ?? ""
  };
}

export default async function EditPolicyPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  await requireSuperAdmin(`/admin/content/policies/${key}/edit`);

  if (!isPolicyPageKey(key)) notFound();
  const page = await getAdminPolicyPage(key);
  if (!page) notFound();

  const translations = routing.locales.map((locale) => translationFor(page, key, locale));
  const zhTitle = translations.find((translation) => translation.locale === "zh")?.title ?? key;

  return (
    <AdminShell
      title={`编辑政策页面：${zhTitle}`}
      description="维护政策页面多语言正文、发布状态、SEO 与 Open Graph 设置。"
      callbackUrl={`/admin/content/policies/${key}/edit`}
    >
      <div className="space-y-5">
        <LegalComplianceSubnav />
        <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          默认模板仅用于初始内容，请根据实际业务和适用法律进行审核。
        </div>
        <PolicyPageEditorForm
          pageKey={key}
          status={page.status}
          sortOrder={staticPolicyPages[key].sortOrder}
          translations={translations}
        />
      </div>
    </AdminShell>
  );
}
