/* eslint-disable @next/next/no-img-element */
import { CopyMediaSnippetButton } from "@/components/admin/copy-media-snippet-button";
import { PendingSubmitButton } from "@/components/admin/pending-submit-button";
import { ProductImageUploadForm } from "@/components/admin/product-image-upload-form";
import { ProductMediaFields } from "@/components/admin/product-media-fields";
import { Button } from "@/components/ui/button";
import {
  deleteProductMedia,
  moveProductImage,
  saveProduct,
  setPrimaryProductImage
} from "@/lib/admin/catalog-actions";
import type { Locale } from "@/i18n/routing";
import { currencyDefinitions, minorToMajor, type CurrencyCode } from "@/lib/currency";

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

const translationLocales: Array<{ locale: Exclude<Locale, "en">; label: string }> = [
  { locale: "zh", label: "中文" },
  { locale: "es", label: "Español" },
  { locale: "fr", label: "Français" },
  { locale: "ru", label: "Русский" },
  { locale: "ar", label: "العربية" }
];

export function ProductForm({
  product,
  categories,
  enabledCurrencies = ["USD"]
}: {
  product?: ProductFormValue;
  categories: CategoryOption[];
  enabledCurrencies?: CurrencyCode[];
}) {
  return (
    <div className="space-y-8">
      <form action={saveProduct} className="space-y-8" encType="multipart/form-data">
        {product?.id ? <input type="hidden" name="id" value={product.id} /> : null}
        <section className="rounded-md border bg-card p-5">
          <h2 className="text-lg font-semibold">產品基礎資訊</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="space-y-2 text-sm">
              <span className="font-medium">產品標題（英文 / 預設）</span>
              <input name="title" defaultValue={product?.title ?? ""} className="h-10 w-full rounded-md border bg-background px-3" required />
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">Permalink / slug</span>
              <input name="slug" defaultValue={product?.slug ?? ""} className="h-10 w-full rounded-md border bg-background px-3" required />
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">產品形態</span>
              <select name="productType" defaultValue={product?.productType ?? "PHYSICAL"} className="h-10 w-full rounded-md border bg-background px-3">
                <option value="PHYSICAL">實體產品</option>
                <option value="DIGITAL">數位產品</option>
                <option value="SERVICE">服務產品</option>
              </select>
              <span className="block text-xs text-muted-foreground">
                產品形態用於區分實體、數位產品和服務；商品所屬類別請在「分類」中選擇。
              </span>
            </label>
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
              <span className="font-medium">基础价格（USD）</span>
              <input name="basePrice" type="number" step="0.01" min="0" defaultValue={product?.basePrice ?? "0.00"} className="h-10 w-full rounded-md border bg-background px-3" />
              <span className="block text-xs leading-5 text-amber-700">此字段始终按美元计价。例如输入 6800 表示 USD 6,800.00；人民币售价请填写下方 CNY 覆盖价。</span>
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">貨幣</span>
              <input value="USD（基础币种）" disabled className="h-10 w-full rounded-md border bg-muted px-3" />
              <input type="hidden" name="currency" value="USD" />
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
            <label className="space-y-2 text-sm md:col-span-2">
              <span className="font-medium">短描述（英文 / 預設）</span>
              <textarea name="shortDescription" defaultValue={product?.shortDescription ?? ""} className="min-h-24 w-full rounded-md border bg-background px-3 py-2" />
              <span className="block text-xs text-muted-foreground">
                支援安全 HTML，例如段落、表格、圖片和 WordPress caption。前台會過濾危險標籤與事件屬性。
              </span>
            </label>
            <label className="space-y-2 text-sm md:col-span-2">
              <span className="font-medium">詳情描述（英文 / 預設）</span>
              <textarea name="description" defaultValue={product?.description ?? ""} className="min-h-40 w-full rounded-md border bg-background px-3 py-2" />
              <span className="block text-xs text-muted-foreground">
                可輸入 HTML 內容；禁止 script、iframe、事件屬性和 javascript: 連結。
              </span>
            </label>
          </div>
        </section>

        <section className="rounded-md border bg-card p-5">
          <h2 className="text-lg font-semibold">多币种价格覆盖</h2>
          <p className="mt-1 text-sm text-muted-foreground">填写覆盖价时前台优先使用该价格；留空则使用上方 USD 基础价格 × 后台手动汇率自动换算。</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[...enabledCurrencies.filter((code) => code !== "USD")].sort((left, right) => left === "CNY" ? -1 : right === "CNY" ? 1 : 0).map((code) => {
              const override = product?.priceOverrides?.[code];
              const isCny = code === "CNY";
              return <label key={code} className={`space-y-2 rounded-md border p-4 text-sm ${isCny ? "border-amber-300 bg-amber-50/70" : "bg-background"}`}><span className="font-semibold">{isCny ? "CNY 人民币价格" : `${code} ${currencyDefinitions[code].name}价格`}</span><input name={`priceOverride_${code}`} type="number" min="0" step={currencyDefinitions[code].precision === 0 ? "1" : "0.01"} defaultValue={typeof override === "bigint" ? minorToMajor(override, code) : ""} placeholder="留空则按汇率换算" className="h-10 w-full rounded-md border bg-background px-3" /><span className="block text-xs text-muted-foreground">{isCny ? "填写后，前台选择 CNY 时优先显示该人民币售价。" : "可留空；留空时自动按 USD 基础价格和汇率换算。"}</span></label>;
            })}
          </div>
        </section>

        <section className="rounded-md border bg-card p-5">
          <h2 className="text-lg font-semibold">庫存設定</h2>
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

        <section className="rounded-md border bg-card p-5">
          <h2 className="text-lg font-semibold">SEO 設定</h2>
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
        </section>

        <ProductMediaFields existingImageUrl={product?.imageUrl} />

        <details className="rounded-md border bg-card p-5">
          <summary className="cursor-pointer text-lg font-semibold">產品多語言內容</summary>
          <p className="mt-3 text-sm text-muted-foreground">
            英文內容使用上方預設欄位；其他語言可手動填寫。留空時前台會依序回退到英文、中文或 slug。
          </p>
          <div className="mt-4 space-y-5">
            {translationLocales.map(({ locale, label }) => {
              const translation = product?.translations?.[locale];

              return (
                <fieldset key={locale} className="rounded-md border bg-background p-4">
                  <legend className="px-1 text-sm font-semibold">{label}</legend>
                  <div className="mt-3 grid gap-4 md:grid-cols-2">
                    <label className="space-y-2 text-sm md:col-span-2">
                      <span className="font-medium">產品標題</span>
                      <input
                        name={`translation_${locale}_name`}
                        defaultValue={translation?.name ?? ""}
                        className="h-10 w-full rounded-md border bg-background px-3"
                      />
                    </label>
                    <label className="space-y-2 text-sm md:col-span-2">
                      <span className="font-medium">短描述</span>
                      <textarea
                        name={`translation_${locale}_shortDescription`}
                        defaultValue={translation?.shortDescription ?? ""}
                        className="min-h-20 w-full rounded-md border bg-background px-3 py-2"
                      />
                    </label>
                    <label className="space-y-2 text-sm md:col-span-2">
                      <span className="font-medium">詳情描述</span>
                      <textarea
                        name={`translation_${locale}_description`}
                        defaultValue={translation?.description ?? ""}
                        className="min-h-28 w-full rounded-md border bg-background px-3 py-2"
                      />
                    </label>
                  </div>
                </fieldset>
              );
            })}
          </div>
        </details>

        <Button type="submit">儲存產品</Button>
      </form>

      <section className="space-y-4 rounded-md border bg-card p-5">
        <div>
          <h2 className="text-lg font-semibold">產品圖片</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            新增產品請先儲存基礎資訊，進入編輯頁後再逐張上傳圖片。複製 HTML 後可貼到詳情描述中插入圖片。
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
            {kind === "image" ? <CopyMediaSnippetButton text={htmlSnippet} label="複製 HTML" /> : null}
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
