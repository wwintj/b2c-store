"use client";

import { deleteBlogPost } from "@/lib/admin/blog-actions";
import { Button } from "@/components/ui/button";

export function DeleteBlogPostButton({ id }: { id: string }) {
  return (
    <form
      action={deleteBlogPost}
      onSubmit={(event) => {
        if (!confirm("確定要刪除這篇文章嗎？此操作無法復原。")) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="destructive" size="sm">
        刪除
      </Button>
    </form>
  );
}
