"use client";

type SavedAddress = {
  id: string;
  label: string | null;
  name: string;
  phone: string;
  country: string;
  state: string | null;
  city: string;
  addressLine1: string;
  addressLine2: string | null;
  postalCode: string;
  isDefault: boolean;
};

function setInputValue(name: string, value: string) {
  const field = document.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${name}"]`);
  if (!field) return;
  field.value = value;
  field.dispatchEvent(new Event("input", { bubbles: true }));
  field.dispatchEvent(new Event("change", { bubbles: true }));
}

export function CheckoutAddressSelector({
  addresses,
  labels
}: {
  addresses: SavedAddress[];
  labels: Record<string, string>;
}) {
  if (!addresses.length) {
    return null;
  }

  function applyAddress(id: string) {
    if (!id) {
      return;
    }

    if (id === "new") {
      ["name", "phone", "shippingCountry", "shippingState", "shippingCity", "shippingAddress", "shippingAddressLine2", "shippingZip"]
        .forEach((field) => setInputValue(field, ""));
      return;
    }

    const address = addresses.find((item) => item.id === id);
    if (!address) {
      return;
    }

    setInputValue("name", address.name);
    setInputValue("phone", address.phone);
    setInputValue("shippingCountry", address.country);
    setInputValue("shippingState", address.state ?? "");
    setInputValue("shippingCity", address.city);
    setInputValue("shippingAddress", address.addressLine1);
    setInputValue("shippingAddressLine2", address.addressLine2 ?? "");
    setInputValue("shippingZip", address.postalCode);
  }

  return (
    <div className="mt-4 rounded-md border bg-muted/30 p-4">
      <label className="text-sm font-medium" htmlFor="saved-addresses">
        {labels.savedAddresses}
      </label>
      <select
        id="saved-addresses"
        className="mt-2 h-11 w-full rounded-md border bg-background px-3 text-sm"
        defaultValue={addresses.find((item) => item.isDefault)?.id ?? addresses[0]?.id ?? ""}
        onChange={(event) => {
          applyAddress(event.target.value);
        }}
      >
        {addresses.map((address) => (
          <option key={address.id} value={address.id}>
            {address.label || address.name}
            {address.isDefault ? ` (${labels.defaultAddress})` : ""} - {address.city}
          </option>
        ))}
        <option value="new">{labels.useNewAddress}</option>
      </select>
    </div>
  );
}
