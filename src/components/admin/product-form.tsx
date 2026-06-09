/* eslint-disable @next/next/no-img-element */
import { CopyMediaSnippetButton } from "@/components/admin/copy-media-snippet-button";
import { ProductImageUploadForm } from "@/components/admin/product-image-upload-form";
import { Button } from "@/components/ui/button";
import { deleteProductMedia, saveProduct } from "@/lib/admin/catalog-actions";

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
  images?: Array<{ id: string; url: string; alt: string | null }>;
  media?: ProductMediaItem[];
};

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
          <h2 className="text-lg font-semibold">产品基础信息</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="space-y-2 text-sm">
              <span className="font-medium">产品标题</span>
              <input name="title" defaultValue={product?.title ?? ""} className="h-10 w-full rounded-md border bg-background px-3" required />
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">Permalink / slug</span>
              <input name="slug" defaultValue={product?.slug ?? ""} className="h-10 w-full rounded-md border bg-background px-3" required />
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">产品形态</span>
              <select name="productType" defaultValue={product?.productType ?? "PHYSICAL"} className="h-10 w-full rounded-md border bg-background px-3">
                <option value="PHYSICAL">实物产品</option>
                <option value="DIGITAL">数字产品</option>
                <option value="SERVICE">服务产品</option>
              </select>
              <span className="block text-xs text-muted-foreground">
                产品形态用于区分实物、数字产品和服务；商品所属类别请在“分类”中选择。
              </span>
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">分类</span>
              <select name="categoryId" defaultValue={product?.categoryId ?? ""} className="h-10 w-full rounded-md border bg-background px-3">
                <option value="">未分类</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name || category.slug}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">价格</span>
              <input name="basePrice" type="number" step="0.01" min="0" defaultValue={product?.basePrice ?? "0.00"} className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">货币</span>
              <select name="currency" defaultValue={product?.currency ?? "USD"} className="h-10 w-full rounded-md border bg-background px-3">
                {currencyOptions.map((currency) => (
                  <option key={currency} value={currency}>
                    {currency}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">状态</span>
              <select name="status" defaultValue={product?.status ?? "DRAFT"} className="h-10 w-full rounded-md border bg-background px-3">
                <option value="DRAFT">draft</option>
                <option value="ACTIVE">active</option>
                <option value="ARCHIVED">archived</option>
              </select>
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">排序 sortOrder</span>
              <input name="sortOrder" type="number" defaultValue={product?.sortOrder ?? 0} className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
            <label className="space-y-2 text-sm md:col-span-2">
              <span className="font-medium">短描述</span>
              <textarea name="shortDescription" defaultValue={product?.shortDescription ?? ""} className="min-h-24 w-full rounded-md border bg-background px-3 py-2" />
              <span className="block text-xs text-muted-foreground">
                支持安全 HTML，例如段落、表格、图片和 WordPress caption。前台会过滤危险标签和事件属性。
              </span>
            </label>
            <label className="space-y-2 text-sm md:col-span-2">
              <span className="font-medium">详情描述</span>
              <textarea name="description" defaultValue={product?.description ?? ""} className="min-h-40 w-full rounded-md border bg-background px-3 py-2" />
              <span className="block text-xs text-muted-foreground">
                可输入 HTML 内容；禁止脚本、iframe、事件属性和 javascript: 链接。
              </span>
            </label>
          </div>
        </section>

        <section className="rounded-md border bg-card p-5">
          <h2 className="text-lg font-semibold">SEO 设置</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="space-y-2 text-sm">
              <span className="font-medium">SEO Title</span>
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
          <h2 className="text-lg font-semibold">视频和附件</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="space-y-2 text-sm">
              <span className="font-medium">图片 URL（可选）</span>
              <input name="imageUrl" defaultValue="" placeholder={product?.imageUrl ? "已存在图片，留空则不重复添加" : ""} className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">上传视频（mp4/webm，最大 100MB）</span>
              <input name="videoFile" type="file" accept=".mp4,.webm,video/mp4,video/webm" className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">上传附件（pdf/doc/xls/zip，最大 100MB）</span>
              <input name="attachmentFile" type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.zip,application/pdf" className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
            </label>
          </div>
        </section>

        <Button type="submit">保存产品</Button>
      </form>

      <section className="space-y-4 rounded-md border bg-card p-5">
        <div>
          <h2 className="text-lg font-semibold">产品图片</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            新增产品请先保存基础信息，进入编辑页后再逐张上传图片。复制 HTML 后可粘贴到详情描述中插入图片。
          </p>
        </div>
        {product?.id ? (
          <ProductImageUploadForm productId={product.id} />
        ) : (
          <p className="rounded-md border bg-muted/30 p-3 text-sm text-muted-foreground">
            保存产品后可上传图片。
          </p>
        )}
        {product?.images?.length || product?.media?.length ? (
          <div className="space-y-3">
            <h3 className="text-sm font-medium">已上传文件</h3>
            <div className="space-y-2">
              {product.images?.map((image) => (
                <MediaDeleteRow
                  key={image.id}
                  productId={product.id ?? ""}
                  mediaId={image.id}
                  kind="image"
                  label={image.url.split("/").pop() ?? image.url}
                  previewUrl={image.url}
                  altText={image.alt ?? ""}
                />
              ))}
              {product.media?.map((item) => (
                <MediaDeleteRow
                  key={item.id}
                  productId={product.id ?? ""}
                  mediaId={item.id}
                  kind={item.kind}
                  label={`${item.kind === "video" ? "视频" : "附件"}：${item.fileName}`}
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
  caption = ""
}: {
  productId: string;
  mediaId: string;
  kind: "image" | "video" | "attachment";
  label: string;
  previewUrl?: string;
  altText?: string;
  caption?: string;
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
          <span className="block break-all">{label}</span>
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
            <CopyMediaSnippetButton text={previewUrl} label="Copy URL" />
            <CopyMediaSnippetButton text={htmlSnippet} label="Copy HTML" />
          </>
        ) : null}
        <form action={deleteProductMedia}>
          <input type="hidden" name="productId" value={productId} />
          <input type="hidden" name="mediaId" value={mediaId} />
          <input type="hidden" name="kind" value={kind} />
          <Button type="submit" variant="outline" size="sm">删除</Button>
        </form>
      </div>
    </div>
  );
}
