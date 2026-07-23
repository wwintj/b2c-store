import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import {
  FaqItemForm,
  type FaqItemFormData
} from "@/components/admin/faq-item-form";
import { FaqSubnav } from "@/components/admin/faq-subnav";
import { requireSuperAdmin } from "@/lib/auth/guards";
import {
  faqItemLocalesFromTranslations,
  faqCategoryLocalesFromTranslations,
  faqLocales,
  resolveFaqCategoryLocale,
  resolveFaqItemLocale
} from "@/lib/faq-localization";
import { getFaqItemForEdit } from "@/lib/faq";
import { getAiLocalizationSettings } from "@/lib/settings/ai-localization-settings";

export default async function EditFaqPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireSuperAdmin(`/admin/faqs/${id}`);
  const [{ item, categories }, aiSettings] = await Promise.all([
    getFaqItemForEdit(id),
    getAiLocalizationSettings()
  ]);
  if (!item) notFound();

  const formData: FaqItemFormData = {
    id: item.id,
    categoryId: item.categoryId || "",
    sortOrder: item.sortOrder,
    isPublished: item.isPublished,
    legacyQuestion: item.question,
    legacyAnswer: item.answer,
    translations: faqItemLocalesFromTranslations(item.translations),
    fallbackValues: Object.fromEntries(
      faqLocales.map((locale) => {
        const resolved = resolveFaqItemLocale(item, locale);
        return [locale, {
          question: resolved.question,
          answer: resolved.answer,
          source: resolved.resolvedLocale === locale
            ? "当前语言"
            : resolved.resolvedLocale === "en"
              ? "English 回退"
              : resolved.resolvedLocale === "legacy"
                ? "Legacy 旧内容"
                : "无"
        }];
      })
    ) as FaqItemFormData["fallbackValues"]
  };

  return (
    <AdminShell title="编辑 FAQ" description="管理多语言 FAQ 内容、分类、排序和发布状态。" callbackUrl={`/admin/faqs/${id}`}>
      <div className="space-y-6">
        <FaqSubnav active="editor" />
        <FaqItemForm
          item={formData}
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
