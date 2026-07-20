"use client";

import Link from "next/link";
import { AlertCircle, CheckCircle2, Circle } from "lucide-react";
import { useActionState, useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import {
  buildProductCreateChecklist,
  type ProductCreateChecklistItem
} from "@/lib/admin/product-create-readiness";
import { defaultProductDetailSections } from "@/lib/product-detail-sections";
import { normalizeProductLocalizedSlug } from "@/lib/product-localized-seo";

type CategoryOption = {
  id: string;
  slug: string;
  name: string;
};

export const productCreateFormId = "product-create-form";

function ProductCreateSubmitButton({
  pending,
  label = "创建产品并继续完善",
  className
}: {
  pending: boolean;
  label?: string;
  className?: string;
}) {
  return (
    <Button type="submit" form={productCreateFormId} disabled={pending} className={className}>
      {pending ? "正在创建…" : label}
    </Button>
  );
}

function ChecklistRow({ item }: { item: ProductCreateChecklistItem }) {
  const Icon = item.required ? (item.complete ? CheckCircle2 : AlertCircle) : (item.complete ? CheckCircle2 : Circle);
  const colorClass = item.complete
    ? "text-emerald-700 dark:text-emerald-300"
    : item.required
      ? "text-amber-700 dark:text-amber-300"
      : "text-muted-foreground";

  return (
    <li className="flex items-center gap-3 rounded-md border bg-background px-3 py-2 text-sm">
      <Icon className={`h-4 w-4 shrink-0 ${colorClass}`} aria-hidden="true" />
      <span className="min-w-0 flex-1">{item.label}{item.required ? "" : "（可选）"}</span>
      <span className={`shrink-0 text-xs font-medium ${colorClass}`}>{item.status}</span>
    </li>
  );
}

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
  const [title, setTitle] = useState("");
  const [englishSlug, setEnglishSlug] = useState("");
  const [checklist, setChecklist] = useState<ProductCreateChecklistItem[]>([]);
  const { setHasUnsavedChanges } = useAdminUnsavedChanges();
  const serverErrorActive = state.revision > dismissedServerRevision && !state.ok;
  const fieldErrors = serverErrorActive ? state.fieldErrors ?? {} : clientErrors;
  const validationOptions = useMemo(() => ({
    requireProductId: false,
    enabledCurrencies,
    rates: currencyRates,
    validCategoryIds: new Set(categories.map((category) => category.id))
  }), [categories, currencyRates, enabledCurrencies]);

  const refreshChecklist = useCallback((overrides?: Record<string, string>) => {
    if (!formRef.current) return;
    const formData = new FormData(formRef.current);
    for (const [key, value] of Object.entries(overrides ?? {})) formData.set(key, value);
    setChecklist(buildProductCreateChecklist(formData, validationOptions));
  }, [validationOptions]);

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
    refreshChecklist();
  }, [refreshChecklist]);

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
    const errors = validateProductSaveForm(new FormData(event.currentTarget), validationOptions);
    setClientErrors(errors);
    if (Object.keys(errors).length > 0) {
      event.preventDefault();
      setHasUnsavedChanges(true);
      setToastId(Date.now());
      focusFirstError(errors);
    }
  }

  function handleFormChange() {
    setClientErrors({});
    setDismissedServerRevision(state.revision);
    setHasUnsavedChanges(true);
    refreshChecklist();
  }

  function generateEnglishSlug() {
    const nextSlug = normalizeProductLocalizedSlug(title);
    setEnglishSlug(nextSlug);
    setClientErrors((current) => {
      const next = { ...current };
      delete next.translation_en_slug;
      return next;
    });
    setDismissedServerRevision(state.revision);
    setHasUnsavedChanges(true);
    refreshChecklist({ translation_en_slug: nextSlug });
  }

  const errorFor = (field: string) => fieldErrors[field];
  const errorClass = (field: string) => errorFor(field) ? "border-destructive ring-1 ring-destructive" : "";

  return (
    <div>
      <AdminToast key={toastId} type="error" message={serverErrorActive ? state.formError : Object.keys(clientErrors).length ? "创建失败，请检查标红字段。" : undefined} />
      <form
        ref={formRef}
        id={productCreateFormId}
        action={formAction}
        onSubmit={handleSubmit}
        onChange={handleFormChange}
        noValidate
        className="space-y-6 pb-24 xl:pb-0"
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

        <div className="sticky top-0 z-20 rounded-lg border bg-background p-3 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div><p className="font-semibold">新增产品</p><p className="mt-0.5 text-xs text-muted-foreground">产品将以草稿状态创建</p></div>
            <div className="flex flex-wrap gap-2">
              <ProductCreateSubmitButton pending={pending} className="hidden xl:inline-flex" />
              <Button asChild variant="outline"><Link href="/admin/products">返回全部产品</Link></Button>
            </div>
          </div>
        </div>

        <section className="rounded-lg border border-blue-200 bg-blue-50/50 px-4 py-3 dark:border-blue-900 dark:bg-blue-950/30">
          <h2 className="text-sm font-semibold text-blue-950 dark:text-blue-100">快速创建草稿</h2>
          <p className="mt-1 text-sm leading-6 text-blue-900 dark:text-blue-200">这里只填写产品类型、标题、English Slug、分类、价格和基础库存。产品只会创建为草稿；创建成功后会自动进入完整编辑页，继续添加图片、多语言、SEO 和详情。</p>
        </section>

        <div className="grid items-start gap-6 xl:grid-cols-12">
          <div className="space-y-6 xl:col-span-8">
            <section className="rounded-md border bg-card p-5">
              <h2 className="text-lg font-semibold">产品基础信息</h2>
              <p className="mt-1 text-sm text-muted-foreground">填写创建草稿所需的基本产品信息。</p>
              <div className="mt-5 grid gap-4 lg:grid-cols-12">
                <label className="space-y-2 text-sm lg:col-span-5">
                  <span className="font-medium">产品类型 *</span>
                  <select name="productType" defaultValue="PHYSICAL" aria-invalid={Boolean(errorFor("productType"))} aria-describedby={errorFor("productType") ? "create-productType-error" : undefined} className={`h-10 w-full rounded-md border bg-background px-3 ${errorClass("productType")}`}>
                    <option value="PHYSICAL">实体产品</option>
                    <option value="DIGITAL">数字产品</option>
                    <option value="SERVICE">服务产品</option>
                  </select>
                  {errorFor("productType") ? <span id="create-productType-error" className="block text-xs text-destructive">{errorFor("productType")}</span> : null}
                  <span className="block text-xs text-muted-foreground">后续编辑页会根据类型提示不同的详情完善方向。</span>
                </label>

                <label className="space-y-2 text-sm lg:col-span-7">
                  <span className="font-medium">产品分类</span>
                  <select name="categoryId" defaultValue="" aria-invalid={Boolean(errorFor("categoryId"))} aria-describedby={errorFor("categoryId") ? "create-category-error" : undefined} className={`h-10 w-full rounded-md border bg-background px-3 ${errorClass("categoryId")}`}>
                    <option value="">未分类</option>
                    {categories.map((category) => <option key={category.id} value={category.id}>{category.name || category.slug}</option>)}
                  </select>
                  {errorFor("categoryId") ? <span id="create-category-error" className="block text-xs text-destructive">{errorFor("categoryId")}</span> : null}
                </label>

                <label className="space-y-2 text-sm lg:col-span-7">
                  <span className="font-medium">产品标题 *</span>
                  <input name="title" value={title} onChange={(event) => setTitle(event.target.value)} aria-invalid={Boolean(errorFor("title"))} aria-describedby={errorFor("title") ? "create-title-error" : undefined} className={`h-10 w-full rounded-md border bg-background px-3 ${errorClass("title")}`} />
                  {errorFor("title") ? <span id="create-title-error" className="block text-xs text-destructive">{errorFor("title")}</span> : null}
                  <span className="block text-xs text-muted-foreground">默认英文/主产品标题，后续可在编辑页补充多语言。</span>
                </label>

                <label className="space-y-2 text-sm lg:col-span-5">
                  <span className="font-medium">English Slug *</span>
                  <div className="flex gap-2"><input name="translation_en_slug" value={englishSlug} onChange={(event) => setEnglishSlug(event.target.value)} aria-invalid={Boolean(errorFor("translation_en_slug"))} aria-describedby={errorFor("translation_en_slug") ? "create-slug-error" : "create-slug-help"} className={`h-10 min-w-0 flex-1 rounded-md border bg-background px-3 font-mono ${errorClass("translation_en_slug")}`} placeholder="product-url-slug" /><Button type="button" variant="outline" className="shrink-0" title="根据产品标题生成 English Slug" aria-label="根据产品标题生成 English Slug" onClick={generateEnglishSlug}>生成</Button></div>
                  {errorFor("translation_en_slug") ? <span id="create-slug-error" className="block text-xs text-destructive">{errorFor("translation_en_slug")}</span> : null}
                  <span id="create-slug-help" className="block text-xs text-muted-foreground">产品 URL 只能使用小写英文、数字和单个短横线。</span>
                </label>

                <label className="space-y-2 text-sm lg:col-span-12">
                  <span className="font-medium">简短描述（可选）</span>
                  <textarea name="shortDescription" className="min-h-28 w-full rounded-md border bg-background px-3 py-2" />
                  <span className="block text-xs text-muted-foreground">用于产品列表和详情页摘要。完整描述和多语言内容可在创建后继续完善。</span>
                </label>
              </div>
            </section>

            <ProductPricingFields variant="create" basePrice="0.00" enabledCurrencies={enabledCurrencies} priceOverrides={undefined} rates={currencyRates} initialEntryCurrency={defaultCurrency} fieldErrors={fieldErrors} />

            <section className="rounded-md border bg-card p-5">
              <h2 className="text-lg font-semibold">库存设置</h2>
              <p className="mt-1 text-sm text-muted-foreground">库存主要适用于实体产品。数字产品和服务产品可在完整编辑页继续调整。</p>
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <label className="flex items-center gap-3 rounded-md border bg-background p-3 text-sm"><input name="trackInventory" type="checkbox" defaultChecked className="h-4 w-4" /><span><span className="block font-medium">追踪库存</span><span className="text-xs text-muted-foreground">默认开启，实体产品建议保持开启。</span></span></label>
                <label className="flex items-center gap-3 rounded-md border bg-background p-3 text-sm"><input name="allowBackorder" type="checkbox" className="h-4 w-4" /><span><span className="block font-medium">允许缺货下单</span><span className="text-xs text-muted-foreground">开启后库存不足仍可购买。</span></span></label>
                <label className="space-y-2 text-sm"><span className="font-medium">库存数量</span><input name="stockQuantity" type="number" min="0" defaultValue={0} aria-invalid={Boolean(errorFor("stockQuantity"))} aria-describedby={errorFor("stockQuantity") ? "create-stock-error" : undefined} className={`h-10 w-full rounded-md border bg-background px-3 ${errorClass("stockQuantity")}`} />{errorFor("stockQuantity") ? <span id="create-stock-error" className="block text-xs text-destructive">{errorFor("stockQuantity")}</span> : null}</label>
                <label className="space-y-2 text-sm"><span className="font-medium">低库存阈值</span><input name="lowStockThreshold" type="number" min="0" defaultValue={5} aria-invalid={Boolean(errorFor("lowStockThreshold"))} aria-describedby={errorFor("lowStockThreshold") ? "create-low-stock-error" : undefined} className={`h-10 w-full rounded-md border bg-background px-3 ${errorClass("lowStockThreshold")}`} />{errorFor("lowStockThreshold") ? <span id="create-low-stock-error" className="block text-xs text-destructive">{errorFor("lowStockThreshold")}</span> : null}</label>
              </div>
            </section>
          </div>

          <aside className="xl:col-span-4">
            <section className="rounded-md border bg-card p-5 xl:sticky xl:top-24">
              <h2 className="text-lg font-semibold">创建前检查</h2>
              <p className="mt-1 text-sm text-muted-foreground">确认创建草稿所需的必要信息。</p>
              <ul className="mt-4 space-y-2" aria-live="polite">{checklist.map((item) => <ChecklistRow key={item.key} item={item} />)}</ul>
              <p className="mt-5 rounded-md bg-muted/40 p-3 text-sm leading-6">产品将以草稿状态创建，不会立即在前台展示。</p>
              <div className="mt-4 hidden space-y-2 xl:block">
                <ProductCreateSubmitButton pending={pending} className="w-full" />
                <Button asChild variant="outline" className="w-full"><Link href="/admin/products">返回全部产品</Link></Button>
              </div>
            </section>
          </aside>
        </div>

        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 px-4 pt-3 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] backdrop-blur [padding-bottom:calc(env(safe-area-inset-bottom)+0.75rem)] xl:hidden">
          <div className="mx-auto flex max-w-screen-sm items-center justify-between gap-3"><span className="text-sm font-medium">将创建为草稿</span><ProductCreateSubmitButton pending={pending} label="创建并继续" /></div>
        </div>
      </form>
    </div>
  );
}
