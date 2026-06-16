"use client";

import { useFormStatus } from "react-dom";
import type { CountryOption } from "@/lib/countries";
import { createUserAddress, updateUserAddress } from "@/lib/address-actions";

type AddressValue = {
  id?: string;
  label?: string | null;
  name?: string;
  phone?: string;
  country?: string;
  state?: string | null;
  city?: string;
  addressLine1?: string;
  addressLine2?: string | null;
  postalCode?: string;
  isDefault?: boolean;
};

const inputClass = "mt-1 h-11 w-full rounded-md border bg-background px-3 text-sm";

function SubmitButton({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex h-11 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? pendingLabel : label}
    </button>
  );
}

function required(label: string) {
  return (
    <>
      {label} <span className="text-red-600">*</span>
    </>
  );
}

export function AddressForm({
  mode,
  locale,
  address,
  countries,
  labels
}: {
  mode: "create" | "edit";
  locale: string;
  address?: AddressValue;
  countries: CountryOption[];
  labels: Record<string, string>;
}) {
  const action = mode === "create" ? createUserAddress : updateUserAddress;
  const countryExists = countries.some((country) => country.label === address?.country);

  return (
    <form action={action} className="space-y-5 rounded-xl border bg-card p-5 shadow-sm">
      <input type="hidden" name="locale" value={locale} />
      {address?.id ? <input type="hidden" name="id" value={address.id} /> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium">
          {labels.label}
          <input name="label" defaultValue={address?.label ?? ""} className={inputClass} />
        </label>
        <label className="text-sm font-medium">
          {required(labels.name)}
          <input name="name" required defaultValue={address?.name ?? ""} className={inputClass} />
        </label>
        <label className="text-sm font-medium">
          {required(labels.phone)}
          <input name="phone" required defaultValue={address?.phone ?? ""} className={inputClass} />
        </label>
        <label className="text-sm font-medium">
          {required(labels.country)}
          <select name="country" required defaultValue={address?.country ?? ""} className={inputClass}>
            <option value="" disabled>{labels.selectCountry}</option>
            {address?.country && !countryExists ? (
              <option value={address.country}>{address.country}</option>
            ) : null}
            {countries.map((country) => (
              <option key={country.iso2} value={country.label}>
                {country.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">
          {labels.state}
          <input name="state" defaultValue={address?.state ?? ""} className={inputClass} />
        </label>
        <label className="text-sm font-medium">
          {required(labels.city)}
          <input name="city" required defaultValue={address?.city ?? ""} className={inputClass} />
        </label>
        <label className="text-sm font-medium sm:col-span-2">
          {required(labels.addressLine1)}
          <input
            name="addressLine1"
            required
            defaultValue={address?.addressLine1 ?? ""}
            className={inputClass}
          />
        </label>
        <label className="text-sm font-medium sm:col-span-2">
          {labels.addressLine2}
          <input name="addressLine2" defaultValue={address?.addressLine2 ?? ""} className={inputClass} />
        </label>
        <label className="text-sm font-medium">
          {required(labels.postalCode)}
          <input name="postalCode" required defaultValue={address?.postalCode ?? ""} className={inputClass} />
        </label>
      </div>

      <label className="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          name="isDefault"
          defaultChecked={address?.isDefault ?? false}
          className="h-4 w-4"
        />
        {labels.setAsDefault}
      </label>

      <SubmitButton label={labels.save} pendingLabel={labels.saving} />
    </form>
  );
}
