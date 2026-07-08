"use client";

type SaveStatus = "idle" | "saved" | "error";

export function UnsavedStatusIndicator({
  isDirty,
  isSaving,
  saveStatus = "idle",
  errorMessage,
  className = ""
}: {
  isDirty?: boolean;
  isSaving?: boolean;
  saveStatus?: SaveStatus;
  errorMessage?: string;
  className?: string;
}) {
  const state = isSaving
    ? {
        label: "保存中...",
        className: "border-blue-200 bg-blue-50 text-blue-800"
      }
    : saveStatus === "error"
      ? {
          label: errorMessage || "保存失败，修改仍未保存",
          className: "border-destructive/30 bg-destructive/10 text-destructive"
        }
      : isDirty
        ? {
            label: "当前有未保存修改",
            className: "border-amber-300 bg-amber-50 text-amber-800"
          }
        : saveStatus === "saved"
          ? {
              label: "已保存",
              className: "border-emerald-300 bg-emerald-50 text-emerald-800"
            }
          : null;

  if (!state) {
    return null;
  }

  return (
    <div className={`inline-flex min-h-9 items-center rounded-md border px-3 py-2 text-sm font-medium ${state.className} ${className}`}>
      {state.label}
    </div>
  );
}
