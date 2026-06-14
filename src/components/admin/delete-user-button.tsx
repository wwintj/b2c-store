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
        if (!confirm("確定要刪除此用戶嗎？此操作無法復原。")) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="destructive" size="sm" disabled={disabled}>
        刪除
      </Button>
    </form>
  );
}
