/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { CopyMediaSnippetButton } from "@/components/admin/copy-media-snippet-button";
import { PendingSubmitButton } from "@/components/admin/pending-submit-button";
import { ProductContentEditor } from "@/components/admin/product-content-editor";
import { ProductFormProgress } from "@/components/admin/product-form-progress";
import { ProductImageUploadForm } from "@/components/admin/product-image-upload-form";
import { ProductMediaFields } from "@/components/admin/product-media-fields";
import { ProductPricingFields } from "@/components/admin/product-pricing-fields";
import { Button } from "@/components/ui/button";
import {
  deleteProductMedia,
  moveProductImage,
  saveProduct,
  setPrimaryProductImage
} from "@/lib/admin/catalog-actions";
import type { Locale } from "@/i18n/routing";
import type { CurrencyCode } from "@/lib/currency";

type CategoryOption = {
  id: string;
  slug: string;
  name: string;
};

type ProductMediaItem = {
  id: string;
  kind: "video" | "attachment";
  fileName: string;
  url: string;
  source?: "mediaLibrary";
  contentType?: string;
};

export type ProductFormValue = {
  id?: string;
  title?: string;
  slug?: string;
  productType?: string;
  categoryId?: string;
  basePrice?: string;
  currency?: string;
  priceOverrides?: Partial<Record<CurrencyCode, bigint>>;
  shortDescription?: string;
  description?: string;
  status?: string;
  imageUrl?: string;
  sortOrder?: number;
  seoTitle?: string;
  seoDescription?: string;
  seoFocusKeyword?: string;
  seoTags?: string;
  stockQuantity?: number;
  trackInventory?: boolean;
  allowBackorder?: boolean;
  lowStockThreshold?: number;
  isPinned?: boolean;
  images?: Array<{ id: string; url: string; alt: string | null; fileName?: string; isPrimary?: boolean; sortOrder?: number; source?: "mediaLibrary" }>;
  media?: ProductMediaItem[];
  translations?: Partial<Record<Locale, {
    name?: string | null;
    shortDescription?: string | null;
    description?: string | null;
  }>>;
};

export function ProductForm({
  product,
  categories,
  enabledCurrencies = ["USD"],
  currencyRates = { USD: 1 },
  defaultCurrency = "USD"
}: {
  product?: ProductFormValue;
  categories: CategoryOption[];
  enabledCurrencies?: CurrencyCode[];
  currencyRates?: Partial<Record<CurrencyCode, number>>;
  defaultCurrency?: CurrencyCode;
}) {
  const localizedValues = Object.fromEntries((["en", "zh", "es", "fr", "ru", "ar"] as Locale[]).map((locale) => {
    if (locale === "en") return [locale, { name: product?.title ?? "", shortDescription: product?.shortDescription ?? "", description: product?.description ?? "" }];
    const translation = product?.translations?.[locale];
    return [locale, { name: translation?.name ?? "", shortDescription: translation?.shortDescription ?? "", description: translation?.description ?? "" }];
  })) as Record<Locale, { name: string; shortDescription: string; description: string }>;
  const hasPrimaryImage = Boolean(product?.images?.some((image) => image.isPrimary) || product?.imageUrl);
  const hasImageAlt = Boolean(product?.images?.length && product.images.every((image) => image.alt?.trim()));

  return (
    <div className="space-y-8">
      <header className="sticky top-20 z-20 rounded-lg border bg-background/95 p-4 shadow-sm backdrop-blur">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"><div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{product?.status === "ACTIVE" ? "已上架" : product?.status === "ARCHIVED" ? "已封存" : "草稿"}</p><h1 className="mt-1 text-xl font-semibold">{product?.title || "新增产品"}</h1></div><div className="flex flex-wrap gap-2"><Button type="submit" form="product-form">保存产品</Button>{product?.id && product.slug ? <Button asChild type="button" variant="outline"><Link href={`/products/${product.slug}`} target="_blank">前台预览</Link></Button> : <Button type="button" variant="outline" disabled>保存后预览</Button>}</div></div>
        <nav className="mt-4 flex gap-2 overflow-x-auto pb-1 text-sm" aria-label="产品表单区块导航">{[["basic", "基础信息"], ["content", "多语言内容"], ["pricing", "价格"], ["inventory", "类型与库存"], ["seo", "SEO"], ["media", "媒体"]].map(([id, label]) => <a key={id} href={`#${id}`} className="whitespace-nowrap rounded-full border px-3 py-1.5 text-muted-foreground hover:border-primary hover:text-primary">{label}</a>)}</nav>
      </header>
      <ProductFormProgress hasPrimaryImage={hasPrimaryImage} hasImageAlt={hasImageAlt} />

      <form id="product-form" action={saveProduct} className="space-y-8" encType="multipart/form-data">
        {product?.id ? <input type="hidden" name="id" value={product.id} /> : null}
        <section id="basic" className="scroll-mt-28 rounded-md border bg-card p-5">
          <h2 className="text-lg font-semibold">基础信息与发布</h2>
          <p className="mt-1 text-sm text-muted-foreground">先确定产品类型、链接、分类和发布状态；标题及描述在下一节按语言维护。</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="space-y-2 text-sm">
              <span className="font-medium">产品类型 *</span>
              <select name="productType" defaultValue={product?.productType ?? "PHYSICAL"} className="h-10 w-full rounded-md border bg-background px-3">
                <option value="PHYSICAL">實體產品</option>
                <option value="DIGITAL">數位產品</option>
                <option value="SERVICE">服務產品</option>
              </select>
              <span className="block text-xs text-muted-foreground">
                产品类型会推荐对应详情模板。数字产品关注交付，服务产品关注预约，实体产品关注库存和发货。
              </span>
            </label>
            <label className="space-y-2 text-sm"><span className="font-medium">Permalink / Slug *</span><input name="slug" defaultValue={product?.slug ?? ""} className="h-10 w-full rounded-md border bg-background px-3 font-mono" required /><span className="block text-xs text-muted-foreground">用于产品 URL，仅建议使用小写英文、数字和短横线。</span></label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">分類</span>
              <select name="categoryId" defaultValue={product?.categoryId ?? ""} className="h-10 w-full rounded-md border bg-background px-3">
                <option value="">未分類</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name || category.slug}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">狀態</span>
              <select name="status" defaultValue={product?.status ?? "DRAFT"} className="h-10 w-full rounded-md border bg-background px-3">
                <option value="DRAFT">草稿</option>
                <option value="ACTIVE">上架</option>
                <option value="ARCHIVED">封存</option>
              </select>
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">排序 sortOrder</span>
              <input name="sortOrder" type="number" defaultValue={product?.sortOrder ?? 0} className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
          </div>
        </section>

        <ProductContentEditor initialProductType={product?.productType ?? "PHYSICAL"} values={localizedValues} />

        <input type="hidden" name="currency" value="USD" />
        <div id="pricing" className="scroll-mt-28"><ProductPricingFields basePrice={product?.basePrice ?? "0.00"} enabledCurrencies={enabledCurrencies} priceOverrides={product?.priceOverrides} rates={currencyRates} initialEntryCurrency={typeof product?.priceOverrides?.CNY === "bigint" ? "CNY" : product?.id ? "USD" : defaultCurrency} /></div>

        <section id="inventory" className="scroll-mt-28 rounded-md border bg-card p-5">
          <h2 className="text-lg font-semibold">产品类型与库存设置</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            啟用庫存追蹤後，系統會在加入購物車、下單和支付確認時校驗庫存。不允許缺貨下單時，庫存不足的商品不能購買。
          </p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="flex items-center gap-3 rounded-md border bg-background p-3 text-sm">
              <input
                name="trackInventory"
                type="checkbox"
                defaultChecked={product?.trackInventory ?? true}
                className="h-4 w-4"
              />
              <span>
                <span className="block font-medium">追蹤庫存</span>
                <span className="text-xs text-muted-foreground">虛擬商品和服務商品可按需要關閉。</span>
              </span>
            </label>
            <label className="flex items-center gap-3 rounded-md border bg-background p-3 text-sm">
              <input
                name="isPinned"
                type="checkbox"
                defaultChecked={product?.isPinned ?? false}
                className="h-4 w-4"
              />
              <span>
                <span className="block font-medium">置頂產品</span>
                <span className="text-xs text-muted-foreground">置頂產品會在前台產品列表和分類列表中優先顯示。</span>
              </span>
            </label>
            <label className="flex items-center gap-3 rounded-md border bg-background p-3 text-sm">
              <input
                name="allowBackorder"
                type="checkbox"
                defaultChecked={product?.allowBackorder ?? false}
                className="h-4 w-4"
              />
              <span>
                <span className="block font-medium">允許缺貨下單</span>
                <span className="text-xs text-muted-foreground">開啟後庫存不足仍可購買。</span>
              </span>
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">庫存數量</span>
              <input
                name="stockQuantity"
                type="number"
                min="0"
                defaultValue={product?.stockQuantity ?? 0}
                className="h-10 w-full rounded-md border bg-background px-3"
              />
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">低庫存閾值</span>
              <input
                name="lowStockThreshold"
                type="number"
                min="0"
                defaultValue={product?.lowStockThreshold ?? 5}
                className="h-10 w-full rounded-md border bg-background px-3"
              />
            </label>
          </div>
        </section>

        <details id="seo" className="scroll-mt-28 rounded-md border bg-card" open>
          <summary className="cursor-pointer px-5 py-4 text-lg font-semibold">SEO 设置与检查</summary>
          <div className="border-t p-5"><p className="text-sm text-muted-foreground">SEO 缺失仅作运营提示，不阻止保存。建议 Meta Description 保持在 80–160 字。</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="space-y-2 text-sm">
              <span className="font-medium">SEO 標題</span>
              <input name="seoTitle" defaultValue={product?.seoTitle ?? ""} className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">Focus Keyword</span>
              <input name="seoFocusKeyword" defaultValue={product?.seoFocusKeyword ?? ""} className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
            <label className="space-y-2 text-sm md:col-span-2">
              <span className="font-medium">Meta Description</span>
              <textarea name="seoDescription" defaultValue={product?.seoDescription ?? ""} className="min-h-24 w-full rounded-md border bg-background px-3 py-2" />
            </label>
            <label className="space-y-2 text-sm md:col-span-2">
              <span className="font-medium">Tags</span>
              <input name="seoTags" defaultValue={product?.seoTags ?? ""} placeholder="tag1, tag2" className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
          </div>
          </div>
        </details>

        <div id="media" className="scroll-mt-28"><ProductMediaFields existingImageUrl={product?.imageUrl} /></div>

        <Button type="submit" className="w-full sm:w-auto">保存产品</Button>
      </form>

      <section className="space-y-4 rounded-md border bg-card p-5">
        <div>
          <h2 className="text-lg font-semibold">產品圖片</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            新增产品请先保存基础信息，进入编辑页后再逐张上传图片。复制 Markdown 后可贴到详情描述中插入图片。
          </p>
        </div>
        {product?.id ? (
          <ProductImageUploadForm productId={product.id} />
        ) : (
          <p className="rounded-md border bg-muted/30 p-3 text-sm text-muted-foreground">
            儲存產品後可上傳圖片。
          </p>
        )}
        {product?.images?.length || product?.media?.length ? (
          <div className="space-y-3">
            <h3 className="text-sm font-medium">已上傳檔案</h3>
            <div className="space-y-2">
              {product.images?.map((image, index) => (
                <MediaDeleteRow
                  key={image.id}
                  productId={product.id ?? ""}
                  mediaId={image.id}
                  kind="image"
                  label={image.fileName || image.url.split("/").pop() || image.url}
                  previewUrl={image.url}
                  altText={image.alt ?? ""}
                  isPrimary={image.isPrimary}
                  imageCount={product.images?.length ?? 0}
                  imageIndex={index}
                  source={image.source}
                />
              ))}
              {product.media?.map((item) => (
                <MediaDeleteRow
                  key={item.id}
                  productId={product.id ?? ""}
                  mediaId={item.id}
                  kind={item.kind}
                  label={`${item.kind === "video" ? "影片" : "附件"}：${item.fileName}${item.contentType ? ` (${item.contentType})` : ""}`}
                  previewUrl={item.url}
                  source={item.source}
                />
              ))}
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function escapeAttribute(value: string) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

function MediaDeleteRow({
  productId,
  mediaId,
  kind,
  label,
  previewUrl,
  altText = "",
  caption = "",
  isPrimary = false,
  imageCount = 0,
  imageIndex = 0,
  source
}: {
  productId: string;
  mediaId: string;
  kind: "image" | "video" | "attachment";
  label: string;
  previewUrl?: string;
  altText?: string;
  caption?: string;
  isPrimary?: boolean;
  imageCount?: number;
  imageIndex?: number;
  source?: "mediaLibrary";
}) {
  const safeAlt = escapeAttribute(altText);
  const safeCaption = escapeAttribute(caption);
  const htmlSnippet = previewUrl
    ? `<figure>\n  <img src="${previewUrl}" alt="${safeAlt}" />${safeCaption ? `\n  <figcaption>${safeCaption}</figcaption>` : ""}\n</figure>`
    : "";
  const markdownAlt = (altText || label).replace(/[\[\]\r\n]/g, " ").trim() || "product image";
  const markdownSnippet = previewUrl && kind === "image" ? `![${markdownAlt}](${previewUrl.replace(/\(/g, "%28").replace(/\)/g, "%29")})` : "";

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-muted/30 p-3 text-sm">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {previewUrl && kind === "image" ? (
          <img
            src={previewUrl}
            alt={label}
            className="h-14 w-14 flex-none rounded-md border bg-background object-contain"
          />
        ) : previewUrl && kind === "video" ? <video src={previewUrl} controls className="h-20 w-28 flex-none rounded-md border bg-black" /> : null}
        <div className="min-w-0 space-y-1">
          <span className="flex flex-wrap items-center gap-2 break-all">
            {label}
            {isPrimary ? (
              <span className="rounded-full bg-green-50 px-2 py-0.5 text-xs font-medium text-green-700">主圖</span>
            ) : null}
          </span>
          {previewUrl ? (
            <code className="block break-all rounded bg-background px-2 py-1 text-xs text-muted-foreground">
              {previewUrl}
            </code>
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {previewUrl ? (
          <>
            <CopyMediaSnippetButton text={previewUrl} label="複製 URL" />
            {kind === "image" ? <><CopyMediaSnippetButton text={markdownSnippet} label="复制 Markdown" /><CopyMediaSnippetButton text={htmlSnippet} label="复制 HTML（旧内容）" /></> : null}
            {!isPrimary ? (
              <form action={setPrimaryProductImage}>
                <input type="hidden" name="productId" value={productId} />
                <input type="hidden" name="imageId" value={mediaId} />
                <PendingSubmitButton pendingLabel="設定中...">設為主圖</PendingSubmitButton>
              </form>
            ) : null}
            {imageCount > 3 ? (
              <>
                <form action={moveProductImage}>
                  <input type="hidden" name="productId" value={productId} />
                  <input type="hidden" name="imageId" value={mediaId} />
                  <input type="hidden" name="direction" value="up" />
                  <PendingSubmitButton pendingLabel="移動中..." disabled={imageIndex === 0}>
                    上移
                  </PendingSubmitButton>
                </form>
                <form action={moveProductImage}>
                  <input type="hidden" name="productId" value={productId} />
                  <input type="hidden" name="imageId" value={mediaId} />
                  <input type="hidden" name="direction" value="down" />
                  <PendingSubmitButton pendingLabel="移動中..." disabled={imageIndex >= imageCount - 1}>
                    下移
                  </PendingSubmitButton>
                </form>
              </>
            ) : null}
          </>
        ) : null}
        <form action={deleteProductMedia}>
          <input type="hidden" name="productId" value={productId} />
          <input type="hidden" name="mediaId" value={mediaId} />
          <input type="hidden" name="kind" value={kind} />
          <PendingSubmitButton pendingLabel="清除中..." variant="outline">{source === "mediaLibrary" ? "清除引用" : "刪除"}</PendingSubmitButton>
        </form>
      </div>
    </div>
  );
}
