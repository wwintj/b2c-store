"use client";

import { useMemo, useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import type { CountryOption } from "@/lib/countries";
import type { TaxCountryRate, TaxSettings } from "@/lib/settings/tax-settings";
import { updateTaxSettings } from "@/lib/settings/tax-settings-actions";

function inputClass() {
  return "h-10 w-full rounded-md border bg-background px-3 text-sm";
}

function errorText(error?: string) {
  if (error === "invalid_currency") return "默認幣種必須是 3 位 ISO 代碼，例如 USD。";
  if (error === "duplicate_country_rate") return "同一個國家 / 地區不能重複添加。";
  if (error === "invalid_country_rates") return "國家 / 地區稅率規則格式不正確，請檢查稅率不能為負數。";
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

export function TaxSettingsForm({
  settings,
  countries
}: {
  settings: TaxSettings;
  countries: CountryOption[];
}) {
  const [rates, setRates] = useState<TaxCountryRate[]>(settings.countryRates);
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
        taxRate: 0
      }
    ]);
  }

  function updateRate(index: number, nextRate: TaxCountryRate) {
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

  function updateTaxRate(index: number, value: string) {
    const parsed = Number(value);
    updateRate(index, {
      ...rates[index],
      taxRate: Number.isFinite(parsed) ? Math.max(0, parsed) : 0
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
          const result = await updateTaxSettings(formData);
          setStatus(result.ok ? "saved" : "error");
          setMessage(result.ok ? "" : errorText(result.error));
        });
      }}
    >
      <AdminToast
        type={status === "error" ? "error" : "success"}
        message={status === "saved" ? "税费设置已保存。" : message}
      />
      <input type="hidden" name="countryRatesJson" value={countryRatesJson} />

      <section className="space-y-4 rounded-md border bg-card p-5">
        <h2 className="text-lg font-semibold">基础税费设置</h2>
        <Toggle
          name="enabled"
          title="启用税费计算"
          description="關閉時，Checkout 會將稅費計為 0。"
          defaultChecked={settings.enabled}
        />
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-sm">
            <span className="font-medium">默認幣種</span>
            <input name="currency" defaultValue={settings.currency} className={inputClass()} />
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">默認稅率（%）</span>
            <input name="defaultTaxRate" type="number" min="0" step="0.01" defaultValue={settings.defaultTaxRate} className={inputClass()} />
          </label>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Toggle
            name="pricesIncludeTax"
            title="商品價格已含稅"
            description="開啟後，稅費只作拆分顯示，不會額外加到總計。"
            defaultChecked={settings.pricesIncludeTax}
          />
          <Toggle
            name="taxShipping"
            title="對運費計稅"
            description="開啟後，運費會加入稅基計算。"
            defaultChecked={settings.taxShipping}
          />
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <Toggle name="taxPhysicalProducts" title="實物商品計稅" defaultChecked={settings.taxPhysicalProducts} />
          <Toggle name="taxDigitalProducts" title="虛擬商品計稅" defaultChecked={settings.taxDigitalProducts} />
          <Toggle name="taxServiceProducts" title="服務商品計稅" defaultChecked={settings.taxServiceProducts} />
        </div>
      </section>

      <section className="space-y-4 rounded-md border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">國家 / 地區稅率規則</h2>
            <p className="mt-1 text-sm text-muted-foreground">未命中規則時使用默認稅率。</p>
          </div>
          <Button type="button" variant="outline" onClick={addRate}>
            新增國家規則
          </Button>
        </div>

        {rates.length ? (
          <div className="space-y-3">
            {rates.map((rate, index) => (
              <div key={`${rate.countryCode}-${index}`} className="grid gap-3 rounded-md border bg-muted/20 p-3 md:grid-cols-[minmax(180px,1fr)_160px_auto] md:items-end">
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
                  <span className="font-medium">稅率（%）</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={rate.taxRate}
                    onChange={(event) => updateTaxRate(index, event.target.value)}
                    className={inputClass()}
                  />
                </label>
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => setRates((current) => current.filter((_, currentIndex) => currentIndex !== index))}
                >
                  删除
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-md border bg-muted/30 p-4 text-sm text-muted-foreground">尚未添加國家 / 地區稅率規則。</p>
        )}
      </section>

      <p className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
        税率规则会因国家、地区、商品类型和企业注册地不同而变化。本系统只提供基础税费计算配置，请根据当地法规或税务顾问建议设置税率。
      </p>

      <Button type="submit" disabled={pending}>
        {pending ? "保存中..." : "保存税费设置"}
      </Button>
    </form>
  );
}
