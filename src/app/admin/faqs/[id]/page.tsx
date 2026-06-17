import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { ConfirmSubmitButton } from "@/components/admin/confirm-submit-button";
import { FaqItemForm } from "@/components/admin/faq-item-form";
import { Button } from "@/components/ui/button";
import { deleteFaqItem } from "@/lib/admin/faq-actions";
import { getFaqItemForEdit } from "@/lib/faq";

export default async function EditFaqPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const [{ id }, { saved, error }] = await Promise.all([params, searchParams]);
  const { item, categories } = await getFaqItemForEdit(id);
  if (!item) notFound();

  return (
    <AdminShell title="編輯 FAQ" description="更新 FAQ 內容、分類、排序、發布狀態與 SEO 設定。">
      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="space-y-2">
          {saved ? (
            <div className="rounded-md border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              FAQ 已保存。
            </div>
          ) : null}
          {error ? (
            <div className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
              保存失敗，請檢查必填欄位。
            </div>
          ) : null}
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link href="/admin/faqs">返回列表</Link>
          </Button>
          <form action={deleteFaqItem}>
            <input type="hidden" name="id" value={item.id} />
            <ConfirmSubmitButton message="確定刪除此 FAQ 嗎？" variant="destructive" size="default">
              刪除 FAQ
            </ConfirmSubmitButton>
          </form>
        </div>
      </div>
      <FaqItemForm item={item} categories={categories} />
    </AdminShell>
  );
}
