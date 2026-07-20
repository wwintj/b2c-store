"use client";

import { useFormStatus } from "react-dom";
import { toggleCategoryStatus } from "@/lib/admin/catalog-actions";
import { useAdminUnsavedChanges } from "@/components/admin/unsaved-changes-provider";
import { Button } from "@/components/ui/button";

export function CategoryStatusToggle({ active }: { active: boolean }) {
  const { pending } = useFormStatus();
  const { confirmIfUnsaved } = useAdminUnsavedChanges();
  return (
    <Button
      type="submit"
      name="isActive"
      value={String(!active)}
      formAction={toggleCategoryStatus}
      formNoValidate
      variant="outline"
      disabled={pending}
      onClick={(event) => {
        if (!confirmIfUnsaved()) event.preventDefault();
      }}
    >
      {pending ? "更新中..." : active ? "停用" : "启用"}
    </Button>
  );
}
