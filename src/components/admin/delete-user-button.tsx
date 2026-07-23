"use client";

import { deleteAdminUser } from "@/lib/admin/user-actions";
import { Button } from "@/components/ui/button";

export function DeleteUserButton({
  id,
  disabled = false
}: {
  id: string;
  disabled?: boolean;
}) {
  return (
    <form
      action={deleteAdminUser}
      onSubmit={(event) => {
        if (!confirm("确定要删除此用户吗？此操作无法恢复。")) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="destructive" size="sm" disabled={disabled}>
        删除
      </Button>
    </form>
  );
}
