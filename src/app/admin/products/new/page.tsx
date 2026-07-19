import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { ProductCreateForm } from "@/components/admin/product-create-form";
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
    <AdminShell title="新增產品" description="快速创建产品草稿，保存后进入完整编辑页继续完善。">
      <AdminToast type="error" message={errorMessage} clearQueryParams={["error"]} />
      <ProductCreateForm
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
