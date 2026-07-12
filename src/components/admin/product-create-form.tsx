import Link from "next/link";
import { PendingSubmitButton } from "@/components/admin/pending-submit-button";
import { ProductPricingFields } from "@/components/admin/product-pricing-fields";
import { Button } from "@/components/ui/button";
import type { CurrencyCode } from "@/lib/currency";
import { saveProduct } from "@/lib/admin/catalog-actions";
import { defaultProductDetailSections } from "@/lib/product-detail-sections";

type CategoryOption = {
  id: string;
  slug: string;
  name: string;
};

export function ProductCreateForm({
  categories,
  enabledCurrencies = ["USD"],
  currencyRates = { USD: 1 },
  defaultCurrency = "USD"
}: {
  categories: CategoryOption[];
  enabledCurrencies?: CurrencyCode[];
  currencyRates?: Partial<Record<CurrencyCode, number>>;
  defaultCurrency?: CurrencyCode;
}) {
  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-blue-200 bg-blue-50/50 p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">Quick draft</p>
        <h1 className="mt-1 text-2xl font-semibold text-blue-950">快速创建产品草稿</h1>
        <p className="mt-2 max-w-3xl text-sm text-blue-900">
          这里只需要填写最基础的信息。创建成功后，你会进入完整编辑页继续完善产品图片、多语言详情、SEO、外贸落地页、询盘 CTA 和发布检查。
        </p>
      </section>

      <form id="product-create-form" action={saveProduct} className="space-y-6">
        <input type="hidden" name="currency" value="USD" />
        <input type="hidden" name="description" value="" />
        <input type="hidden" name="sortOrder" value="0" />
        <input type="hidden" name="seoTitle" value="" />
        <input type="hidden" name="seoDescription" value="" />
        <input type="hidden" name="seoFocusKeyword" value="" />
        <input type="hidden" name="seoTags" value="" />
        <input type="hidden" name="inquiryEnabled" value="on" />
        <input type="hidden" name="inquiryTitle" value={defaultProductDetailSections.inquiry.title} />
        <input type="hidden" name="inquiryDescription" value={defaultProductDetailSections.inquiry.description} />
        <input type="hidden" name="inquiryButtonText" value={defaultProductDetailSections.inquiry.buttonText} />
        <input type="hidden" name="inquiryButtonLink" value={defaultProductDetailSections.inquiry.buttonLink} />
        <input type="hidden" name="inquiryShowContactButton" value="on" />

        <section className="rounded-md border bg-card p-5">
          <h2 className="text-lg font-semibold">基础信息</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            先创建草稿，后续再到编辑页补齐图片、完整详情、多语言和 SEO。
          </p>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <label className="space-y-2 text-sm">
              <span className="font-medium">产品类型 *</span>
              <select name="productType" defaultValue="PHYSICAL" className="h-10 w-full rounded-md border bg-background px-3">
                <option value="PHYSICAL">实体产品</option>
                <option value="DIGITAL">数字产品</option>
                <option value="SERVICE">服务产品</option>
              </select>
              <span className="block text-xs text-muted-foreground">后续编辑页会根据类型提示不同的详情完善方向。</span>
            </label>

            <label className="space-y-2 text-sm">
              <span className="font-medium">状态</span>
              <select name="status" defaultValue="DRAFT" className="h-10 w-full rounded-md border bg-background px-3">
                <option value="DRAFT">草稿</option>
                <option value="ACTIVE">上架</option>
                <option value="ARCHIVED">封存</option>
              </select>
              <span className="block text-xs text-muted-foreground">建议先创建草稿，完善后再上架。</span>
            </label>

            <label className="space-y-2 text-sm">
              <span className="font-medium">产品标题 *</span>
              <input name="title" required className="h-10 w-full rounded-md border bg-background px-3" />
              <span className="block text-xs text-muted-foreground">默认英文/主产品标题，后续可在编辑页补充多语言。</span>
            </label>

            <label className="space-y-2 text-sm">
              <span className="font-medium">Slug *</span>
              <input name="slug" required className="h-10 w-full rounded-md border bg-background px-3 font-mono" placeholder="product-url-slug" />
              <span className="block text-xs text-muted-foreground">产品 URL 使用的小写英文、数字和短横线。</span>
            </label>

            <label className="space-y-2 text-sm md:col-span-2">
              <span className="font-medium">分类</span>
              <select name="categoryId" defaultValue="" className="h-10 w-full rounded-md border bg-background px-3">
                <option value="">未分类</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name || category.slug}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        <ProductPricingFields
          basePrice="0.00"
          enabledCurrencies={enabledCurrencies}
          priceOverrides={undefined}
          rates={currencyRates}
          initialEntryCurrency={defaultCurrency}
        />

        <details className="rounded-md border bg-card">
          <summary className="cursor-pointer px-5 py-4 text-lg font-semibold">库存基础设置</summary>
          <div className="grid gap-4 border-t p-5 md:grid-cols-2">
            <label className="flex items-center gap-3 rounded-md border bg-background p-3 text-sm">
              <input name="trackInventory" type="checkbox" defaultChecked className="h-4 w-4" />
              <span>
                <span className="block font-medium">追踪库存</span>
                <span className="text-xs text-muted-foreground">默认开启，实体产品建议保持开启。</span>
              </span>
            </label>
            <label className="flex items-center gap-3 rounded-md border bg-background p-3 text-sm">
              <input name="allowBackorder" type="checkbox" className="h-4 w-4" />
              <span>
                <span className="block font-medium">允许缺货下单</span>
                <span className="text-xs text-muted-foreground">开启后库存不足仍可购买。</span>
              </span>
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">库存数量</span>
              <input name="stockQuantity" type="number" min="0" defaultValue={0} className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">低库存阈值</span>
              <input name="lowStockThreshold" type="number" min="0" defaultValue={5} className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
          </div>
        </details>

        <section className="rounded-md border bg-card p-5">
          <h2 className="text-lg font-semibold">简短描述（可选）</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            可先写一句产品简介。完整详情、多语言内容和 SEO 请创建后在编辑页完善。
          </p>
          <textarea name="shortDescription" rows={4} className="mt-4 w-full rounded-md border bg-background px-3 py-2" />
        </section>

        <section className="rounded-md border bg-muted/30 p-5">
          <h2 className="text-lg font-semibold">创建后可继续完善</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            产品图片与媒体、多语言内容、SEO、外贸落地页、询盘 CTA、发布检查都会在编辑页继续处理。
          </p>
        </section>

        <div className="flex flex-wrap gap-3">
          <PendingSubmitButton pendingLabel="创建中..." variant="default" size="default">
            创建产品并继续完善
          </PendingSubmitButton>
          <Button asChild variant="outline" type="button">
            <Link href="/admin/products">返回全部产品</Link>
          </Button>
        </div>
      </form>
    </div>
  );
}
