import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { ProductForm } from "@/components/admin/product-form";
import { prisma } from "@/lib/prisma";
import { getCurrencySettings } from "@/lib/settings/currency-settings";

function readTranslation<T extends { locale: string; name: string }>(items: T[]) {
  return items.find((item) => item.locale === "en") ?? items[0];
}

export default async function NewProductPage() {
  noStore();

  const [categories, currencySettings] = await Promise.all([prisma.category.findMany({
    where: {
      isActive: true
    },
    include: {
      translations: true
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }]
  }), getCurrencySettings()]);

  return (
    <AdminShell title="新增產品" description="建立實體、數位或服務型產品的基礎資料。">
      <ProductForm
        enabledCurrencies={currencySettings.enabledCurrencies}
        categories={categories.map((category) => ({
          id: category.id,
          slug: category.slug,
          name: readTranslation(category.translations)?.name ?? category.slug
        }))}
      />
    </AdminShell>
  );
}
