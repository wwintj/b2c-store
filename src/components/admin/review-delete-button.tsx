"use client";

export function ReviewDeleteButton({ label, compact = false }: { label: string; compact?: boolean }) {
  return (
    <button
      type="submit"
      className={
        compact
          ? "rounded-md border border-red-200 px-2 py-1 text-xs text-red-700 hover:bg-red-50"
          : "inline-flex h-10 items-center rounded-md bg-red-600 px-4 text-sm font-medium text-white hover:bg-red-700"
      }
      onClick={(event) => {
        if (!window.confirm("確定要刪除此評價嗎？此操作不可復原。")) {
          event.preventDefault();
        }
      }}
    >
      {label}
    </button>
  );
}
