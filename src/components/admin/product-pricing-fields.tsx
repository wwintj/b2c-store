"use client";

import { useMemo, useState } from "react";
import { currencyDefinitions, formatMoney, minorToMajor, type CurrencyCode } from "@/lib/currency";

const currencyNames: Record<CurrencyCode, string> = {
  USD: "美元", CNY: "人民币", EUR: "欧元", GBP: "英镑", HKD: "港币", SGD: "新加坡元",
  JPY: "日元", AUD: "澳元", CAD: "加元", AED: "阿联酋迪拉姆", SAR: "沙特里亚尔", RUB: "俄罗斯卢布"
};

function validAmount(value: string) {
  const amount = Number(value);
  return value.trim() && Number.isFinite(amount) && amount >= 0 ? amount : null;
}

export function ProductPricingFields({
  basePrice,
  enabledCurrencies,
  priceOverrides,
  rates,
  initialEntryCurrency,
  embedded = false,
  fieldErrors = {}
}: {
  basePrice: string;
  enabledCurrencies: CurrencyCode[];
  priceOverrides?: Partial<Record<CurrencyCode, bigint>>;
  rates: Partial<Record<CurrencyCode, number>>;
  initialEntryCurrency: CurrencyCode;
  embedded?: boolean;
  fieldErrors?: Record<string, string>;
}) {
  const initialCurrency = enabledCurrencies.includes(initialEntryCurrency) ? initialEntryCurrency : "USD";
  const initialOverride = initialCurrency === "USD" ? undefined : priceOverrides?.[initialCurrency];
  const [entryCurrency, setEntryCurrency] = useState<CurrencyCode>(initialCurrency);
  const [entryAmount, setEntryAmount] = useState(
    typeof initialOverride === "bigint" ? String(minorToMajor(initialOverride, initialCurrency)) : basePrice
  );
  const [overrideValues, setOverrideValues] = useState<Partial<Record<CurrencyCode, string>>>(() =>
    Object.fromEntries(enabledCurrencies.map((code) => {
      const value = priceOverrides?.[code];
      return [code, typeof value === "bigint" ? String(minorToMajor(value, code)) : ""];
    }))
  );

  const calculation = useMemo(() => {
    const entered = validAmount(entryAmount);
    if (entered === null) return { error: entryAmount.trim() ? "请输入不小于 0 的有效价格。" : "请输入主价格。", baseUsd: null };
    const rate = entryCurrency === "USD" ? 1 : rates[entryCurrency];
    if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) {
      return { error: `缺少 ${entryCurrency} 汇率，无法反算 USD 基础价格。请先在货币与汇率设置中配置汇率。`, baseUsd: null };
    }
    return { error: "", baseUsd: entered / rate };
  }, [entryAmount, entryCurrency, rates]);

  const advancedCurrencies = enabledCurrencies.filter((code) => code !== "USD" && code !== entryCurrency);

  function previewFor(code: CurrencyCode) {
    const entered = validAmount(entryAmount);
    if (code === entryCurrency && entered !== null) return { amount: entered, source: "录入价格 / 手动覆盖" };
    if (code === "USD" && calculation.baseUsd !== null) return { amount: calculation.baseUsd, source: "系统基础价格" };
    const override = validAmount(overrideValues[code] ?? "");
    if (override !== null) return { amount: override, source: "手动覆盖" };
    const rate = rates[code];
    if (calculation.baseUsd !== null && typeof rate === "number" && rate > 0) return { amount: calculation.baseUsd * rate, source: "按汇率换算" };
    return null;
  }

  const content = <>
    <div><h3 className="font-semibold">主价格录入</h3><p className="mt-1 text-sm text-muted-foreground">选择你习惯的币种录入主价格；系统仍统一保存 USD 基础价。</p></div>

    <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-4">
      <h3 className="font-semibold text-blue-950">价格换算</h3>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <label className="space-y-2 text-sm"><span className="font-medium">录入币种</span><select name="priceEntryCurrency" value={entryCurrency} onChange={(event) => setEntryCurrency(event.target.value as CurrencyCode)} aria-invalid={Boolean(fieldErrors.priceEntryCurrency)} aria-describedby={fieldErrors.priceEntryCurrency ? "price-entry-currency-error" : undefined} className={`h-10 w-full rounded-md border bg-background px-3 ${fieldErrors.priceEntryCurrency ? "border-destructive ring-1 ring-destructive" : ""}`}>{enabledCurrencies.map((code) => <option key={code} value={code}>{code} {currencyNames[code]}</option>)}</select>{fieldErrors.priceEntryCurrency ? <span id="price-entry-currency-error" className="block text-xs text-destructive">{fieldErrors.priceEntryCurrency}</span> : null}</label>
        <label className="space-y-2 text-sm"><span className="font-medium">录入价格</span><input name="priceEntryAmount" type="number" min="0" step={currencyDefinitions[entryCurrency].precision === 0 ? "1" : "0.01"} value={entryAmount} onChange={(event) => setEntryAmount(event.target.value)} aria-invalid={Boolean(fieldErrors.priceEntryAmount)} aria-describedby={fieldErrors.priceEntryAmount ? "price-entry-amount-error" : undefined} className={`h-10 w-full rounded-md border bg-background px-3 ${fieldErrors.priceEntryAmount ? "border-destructive ring-1 ring-destructive" : ""}`} />{fieldErrors.priceEntryAmount ? <span id="price-entry-amount-error" className="block text-xs text-destructive">{fieldErrors.priceEntryAmount}</span> : null}</label>
      </div>
      {calculation.error ? <p className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-700">{calculation.error}</p> : null}
      <input type="hidden" name="basePrice" value={calculation.baseUsd?.toFixed(2) ?? ""} />
      <div className="mt-4"><p className="text-sm font-semibold">自动换算预览</p><div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{enabledCurrencies.map((code) => {
        const preview = previewFor(code);
        return <div key={code} className="rounded-md border bg-background p-3 text-sm"><span className="font-medium">{code}：</span>{preview ? <><span>{formatMoney(preview.amount, code, "zh")}</span><span className="mt-1 block text-xs text-muted-foreground">{preview.source}</span></> : <span className="text-red-600">缺少汇率</span>}</div>;
      })}</div></div>
    </div>

    <details className="mt-5 rounded-md border bg-muted/20 p-4">
      <summary className="cursor-pointer font-semibold">高级：手动覆盖其它币种价格</summary>
      <p className="mt-2 text-sm text-muted-foreground">通常不需要填写。只有需要特殊心理价时才填写；留空则按 USD 基础价格和后台汇率换算。</p>
      {advancedCurrencies.length ? <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">{advancedCurrencies.map((code) => {
        const value = overrideValues[code] ?? "";
        const error = fieldErrors[`priceOverride_${code}`];
        return <label key={code} className="space-y-2 rounded-md border bg-background p-4 text-sm"><span className="font-semibold">{code} {currencyNames[code]}覆盖价</span><input name={`priceOverride_${code}`} type="number" min="0" step={currencyDefinitions[code].precision === 0 ? "1" : "0.01"} value={value} onChange={(event) => setOverrideValues((current) => ({ ...current, [code]: event.target.value }))} placeholder="留空则按汇率换算" aria-invalid={Boolean(error)} aria-describedby={error ? `price-override-${code}-error` : undefined} className={`h-10 w-full rounded-md border bg-background px-3 ${error ? "border-destructive ring-1 ring-destructive" : ""}`} />{error ? <span id={`price-override-${code}-error`} className="block text-xs text-destructive">{error}</span> : null}</label>;
      })}</div> : <p className="mt-3 text-sm text-muted-foreground">当前没有其它启用币种。</p>}
    </details>
  </>;

  if (embedded) {
    return <div className="space-y-5">{content}</div>;
  }

  return <section className="space-y-5 rounded-md border bg-card p-5">{content}</section>;
}
