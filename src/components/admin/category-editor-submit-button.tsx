"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

export function CategoryEditorSubmitButton({
  formId,
  className,
  label = "保存修改"
}: {
  formId: string;
  className?: string;
  label?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" form={formId} disabled={pending} className={className}>
      {pending ? "保存中..." : label}
    </Button>
  );
}
