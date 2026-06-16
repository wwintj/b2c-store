"use client";

import { useMemo, useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import type { CountryOption } from "@/lib/countries";
import type { ShippingCountryRate, ShippingSettings } from "@/lib/settings/shipping-settings";
import { updateShippingSettings } from "@/lib/settings/shipping-settings-actions";

function inputClass() {
  return "h-10 w-full rounded-md border bg-background px-3 text-sm";
}

function errorText(error?: string) {
  if (error === "invalid_currency") return "默認幣種必須是 3 位 ISO 代碼，例如 USD。";
  if (error === "duplicate_country_rate") return "同一個國家 / 地區不能重複添加。";
  if (error === "invalid_country_rates") return "國家 / 地區運費規則格式不正確，請檢查金額不能為負數。";
  return "保存失敗，請稍後再試。";
}

function Toggle({
  name,
  title,
  description,
  defaultChecked
}: {
  name: string;
  title: string;
  description?: string;
  defaultChecked: boolean;
}) {
  return (
    <label className="flex items-start gap-3 rounded-md border bg-muted/30 p-4 text-sm">
      <input type="checkbox" name={name} value="true" defaultChecked={defaultChecked} className="mt-1 h-4 w-4" />
      <span>
        <span className="block font-medium">{title}</span>
        {description ? <span className="block text-muted-foreground">{description}</span> : null}
      </span>
    </label>
  );
}

export function ShippingSettingsForm({
  settings,
  countries
}: {
  settings: ShippingSettings;
  countries: CountryOption[];
}) {
  const [rates, setRates] = useState<ShippingCountryRate[]>(settings.countryRates);
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const countryMap = useMemo(() => new Map(countries.map((country) => [country.iso2, country])), [countries]);
  const countryRatesJson = JSON.stringify(rates);

  function addRate() {
    const nextCountry = countries.find((country) => !rates.some((rate) => rate.countryCode === country.iso2));
    if (!nextCountry) {
      setStatus("error");
      setMessage("所有國家 / 地區都已添加。");
      return;
    }

    setRates((current) => [
      ...current,
      {
        countryCode: nextCountry.iso2,
        countryName: nextCountry.label,
        shippingAmount: 0,
        freeShippingThreshold: null
      }
    ]);
  }

  function updateRate(index: number, nextRate: ShippingCountryRate) {
    setRates((current) => current.map((rate, currentIndex) => (currentIndex === index ? nextRate : rate)));
  }

  function updateCountry(index: number, countryCode: string) {
    const country = countryMap.get(countryCode);
    if (!country) return;

    updateRate(index, {
      ...rates[index],
      countryCode: country.iso2,
      countryName: country.label
    });
  }

  function updateAmount(index: number, key: "shippingAmount" | "freeShippingThreshold", value: string) {
    const parsed = Number(value);
    const amount = Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
    updateRate(index, {
      ...rates[index],
      [key]: key === "freeShippingThreshold" && value.trim() === "" ? null : amount
    });
  }

  return (
    <form
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        setStatus("idle");
        setMessage("");

        const duplicate = new Set<string>();
        for (const rate of rates) {
          if (duplicate.has(rate.countryCode)) {
            setStatus("error");
            setMessage(errorText("duplicate_country_rate"));
            return;
          }
          duplicate.add(rate.countryCode);
        }

        const formData = new FormData(event.currentTarget);
        startTransition(async () => {
          const result = await updateShippingSettings(formData);
          setStatus(result.ok ? "saved" : "error");
          setMessage(result.ok ? "" : errorText(result.error));
        });
      }}
    >
      <AdminToast
        type={status === "error" ? "error" : "success"}
        message={status === "saved" ? "配送設置已保存。" : message}
      />
      <input type="hidden" name="countryRatesJson" value={countryRatesJson} />

      <section className="space-y-4 rounded-md border bg-card p-5">
        <h2 className="text-lg font-semibold">基礎配送設置</h2>
        <Toggle
          name="enabled"
          title="啟用配送 / 運費計算"
          description="關閉時，Checkout 會將運費計為 0。"
          defaultChecked={settings.enabled}
        />
        <div className="grid gap-4 md:grid-cols-3">
          <label className="space-y-2 text-sm">
            <span className="font-medium">默認幣種</span>
            <input name="currency" defaultValue={settings.currency} className={inputClass()} />
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">默認運費</span>
            <input name="defaultShippingAmount" type="number" min="0" step="0.01" defaultValue={settings.defaultShippingAmount} className={inputClass()} />
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">滿額包郵金額</span>
            <input name="freeShippingThreshold" type="number" min="0" step="0.01" defaultValue={settings.freeShippingThreshold} className={inputClass()} />
          </label>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <Toggle
            name="freeShippingEnabled"
            title="啟用全局滿額包郵"
            defaultChecked={settings.freeShippingEnabled}
          />
          <Toggle
            name="digitalProductsFreeShipping"
            title="虛擬商品免運費"
            defaultChecked={settings.digitalProductsFreeShipping}
          />
          <Toggle
            name="serviceProductsFreeShipping"
            title="服務商品免運費"
            defaultChecked={settings.serviceProductsFreeShipping}
          />
        </div>
      </section>

      <section className="space-y-4 rounded-md border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">國家 / 地區運費規則</h2>
            <p className="mt-1 text-sm text-muted-foreground">未命中規則時使用默認運費。國家自己的滿額包郵金額會優先於全局設置。</p>
          </div>
          <Button type="button" variant="outline" onClick={addRate}>
            新增國家規則
          </Button>
        </div>

        {rates.length ? (
          <div className="space-y-3">
            {rates.map((rate, index) => (
              <div key={`${rate.countryCode}-${index}`} className="grid gap-3 rounded-md border bg-muted/20 p-3 md:grid-cols-[minmax(180px,1fr)_140px_160px_auto] md:items-end">
                <label className="space-y-2 text-sm">
                  <span className="font-medium">國家 / 地區</span>
                  <select value={rate.countryCode} onChange={(event) => updateCountry(index, event.target.value)} className={inputClass()}>
                    {countries.map((country) => (
                      <option key={country.iso2} value={country.iso2}>
                        {country.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-2 text-sm">
                  <span className="font-medium">運費</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={rate.shippingAmount}
                    onChange={(event) => updateAmount(index, "shippingAmount", event.target.value)}
                    className={inputClass()}
                  />
                </label>
                <label className="space-y-2 text-sm">
                  <span className="font-medium">滿額包郵</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={rate.freeShippingThreshold ?? ""}
                    onChange={(event) => updateAmount(index, "freeShippingThreshold", event.target.value)}
                    className={inputClass()}
                    placeholder="可留空"
                  />
                </label>
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => setRates((current) => current.filter((_, currentIndex) => currentIndex !== index))}
                >
                  刪除
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-md border bg-muted/30 p-4 text-sm text-muted-foreground">尚未添加國家 / 地區運費規則。</p>
        )}
      </section>

      <Button type="submit" disabled={pending}>
        {pending ? "保存中..." : "保存配送設置"}
      </Button>
    </form>
  );
}
