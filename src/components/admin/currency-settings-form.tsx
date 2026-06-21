"use client";

import { useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import { currencyDefinitions, supportedCurrencyCodes } from "@/lib/currency";
import type { CurrencySettings } from "@/lib/settings/currency-settings";
import { updateCurrencySettings } from "@/lib/settings/currency-settings-actions";

export function CurrencySettingsForm({ settings }: { settings: CurrencySettings }) {
  const [enabled, setEnabled] = useState(settings.enabledCurrencies);
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  return <form className="space-y-6" onSubmit={(event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await updateCurrencySettings(data);
      setStatus(result.ok ? "saved" : "error");
      setMessage(result.ok ? "货币与汇率设置已保存。" : result.error?.startsWith("invalid_rate:") ? `${result.error.split(":")[1]} 汇率必须大于 0。` : "保存失败，请稍后再试。");
    });
  }}>
    <AdminToast type={status === "error" ? "error" : "success"} message={status === "idle" ? undefined : message} />
    <section className="space-y-4 rounded-md border bg-card p-5">
      <div><h2 className="text-lg font-semibold">基础设置</h2><p className="mt-1 text-sm text-muted-foreground">基础币种固定为 USD；当前汇率由后台手动维护，不连接外部汇率 API。</p></div>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="space-y-2 text-sm"><span className="font-medium">基础币种</span><input value="USD" disabled className="h-10 w-full rounded-md border bg-muted px-3" /></label>
        <label className="space-y-2 text-sm"><span className="font-medium">默认显示币种</span><select name="defaultCurrency" defaultValue={settings.defaultCurrency} className="h-10 w-full rounded-md border bg-background px-3">{enabled.map((code) => <option key={code}>{code}</option>)}</select></label>
      </div>
      {settings.updatedAt ? <p className="text-xs text-muted-foreground">最近更新：{new Date(settings.updatedAt).toLocaleString("zh-CN")}</p> : null}
    </section>
    <section className="space-y-3 rounded-md border bg-card p-5">
      <h2 className="text-lg font-semibold">启用币种与汇率</h2>
      <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-sm"><thead><tr className="border-b text-left"><th className="py-2">启用</th><th>币种</th><th>名称</th><th>1 USD 等于</th></tr></thead><tbody>{supportedCurrencyCodes.map((code) => <tr key={code} className="border-b last:border-0"><td className="py-3"><input type="checkbox" name="enabledCurrencies" value={code} checked={code === "USD" || enabled.includes(code)} disabled={code === "USD"} onChange={(event) => setEnabled((current) => event.target.checked ? [...current, code] : current.filter((item) => item !== code))} />{code === "USD" ? <input type="hidden" name="enabledCurrencies" value="USD" /> : null}</td><td className="font-medium">{code}</td><td>{currencyDefinitions[code].name}</td><td><input name={`rate_${code}`} type="number" min="0.00000001" step="0.00000001" defaultValue={settings.rates[code]} disabled={code === "USD"} className="h-9 w-40 rounded-md border bg-background px-3" />{code === "USD" ? <input type="hidden" name="rate_USD" value="1" /> : null}</td></tr>)}</tbody></table></div>
    </section>
    <Button type="submit" disabled={pending}>{pending ? "保存中..." : "保存货币设置"}</Button>
  </form>;
}
