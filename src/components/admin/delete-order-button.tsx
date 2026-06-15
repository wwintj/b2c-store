"use client";

import { useFormStatus } from "react-dom";
import { deleteAdminOrder } from "@/lib/admin/order-actions";

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex h-9 items-center justify-center rounded-md border border-red-200 bg-red-50 px-3 text-sm font-medium text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
      onClick={(event) => {
        if (!window.confirm("確定要刪除此訂單嗎？此操作會將訂單移入已刪除列表，不會物理刪除資料。")) {
          event.preventDefault();
        }
      }}
    >
      {pending ? "刪除中..." : label}
    </button>
  );
}

export function DeleteOrderButton({
  id,
  label = "刪除"
}: {
  id: string;
  label?: string;
}) {
  return (
    <form action={deleteAdminOrder}>
      <input type="hidden" name="id" value={id} />
      <SubmitButton label={label} />
    </form>
  );
}
