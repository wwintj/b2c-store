import Link from "next/link";
import { notFound } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { ProductPublishCheckSummary } from "@/components/admin/product-publish-check-summary";
import { ProductPublishChecklistPanel } from "@/components/admin/product-publish-checklist-panel";
import { Button } from "@/components/ui/button";
import { getProductEditData } from "@/lib/admin/product-edit-data";
import { buildInitialProductPublishChecklistInput } from "@/lib/admin/product-publish-form-input";
import { buildProductPublishChecklist } from "@/lib/product-publish-checklist";

const errorMessages: Record<string, string> = {
  publish_blocked: "该产品还有阻塞项，请先处理后再上架，或返回编辑页确认强制上架。"
};

function statusLabel(status?: string) {
  if (status === "ACTIVE") return "已上架";
  if (status === "ARCHIVED") return "封存";
  return "草稿";
}

export default async function ProductPublishCheckPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  noStore();

  const [{ id }, { error }] = await Promise.all([params, searchParams]);
  const data = await getProductEditData(id);

  if (!data) {
    notFound();
  }

  const result = buildProductPublishChecklist(buildInitialProductPublishChecklistInput(data.publishInputOptions));
  const editHref = `/admin/products/${id}/edit`;

  return (
    <AdminShell title="产品发布就绪检查" description="集中查看最近一次已保存数据的发布阻塞项、建议项和已通过检查。">
      <div className="space-y-6">
        <AdminToast
          type={error ? "error" : "success"}
          message={error ? errorMessages[error] ?? "产品发布就绪检查发现问题，请先处理后再发布。" : undefined}
        />

        <p className="rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
          该页面读取最近一次已保存的数据。未保存修改请在产品编辑页查看实时检查。
        </p>

        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href={editHref}>返回编辑产品</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/admin/products">返回产品列表</Link>
          </Button>
        </div>

        <section className="rounded-lg border bg-card p-5">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
            <div className="space-y-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Product summary</p>
                <h2 className="mt-1 break-words text-xl font-semibold">{data.formValue.title || data.formValue.slug || "未命名产品"}</h2>
              </div>
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-md border bg-background p-3">
                  <dt className="text-xs text-muted-foreground">当前状态</dt>
                  <dd className="mt-1 font-medium">{statusLabel(data.formValue.status)}</dd>
                </div>
                <div className="rounded-md border bg-background p-3">
                  <dt className="text-xs text-muted-foreground">Slug</dt>
                  <dd className="mt-1 break-all font-mono text-xs">{data.formValue.slug || "-"}</dd>
                </div>
                <div className="rounded-md border bg-background p-3">
                  <dt className="text-xs text-muted-foreground">产品类型</dt>
                  <dd className="mt-1 font-medium">{data.formValue.productType || "-"}</dd>
                </div>
                <div className="rounded-md border bg-background p-3">
                  <dt className="text-xs text-muted-foreground">启用语言</dt>
                  <dd className="mt-1 font-medium">{data.siteLanguageSettings.enabledLocales.join(", ")}</dd>
                </div>
              </dl>
            </div>
            <ProductPublishCheckSummary result={result} href={editHref} actionLabel="返回编辑产品" />
          </div>
        </section>

        <ProductPublishChecklistPanel
          {...data.publishInputOptions}
          actionBaseHref={editHref}
          defaultExpanded
        />

        <div className="flex flex-wrap gap-2 rounded-lg border bg-card p-5">
          <Button asChild>
            <Link href={editHref}>返回编辑产品</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/admin/products">返回产品列表</Link>
          </Button>
        </div>
      </div>
    </AdminShell>
  );
}
