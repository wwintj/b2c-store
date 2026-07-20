"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminToast } from "@/components/admin/admin-toast";
import { ProductPricingFields } from "@/components/admin/product-pricing-fields";
import { useAdminUnsavedChanges } from "@/components/admin/unsaved-changes-provider";
import { Button } from "@/components/ui/button";
import type { CurrencyCode } from "@/lib/currency";
import { saveProduct } from "@/lib/admin/catalog-actions";
import {
  firstProductSaveErrorField,
  initialProductSaveState,
  validateProductSaveForm
} from "@/lib/admin/product-save-validation";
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
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(saveProduct, initialProductSaveState);
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const [dismissedServerRevision, setDismissedServerRevision] = useState(0);
  const [toastId, setToastId] = useState(0);
  const { setHasUnsavedChanges } = useAdminUnsavedChanges();
  const serverErrorActive = state.revision > dismissedServerRevision && !state.ok;
  const fieldErrors = serverErrorActive ? state.fieldErrors ?? {} : clientErrors;

  function focusFirstError(errors: Record<string, string>) {
    const fieldName = firstProductSaveErrorField(errors);
    if (!fieldName) return;
    window.setTimeout(() => {
      const field = formRef.current?.elements.namedItem(fieldName);
      if (field instanceof HTMLElement) {
        field.scrollIntoView({ behavior: "smooth", block: "center" });
        field.focus({ preventScroll: true });
      }
    }, 0);
  }

  useEffect(() => {
    if (state.revision === 0) return;
    if (!state.ok) {
      setHasUnsavedChanges(true);
      setToastId(Date.now());
      focusFirstError(state.fieldErrors ?? {});
      return;
    }
    if (state.productId) {
      setHasUnsavedChanges(false);
      router.push(`/admin/products/${state.productId}/edit?saved=product_created`);
    }
  }, [router, setHasUnsavedChanges, state]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    const errors = validateProductSaveForm(new FormData(event.currentTarget), {
      requireProductId: false,
      enabledCurrencies,
      rates: currencyRates,
      validCategoryIds: new Set(categories.map((category) => category.id))
    });
    setClientErrors(errors);
    if (Object.keys(errors).length > 0) {
      event.preventDefault();
      setHasUnsavedChanges(true);
      setToastId(Date.now());
      focusFirstError(errors);
    }
  }

  const errorFor = (field: string) => fieldErrors[field];
  const errorClass = (field: string) => errorFor(field) ? "border-destructive ring-1 ring-destructive" : "";

  return (
    <div className="space-y-6">
      <AdminToast key={toastId} type="error" message={serverErrorActive ? state.formError : Object.keys(clientErrors).length ? "创建失败，请检查标红字段。" : undefined} />
      <section className="rounded-lg border border-blue-200 bg-blue-50/50 p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">Quick draft</p>
        <h1 className="mt-1 text-2xl font-semibold text-blue-950">快速创建产品草稿</h1>
        <p className="mt-2 max-w-3xl text-sm text-blue-900">
          这里只需要填写最基础的信息。创建成功后，你会进入完整编辑页继续完善产品图片、多语言详情、SEO、外贸落地页、询盘 CTA 和发布就绪检查。
        </p>
        <p className="mt-2 max-w-3xl text-sm font-medium text-blue-950">
          此页面只能创建草稿；产品发布必须在完整编辑页通过发布就绪检查后执行。
        </p>
      </section>

      <form
        ref={formRef}
        id="product-create-form"
        action={formAction}
        onSubmit={handleSubmit}
        onChange={() => {
          setClientErrors({});
          setDismissedServerRevision(state.revision);
          setHasUnsavedChanges(true);
        }}
        noValidate
        className="space-y-6"
      >
        <input type="hidden" name="intent" value="create" />
        <input type="hidden" name="status" value="DRAFT" />
        <input type="hidden" name="currency" value="USD" />
        <input type="hidden" name="description" value="" />
        <input type="hidden" name="sortOrder" value="0" />
        <input type="hidden" name="translation_en_seoTitle" value="" />
        <input type="hidden" name="translation_en_metaDescription" value="" />
        <input type="hidden" name="translation_en_focusKeyword" value="" />
        <input type="hidden" name="translation_en_seoTags" value="" />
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
            <label className="space-y-2 text-sm md:col-span-2">
              <span className="font-medium">产品类型 *</span>
              <select name="productType" defaultValue="PHYSICAL" aria-invalid={Boolean(errorFor("productType"))} aria-describedby={errorFor("productType") ? "create-productType-error" : undefined} className={`h-10 w-full rounded-md border bg-background px-3 ${errorClass("productType")}`}>
                <option value="PHYSICAL">实体产品</option>
                <option value="DIGITAL">数字产品</option>
                <option value="SERVICE">服务产品</option>
              </select>
              {errorFor("productType") ? <span id="create-productType-error" className="block text-xs text-destructive">{errorFor("productType")}</span> : null}
              <span className="block text-xs text-muted-foreground">后续编辑页会根据类型提示不同的详情完善方向。</span>
            </label>

            <label className="space-y-2 text-sm">
              <span className="font-medium">产品标题 *</span>
              <input name="title" aria-invalid={Boolean(errorFor("title"))} aria-describedby={errorFor("title") ? "create-title-error" : undefined} className={`h-10 w-full rounded-md border bg-background px-3 ${errorClass("title")}`} />
              {errorFor("title") ? <span id="create-title-error" className="block text-xs text-destructive">{errorFor("title")}</span> : null}
              <span className="block text-xs text-muted-foreground">默认英文/主产品标题，后续可在编辑页补充多语言。</span>
            </label>

            <label className="space-y-2 text-sm">
              <span className="font-medium">Slug *</span>
              <input name="translation_en_slug" aria-invalid={Boolean(errorFor("translation_en_slug"))} aria-describedby={errorFor("translation_en_slug") ? "create-slug-error" : "create-slug-help"} className={`h-10 w-full rounded-md border bg-background px-3 font-mono ${errorClass("translation_en_slug")}`} placeholder="product-url-slug" />
              {errorFor("translation_en_slug") ? <span id="create-slug-error" className="block text-xs text-destructive">{errorFor("translation_en_slug")}</span> : null}
              <span id="create-slug-help" className="block text-xs text-muted-foreground">产品 URL 只能使用小写英文、数字和单个短横线。</span>
            </label>

            <label className="space-y-2 text-sm md:col-span-2">
              <span className="font-medium">分类</span>
              <select name="categoryId" defaultValue="" aria-invalid={Boolean(errorFor("categoryId"))} aria-describedby={errorFor("categoryId") ? "create-category-error" : undefined} className={`h-10 w-full rounded-md border bg-background px-3 ${errorClass("categoryId")}`}>
                <option value="">未分类</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name || category.slug}
                  </option>
                ))}
              </select>
              {errorFor("categoryId") ? <span id="create-category-error" className="block text-xs text-destructive">{errorFor("categoryId")}</span> : null}
            </label>
          </div>
        </section>

        <ProductPricingFields
          basePrice="0.00"
          enabledCurrencies={enabledCurrencies}
          priceOverrides={undefined}
          rates={currencyRates}
          initialEntryCurrency={defaultCurrency}
          fieldErrors={fieldErrors}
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
              <input name="stockQuantity" type="number" min="0" defaultValue={0} aria-invalid={Boolean(errorFor("stockQuantity"))} aria-describedby={errorFor("stockQuantity") ? "create-stock-error" : undefined} className={`h-10 w-full rounded-md border bg-background px-3 ${errorClass("stockQuantity")}`} />
              {errorFor("stockQuantity") ? <span id="create-stock-error" className="block text-xs text-destructive">{errorFor("stockQuantity")}</span> : null}
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">低库存阈值</span>
              <input name="lowStockThreshold" type="number" min="0" defaultValue={5} aria-invalid={Boolean(errorFor("lowStockThreshold"))} aria-describedby={errorFor("lowStockThreshold") ? "create-low-stock-error" : undefined} className={`h-10 w-full rounded-md border bg-background px-3 ${errorClass("lowStockThreshold")}`} />
              {errorFor("lowStockThreshold") ? <span id="create-low-stock-error" className="block text-xs text-destructive">{errorFor("lowStockThreshold")}</span> : null}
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
            产品图片与媒体、多语言内容、SEO、外贸落地页、询盘 CTA、发布就绪检查都会在编辑页继续处理。
          </p>
        </section>

        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={pending}>
            {pending ? "正在创建…" : "创建产品并继续完善"}
          </Button>
          <Button asChild variant="outline" type="button">
            <Link href="/admin/products">返回全部产品</Link>
          </Button>
        </div>
      </form>
    </div>
  );
}
