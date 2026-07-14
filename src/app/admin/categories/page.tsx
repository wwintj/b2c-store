import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { CategoryAiLocalizationPanel } from "@/components/admin/category-ai-localization-panel";
import { Button } from "@/components/ui/button";
import {
  deleteCategory,
  saveCategory,
  toggleCategoryStatus
} from "@/lib/admin/catalog-actions";
import type { Locale } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";

const errorMessages: Record<string, string> = {
  missing_required_fields: "請填寫名稱和 slug。",
  slug_exists: "slug 已存在，請更換一個。",
  category_has_products: "該分類下已有產品，不能刪除。"
};

const savedMessages: Record<string, string> = {
  category_created: "分類已建立。",
  category_saved: "分類已保存。",
  category_deleted: "分類已刪除。",
  category_enabled: "分類已啟用。",
  category_disabled: "分類已停用。"
};

function categoryName(category: {
  slug: string;
  translations: Array<{ name: string; description: string | null; locale: string }>;
}) {
  return (
    category.translations.find((item) => item.locale === "en") ??
    category.translations[0]
  );
}

const translationLocales: Array<{ locale: Exclude<Locale, "en">; label: string }> = [
  { locale: "zh", label: "中文" },
  { locale: "es", label: "Español" },
  { locale: "fr", label: "Français" },
  { locale: "ru", label: "Русский" },
  { locale: "ar", label: "العربية" }
];

function translationFor(
  translations: Array<{ name: string; description: string | null; locale: string }>,
  locale: Locale
) {
  return translations.find((item) => item.locale === locale);
}

export default async function AdminCategoriesPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  noStore();

  const { error, saved } = await searchParams;
  const categories = await prisma.category.findMany({
    include: {
      translations: true,
      _count: {
        select: {
          products: true
        }
      }
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }]
  });

  return (
    <AdminShell title="分類管理" description="管理前台產品分類，可新增、編輯、啟用、停用和刪除。">
      <div className="space-y-8">
        {error ? (
          <div className="rounded-md border bg-muted p-3 text-sm text-muted-foreground">
            {errorMessages[error] ?? "操作失敗，請稍後再試。"}
          </div>
        ) : null}
        <AdminToast
          type={error ? "error" : "success"}
          message={error ? errorMessages[error] ?? "操作失敗，請稍後再試。" : saved ? savedMessages[saved] : undefined}
        />

        <section className="rounded-md border bg-card p-5">
          <h2 className="text-lg font-semibold">新增分類</h2>
          <form action={saveCategory} className="mt-4 grid gap-4 md:grid-cols-2">
            <CategoryAiLocalizationPanel />
            <input name="name" placeholder="英文 / 預設名稱" className="h-10 rounded-md border bg-background px-3" required />
            <input name="slug" placeholder="slug" className="h-10 rounded-md border bg-background px-3" required />
            <textarea name="description" placeholder="英文 / 預設描述" className="min-h-24 rounded-md border bg-background px-3 py-2 md:col-span-2" />
            <div className="space-y-4 rounded-md border bg-muted/20 p-4 md:col-span-2">
              <h3 className="text-sm font-semibold">多語言名稱與描述</h3>
              {translationLocales.map(({ locale, label }) => (
                <fieldset key={locale} className="grid gap-3 rounded-md border bg-background p-3 md:grid-cols-2">
                  <legend className="px-1 text-sm font-medium">{label}</legend>
                  <input
                    name={`translation_${locale}_name`}
                    placeholder={`${label}名稱`}
                    className="h-10 rounded-md border bg-background px-3"
                  />
                  <textarea
                    name={`translation_${locale}_description`}
                    placeholder={`${label}描述`}
                    className="min-h-20 rounded-md border bg-background px-3 py-2 md:col-span-2"
                  />
                </fieldset>
              ))}
            </div>
            <input name="sortOrder" type="number" defaultValue="0" placeholder="排序" className="h-10 rounded-md border bg-background px-3" />
            <select name="status" defaultValue="active" className="h-10 rounded-md border bg-background px-3">
              <option value="active">啟用</option>
              <option value="disabled">停用</option>
            </select>
            <div className="md:col-span-2">
              <Button type="submit">儲存</Button>
            </div>
          </form>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-semibold">分類列表</h2>
          {categories.length === 0 ? (
            <p className="rounded-md border p-5 text-sm text-muted-foreground">暫無記錄</p>
          ) : (
            <div className="overflow-x-auto rounded-md border">
              <table className="min-w-[980px] w-full text-left text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="px-3 py-2 font-medium">名稱</th>
                    <th className="px-3 py-2 font-medium">slug</th>
                    <th className="px-3 py-2 font-medium">狀態</th>
                    <th className="px-3 py-2 font-medium">排序</th>
                    <th className="px-3 py-2 font-medium">建立時間</th>
                    <th className="px-3 py-2 font-medium">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((category) => {
                    const translation = categoryName(category);

                    return (
                      <tr key={category.id} className="border-t align-top">
                        <td className="px-3 py-3">{translation?.name ?? category.slug}</td>
                        <td className="px-3 py-3">{category.slug}</td>
                        <td className="px-3 py-3">{category.isActive ? "啟用" : "停用"}</td>
                        <td className="px-3 py-3">{category.sortOrder}</td>
                        <td className="px-3 py-3">{category.createdAt.toLocaleString("zh-TW")}</td>
                        <td className="space-y-3 px-3 py-3">
                          <details>
                            <summary className="cursor-pointer text-primary">編輯分類</summary>
                            <form action={saveCategory} className="mt-3 grid gap-3 rounded-md bg-muted/30 p-3">
                              <input type="hidden" name="id" value={category.id} />
                              <input name="name" defaultValue={translation?.name ?? ""} className="h-9 rounded-md border bg-background px-2" required />
                              <input name="slug" defaultValue={category.slug} className="h-9 rounded-md border bg-background px-2" required />
                              <textarea name="description" defaultValue={translation?.description ?? ""} className="min-h-20 rounded-md border bg-background px-2 py-2" />
                              <div className="space-y-3 rounded-md border bg-background p-3">
                                <h4 className="text-sm font-semibold">多語言內容</h4>
                                {translationLocales.map(({ locale, label }) => {
                                  const localized = translationFor(category.translations, locale);

                                  return (
                                    <fieldset key={locale} className="grid gap-2 rounded-md border p-3">
                                      <legend className="px-1 text-xs font-medium">{label}</legend>
                                      <input
                                        name={`translation_${locale}_name`}
                                        defaultValue={localized?.name ?? ""}
                                        placeholder={`${label}名稱`}
                                        className="h-9 rounded-md border bg-background px-2"
                                      />
                                      <textarea
                                        name={`translation_${locale}_description`}
                                        defaultValue={localized?.description ?? ""}
                                        placeholder={`${label}描述`}
                                        className="min-h-16 rounded-md border bg-background px-2 py-2"
                                      />
                                    </fieldset>
                                  );
                                })}
                              </div>
                              <input name="sortOrder" type="number" defaultValue={category.sortOrder} className="h-9 rounded-md border bg-background px-2" />
                              <select name="status" defaultValue={category.isActive ? "active" : "disabled"} className="h-9 rounded-md border bg-background px-2">
                                <option value="active">啟用</option>
                                <option value="disabled">停用</option>
                              </select>
                              <Button type="submit" size="sm">儲存</Button>
                            </form>
                          </details>
                          <div className="flex flex-wrap gap-2">
                            <form action={toggleCategoryStatus}>
                              <input type="hidden" name="id" value={category.id} />
                              <input type="hidden" name="isActive" value={String(!category.isActive)} />
                              <Button type="submit" variant="outline" size="sm">
                                {category.isActive ? "停用" : "啟用"}
                              </Button>
                            </form>
                            <form action={deleteCategory}>
                              <input type="hidden" name="id" value={category.id} />
                              <Button type="submit" variant="destructive" size="sm" disabled={category._count.products > 0}>
                                刪除
                              </Button>
                            </form>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
