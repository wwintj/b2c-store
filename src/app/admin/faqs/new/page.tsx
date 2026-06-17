import { AdminShell } from "@/components/admin-shell";
import { FaqItemForm } from "@/components/admin/faq-item-form";
import { getFaqCategoriesForForm } from "@/lib/faq";

export default async function NewFaqPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const categories = await getFaqCategoriesForForm();

  return (
    <AdminShell title="新增 FAQ" description="建立常見問題，可儲存為草稿或直接發布。">
      {error ? (
        <div className="mb-5 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          請填寫問題和答案。
        </div>
      ) : null}
      <FaqItemForm categories={categories} />
    </AdminShell>
  );
}
