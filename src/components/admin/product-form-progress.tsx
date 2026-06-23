"use client";

import { useEffect, useState } from "react";

type Check = { label: string; passed: boolean };

export function ProductFormProgress({ hasPrimaryImage, hasImageAlt }: { hasPrimaryImage: boolean; hasImageAlt: boolean }) {
  const [checks, setChecks] = useState<Check[]>([]);

  useEffect(() => {
    const form = document.getElementById("product-form") as HTMLFormElement | null;
    if (!form) return;
    const update = () => {
      const data = new FormData(form);
      const text = (name: string) => String(data.get(name) ?? "").trim();
      const price = Number(text("basePrice"));
      setChecks([
        { label: "默认语言标题", passed: Boolean(text("title")) },
        { label: "短描述", passed: Boolean(text("shortDescription")) },
        { label: "详情描述", passed: Boolean(text("description")) },
        { label: "Slug", passed: Boolean(text("slug")) },
        { label: "有效价格", passed: Number.isFinite(price) && price >= 0 },
        { label: "产品主图", passed: hasPrimaryImage || Boolean(text("imageUrl")) },
        { label: "SEO Title", passed: Boolean(text("seoTitle")) },
        { label: "Meta Description", passed: Boolean(text("seoDescription")) },
        { label: "图片 ALT", passed: hasImageAlt },
        { label: "发布状态", passed: Boolean(text("status")) }
      ]);
    };
    update();
    form.addEventListener("input", update);
    form.addEventListener("change", update);
    return () => { form.removeEventListener("input", update); form.removeEventListener("change", update); };
  }, [hasImageAlt, hasPrimaryImage]);

  const completed = checks.filter((item) => item.passed).length;
  return <aside className="rounded-md border bg-card p-4" aria-label="保存前检查">
    <div className="flex items-center justify-between gap-3"><div><h2 className="font-semibold">保存前检查</h2><p className="mt-1 text-xs text-muted-foreground">建议项不会阻止保存。</p></div><span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-semibold text-primary">{completed}/{checks.length || 10}</span></div>
    <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(completed / (checks.length || 10)) * 100}%` }} /></div>
    <ul className="mt-4 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-5">{checks.map((item) => <li key={item.label} className={item.passed ? "text-emerald-700" : "text-amber-700"}><span aria-hidden="true">{item.passed ? "✓" : "○"}</span> {item.label}</li>)}</ul>
  </aside>;
}
