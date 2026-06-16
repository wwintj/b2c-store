"use client";

import { useFormStatus } from "react-dom";
import { deleteUserAddress, setDefaultUserAddress } from "@/lib/address-actions";

function ActionButton({
  label,
  pendingLabel,
  confirmMessage,
  variant = "outline"
}: {
  label: string;
  pendingLabel: string;
  confirmMessage?: string;
  variant?: "outline" | "danger";
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className={
        variant === "danger"
          ? "inline-flex h-9 items-center justify-center rounded-md border border-red-200 bg-red-50 px-3 text-sm font-medium text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
          : "inline-flex h-9 items-center justify-center rounded-md border px-3 text-sm font-medium hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
      }
      onClick={(event) => {
        if (confirmMessage && !window.confirm(confirmMessage)) {
          event.preventDefault();
        }
      }}
    >
      {pending ? pendingLabel : label}
    </button>
  );
}

export function DeleteAddressButton({
  id,
  locale,
  labels
}: {
  id: string;
  locale: string;
  labels: Record<string, string>;
}) {
  return (
    <form action={deleteUserAddress}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="locale" value={locale} />
      <ActionButton
        label={labels.delete}
        pendingLabel={labels.deleting}
        confirmMessage={labels.deleteConfirm}
        variant="danger"
      />
    </form>
  );
}

export function SetDefaultAddressButton({
  id,
  locale,
  labels
}: {
  id: string;
  locale: string;
  labels: Record<string, string>;
}) {
  return (
    <form action={setDefaultUserAddress}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="locale" value={locale} />
      <ActionButton label={labels.setDefault} pendingLabel={labels.saving} />
    </form>
  );
}
