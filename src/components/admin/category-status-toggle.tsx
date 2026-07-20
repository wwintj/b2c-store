"use client";

import { useFormStatus } from "react-dom";
import { toggleCategoryStatus } from "@/lib/admin/catalog-actions";
import { useAdminUnsavedChanges } from "@/components/admin/unsaved-changes-provider";
import { Button } from "@/components/ui/button";

function SubmitButton({ active }: { active: boolean }) {
  const { pending } = useFormStatus();
  return <Button type="submit" variant="outline" disabled={pending}>{pending ? "更新中..." : active ? "停用" : "启用"}</Button>;
}

export function CategoryStatusToggle({
  categoryId,
  active,
  returnTo,
  stayOnEdit = false
}: {
  categoryId: string;
  active: boolean;
  returnTo: string;
  stayOnEdit?: boolean;
}) {
  const { confirmIfUnsaved } = useAdminUnsavedChanges();
  return (
    <form
      action={toggleCategoryStatus}
      onSubmit={(event) => {
        if (!confirmIfUnsaved()) event.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={categoryId} />
      <input type="hidden" name="isActive" value={String(!active)} />
      <input type="hidden" name="returnTo" value={returnTo} />
      {stayOnEdit ? <input type="hidden" name="editAfterToggle" value="true" /> : null}
      <SubmitButton active={active} />
    </form>
  );
}
