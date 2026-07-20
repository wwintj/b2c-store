import { notFound } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { ProductForm } from "@/components/admin/product-form";
import { safeAdminProductsReturnTo } from "@/lib/admin/admin-product-list";
import { getProductEditData, readProductAdminTranslation } from "@/lib/admin/product-edit-data";

const savedMessages: Record<string, string> = {
  product_created: "产品草稿已创建，可以继续完善。",
  product_saved: "產品已保存。",
  image_uploaded: "產品圖片上傳成功。",
  image_deleted: "產品圖片已刪除。",
  media_deleted: "媒體檔案已刪除。",
  primary_image_saved: "主圖已更新。",
  image_sort_saved: "圖片排序已保存。"
};

const errorMessages: Record<string, string> = {
  missing_required_fields: "請填寫必填欄位。",
  unsupported_file_type: "上傳檔案類型不支援。",
  file_too_large: "上傳檔案超過大小限制。",
  invalid_file_content: "圖片內容驗證失敗。",
  media_not_found: "找不到指定圖片或媒體。",
  invalid_price_entry: "主价格的币种或金额无效。",
  invalid_price_override: "手动覆盖价必须是不小于 0 的有效金额。",
  publish_blocked: "该产品还有阻塞项。请先查看发布就绪检查并处理问题，或在编辑页确认强制上架。"
};

function productErrorMessage(error?: string) {
  if (!error) return undefined;
  if (error.startsWith("missing_exchange_rate_")) {
    const currency = error.replace("missing_exchange_rate_", "");
    return `缺少 ${currency} 汇率，无法反算 USD 基础价格。请先在货币与汇率设置中配置汇率。`;
  }
  return errorMessages[error] ?? "操作失敗，請稍後再試。";
}

export default async function EditProductPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; error?: string; returnTo?: string }>;
}) {
  noStore();

  const [{ id }, statusParams] = await Promise.all([params, searchParams]);
  const data = await getProductEditData(id);

  if (!data) {
    notFound();
  }

  return (
    <AdminShell title="編輯產品" description="編輯產品基礎資訊、SEO 設定和媒體檔案。">
      <AdminToast
        type={statusParams.error ? "error" : "success"}
        clearQueryParams={["saved", "error"]}
        message={
          statusParams.error
            ? productErrorMessage(statusParams.error)
            : statusParams.saved
              ? savedMessages[statusParams.saved]
              : undefined
        }
      />
      <ProductForm
        product={data.formValue}
        enabledCurrencies={data.currencySettings.enabledCurrencies}
        currencyRates={data.currencySettings.rates}
        defaultCurrency={data.currencySettings.defaultCurrency}
        cartEnabled={data.cartSettings.enabled}
        enabledLocales={data.siteLanguageSettings.enabledLocales}
        defaultLocale={data.siteLanguageSettings.defaultLocale}
        productListHref={safeAdminProductsReturnTo(statusParams.returnTo)}
        contactReadiness={data.contactReadiness}
        categories={data.categories.map((category) => ({
          id: category.id,
          slug: category.slug,
          name: `${readProductAdminTranslation(category.translations)?.name ?? category.slug}${
            category.isActive ? "" : "（已停用，当前使用）"
          }`
        }))}
      />
    </AdminShell>
  );
}
