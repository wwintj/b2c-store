import type { FaqCategory, FaqItem } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { saveFaqItem } from "@/lib/admin/faq-actions";

export function FaqItemForm({
  item,
  categories
}: {
  item?: FaqItem | null;
  categories: FaqCategory[];
}) {
  return (
    <form action={saveFaqItem} className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <input type="hidden" name="id" value={item?.id ?? ""} />
      <section className="space-y-4 rounded-md border bg-card p-4">
        <label className="block space-y-2 text-sm">
          <span className="font-medium">問題 *</span>
          <input
            name="question"
            defaultValue={item?.question ?? ""}
            className="h-10 w-full rounded-md border bg-background px-3"
            required
          />
        </label>
        <label className="block space-y-2 text-sm">
          <span className="font-medium">答案 *</span>
          <textarea
            name="answer"
            defaultValue={item?.answer ?? ""}
            rows={14}
            className="w-full rounded-md border bg-background px-3 py-2"
            required
          />
        </label>
      </section>

      <aside className="space-y-4">
        <section className="space-y-4 rounded-md border bg-card p-4">
          <h2 className="font-semibold">發布設定</h2>
          <label className="block space-y-2 text-sm">
            <span className="font-medium">分類</span>
            <select
              name="categoryId"
              defaultValue={item?.categoryId ?? ""}
              className="h-10 w-full rounded-md border bg-background px-3"
            >
              <option value="">未分類</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-2 text-sm">
            <span className="font-medium">排序</span>
            <input
              type="number"
              name="sortOrder"
              defaultValue={item?.sortOrder ?? 0}
              className="h-10 w-full rounded-md border bg-background px-3"
            />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="isPublished" defaultChecked={Boolean(item?.isPublished)} className="h-4 w-4" />
            已發布
          </label>
        </section>

        <section className="space-y-4 rounded-md border bg-card p-4">
          <h2 className="font-semibold">SEO</h2>
          <label className="block space-y-2 text-sm">
            <span className="font-medium">SEO title</span>
            <input
              name="seoTitle"
              defaultValue={item?.seoTitle ?? ""}
              className="h-10 w-full rounded-md border bg-background px-3"
            />
          </label>
          <label className="block space-y-2 text-sm">
            <span className="font-medium">SEO description</span>
            <textarea
              name="seoDescription"
              defaultValue={item?.seoDescription ?? ""}
              rows={4}
              className="w-full rounded-md border bg-background px-3 py-2"
            />
          </label>
        </section>

        <Button type="submit" className="w-full">
          保存 FAQ
        </Button>
      </aside>
    </form>
  );
}
