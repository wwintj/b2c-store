import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { ProductForm } from "@/components/admin/product-form";
import { AdminToast } from "@/components/admin/admin-toast";
import { prisma } from "@/lib/prisma";
import { getCurrencySettings } from "@/lib/settings/currency-settings";

function readTranslation<T extends { locale: string; name: string }>(items: T[]) {
  return items.find((item) => item.locale === "en") ?? items[0];
}

export default async function NewProductPage({ searchParams }: { searchParams?: Promise<{ error?: string }> }) {
  noStore();

  const error = (await searchParams)?.error;
  const errorMessage = error?.startsWith("missing_exchange_rate_")
    ? `缺少 ${error.replace("missing_exchange_rate_", "")} 汇率，无法反算 USD 基础价格。请先在货币与汇率设置中配置汇率。`
    : error === "invalid_price_entry"
      ? "主价格的币种或金额无效。"
      : error === "invalid_price_override"
        ? "手动覆盖价必须是不小于 0 的有效金额。"
        : error
          ? "操作失败，请稍后再试。"
          : undefined;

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
      <AdminToast type="error" message={errorMessage} />
      <ProductForm
        enabledCurrencies={currencySettings.enabledCurrencies}
        currencyRates={currencySettings.rates}
        defaultCurrency={currencySettings.defaultCurrency}
        categories={categories.map((category) => ({
          id: category.id,
          slug: category.slug,
          name: readTranslation(category.translations)?.name ?? category.slug
        }))}
      />
    </AdminShell>
  );
}
