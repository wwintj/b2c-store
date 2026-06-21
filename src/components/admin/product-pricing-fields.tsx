"use client";

import { useState } from "react";
import { currencyDefinitions, formatMoney, minorToMajor, type CurrencyCode } from "@/lib/currency";

function moneyPreview(value: string, currency: CurrencyCode) {
  if (!value.trim()) return null;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) return "请输入不小于 0 的有效金额。";
  return formatMoney(amount, currency, "zh");
}

export function ProductPricingFields({
  basePrice,
  enabledCurrencies,
  priceOverrides
}: {
  basePrice: string;
  enabledCurrencies: CurrencyCode[];
  priceOverrides?: Partial<Record<CurrencyCode, bigint>>;
}) {
  const [baseValue, setBaseValue] = useState(basePrice);
  const [overrideValues, setOverrideValues] = useState<Partial<Record<CurrencyCode, string>>>(() =>
    Object.fromEntries(enabledCurrencies.map((code) => {
      const value = priceOverrides?.[code];
      return [code, typeof value === "bigint" ? String(minorToMajor(value, code)) : ""];
    }))
  );
  const basePreview = moneyPreview(baseValue, "USD");
  const overrideCurrencies = enabledCurrencies.filter((code) => code !== "USD");
  const cnyEnabled = overrideCurrencies.includes("CNY");
  const otherCurrencies = overrideCurrencies.filter((code) => code !== "CNY");

  const currencyField = (code: CurrencyCode, prominent = false) => {
    const value = overrideValues[code] ?? "";
    const preview = moneyPreview(value, code);
    return <label key={code} className={`space-y-2 rounded-md border p-4 text-sm ${prominent ? "border-amber-300 bg-amber-50/70 shadow-sm" : "bg-background"}`}>
      <span className="block font-semibold">{prominent ? "人民币价格（CNY 覆盖价）" : `${code} ${currencyDefinitions[code].name}价格`}</span>
      <input name={`priceOverride_${code}`} type="number" min="0" step={currencyDefinitions[code].precision === 0 ? "1" : "0.01"} value={value} onChange={(event) => setOverrideValues((current) => ({ ...current, [code]: event.target.value }))} placeholder="留空则按汇率换算" className="h-10 w-full rounded-md border bg-background px-3" />
      {preview ? <p className={`text-sm font-medium ${preview.startsWith("请输入") ? "text-red-600" : "text-foreground"}`}>预览：{preview}</p> : null}
      <p className="text-xs leading-5 text-muted-foreground">{prominent ? "填写后，前台选择 CNY 时优先显示该人民币价格；留空则按 USD 基础价格 × 汇率自动换算。" : "填写后优先使用手动价格；留空时按 USD 基础价格和后台汇率自动换算。"}</p>
    </label>;
  };

  return <>
    <section className="rounded-md border bg-card p-5">
      <h2 className="text-lg font-semibold">产品价格</h2>
      <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(240px,0.8fr)]">
        <label className="space-y-2 text-sm">
          <span className="block font-semibold">基础价格（USD）</span>
          <input name="basePrice" type="number" step="0.01" min="0" value={baseValue} onChange={(event) => setBaseValue(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3" />
          {basePreview ? <p className={`text-sm font-medium ${basePreview.startsWith("请输入") ? "text-red-600" : "text-foreground"}`}>预览：{basePreview}</p> : null}
        </label>
        <div className="rounded-md border border-blue-200 bg-blue-50/70 p-4 text-sm">
          <p className="font-semibold text-blue-900">基础币种：USD</p>
          <p className="mt-2 leading-6 text-blue-800">产品基础价格统一以 USD 保存，用于国际默认价格和汇率换算。</p>
          <p className="mt-1 leading-6 text-blue-800">输入金额始终代表美元；人民币售价请在下方 CNY 覆盖价中填写。</p>
        </div>
      </div>
    </section>

    <section className="rounded-md border bg-card p-5">
      <h2 className="text-lg font-semibold">多币种价格覆盖</h2>
      <p className="mt-1 text-sm text-muted-foreground">填写覆盖价时优先使用手动价格；留空时按 USD 基础价格和后台汇率自动换算。</p>
      {cnyEnabled ? <div className="mt-4">{currencyField("CNY", true)}</div> : null}
      {otherCurrencies.length ? <div className="mt-5 space-y-3"><h3 className="text-sm font-semibold">其它币种价格覆盖</h3><div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{otherCurrencies.map((code) => currencyField(code))}</div></div> : null}
    </section>
  </>;
}
