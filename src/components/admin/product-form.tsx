/* eslint-disable @next/next/no-img-element */
import { CopyMediaSnippetButton } from "@/components/admin/copy-media-snippet-button";
import { PendingSubmitButton } from "@/components/admin/pending-submit-button";
import { ProductImageUploadForm } from "@/components/admin/product-image-upload-form";
import { Button } from "@/components/ui/button";
import {
  deleteProductMedia,
  moveProductImage,
  saveProduct,
  setPrimaryProductImage
} from "@/lib/admin/catalog-actions";
import type { Locale } from "@/i18n/routing";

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
};

const currencyOptions = [
  "USD",
  "CNY",
  "EUR",
  "GBP",
  "JPY",
  "KRW",
  "RUB",
  "SAR",
  "SGD",
  "HKD",
  "AUD",
  "CAD"
];

export type ProductFormValue = {
  id?: string;
  title?: string;
  slug?: string;
  productType?: string;
  categoryId?: string;
  basePrice?: string;
  currency?: string;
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
  images?: Array<{ id: string; url: string; alt: string | null; fileName?: string; isPrimary?: boolean; sortOrder?: number }>;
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
  categories
}: {
  product?: ProductFormValue;
  categories: CategoryOption[];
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
              <span className="font-medium">價格</span>
              <input name="basePrice" type="number" step="0.01" min="0" defaultValue={product?.basePrice ?? "0.00"} className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">貨幣</span>
              <select name="currency" defaultValue={product?.currency ?? "USD"} className="h-10 w-full rounded-md border bg-background px-3">
                {currencyOptions.map((currency) => (
                  <option key={currency} value={currency}>
                    {currency}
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

        <section className="rounded-md border bg-card p-5">
          <h2 className="text-lg font-semibold">影片和附件</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="space-y-2 text-sm">
              <span className="font-medium">圖片 URL（可選）</span>
              <input name="imageUrl" defaultValue="" placeholder={product?.imageUrl ? "已存在圖片，留空則不重複新增" : ""} className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">上傳影片（mp4/webm，最大 100MB）</span>
              <input name="videoFile" type="file" accept=".mp4,.webm,video/mp4,video/webm" className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">上傳附件（pdf/doc/xls/zip，最大 100MB）</span>
              <input name="attachmentFile" type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.zip,application/pdf" className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
            </label>
          </div>
        </section>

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
                />
              ))}
              {product.media?.map((item) => (
                <MediaDeleteRow
                  key={item.id}
                  productId={product.id ?? ""}
                  mediaId={item.id}
                  kind={item.kind}
                  label={`${item.kind === "video" ? "影片" : "附件"}：${item.fileName}`}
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
  imageIndex = 0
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
}) {
  const safeAlt = escapeAttribute(altText);
  const safeCaption = escapeAttribute(caption);
  const htmlSnippet = previewUrl
    ? `<figure>\n  <img src="${previewUrl}" alt="${safeAlt}" />${safeCaption ? `\n  <figcaption>${safeCaption}</figcaption>` : ""}\n</figure>`
    : "";

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-muted/30 p-3 text-sm">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={label}
            className="h-14 w-14 flex-none rounded-md border bg-background object-contain"
          />
        ) : null}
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
            <CopyMediaSnippetButton text={htmlSnippet} label="複製 HTML" />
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
          <PendingSubmitButton pendingLabel="刪除中..." variant="outline">刪除</PendingSubmitButton>
        </form>
      </div>
    </div>
  );
}
