import { AdminShell } from "@/components/admin-shell";
import { FaqItemForm } from "@/components/admin/faq-item-form";
import { FaqSubnav } from "@/components/admin/faq-subnav";
import { requireSuperAdmin } from "@/lib/auth/guards";
import {
  faqCategoryLocalesFromTranslations,
  resolveFaqCategoryLocale
} from "@/lib/faq-localization";
import { getFaqCategoriesForForm } from "@/lib/faq";
import { getAiLocalizationSettings } from "@/lib/settings/ai-localization-settings";

export default async function NewFaqPage() {
  await requireSuperAdmin("/admin/faqs/new");
  const [categories, aiSettings] = await Promise.all([
    getFaqCategoriesForForm(),
    getAiLocalizationSettings()
  ]);
  return (
    <AdminShell title="新增 FAQ" description="先完成一种语言的问题和答案，再保存草稿或发布。" callbackUrl="/admin/faqs/new">
      <div className="space-y-6">
        <FaqSubnav active="editor" />
        <FaqItemForm
          categories={categories.map((category) => ({
            id: category.id,
            name: resolveFaqCategoryLocale(category, "zh").name || category.name,
            isActive: category.isActive,
            localizedNames: Object.fromEntries(
              Object.entries(faqCategoryLocalesFromTranslations(category.translations))
                .map(([locale, value]) => [locale, value.name])
            )
          }))}
          aiStatus={{
            enabled: aiSettings.deepseek.enabled,
            hasApiKey: Boolean(aiSettings.deepseek.apiKey),
            model: aiSettings.deepseek.model
          }}
        />
      </div>
    </AdminShell>
  );
}
