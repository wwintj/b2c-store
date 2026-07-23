"use client";

import { useDeferredValue, useState } from "react";
import { Search, X } from "lucide-react";
import type { LocalizedFaqGroup } from "@/lib/faq";

export type FaqPageText = {
  eyebrow: string;
  title: string;
  description: string;
  searchLabel: string;
  searchPlaceholder: string;
  allCategories: string;
  clearSearch: string;
  resultCount: string;
  noResults: string;
  empty: string;
  uncategorized: string;
  expand: string;
  collapse: string;
};

export function FaqBrowser({
  groups,
  text,
  rtl = false
}: {
  groups: LocalizedFaqGroup[];
  text: FaqPageText;
  rtl?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const deferredQuery = useDeferredValue(query.trim().toLocaleLowerCase());
  const visibleGroups = groups.flatMap((group) => {
    if (categoryId !== "all" && categoryId !== group.id) return [];
    const items = group.items.filter((item) => {
      if (!deferredQuery) return true;
      return `${group.name}\n${item.question}\n${item.answer}`.toLocaleLowerCase().includes(deferredQuery);
    });
    return items.length ? [{ ...group, items }] : [];
  });
  const resultCount = visibleGroups.reduce((total, group) => total + group.items.length, 0);

  return (
    <div className="space-y-8" dir={rtl ? "rtl" : "ltr"}>
      <section className="max-w-3xl space-y-3">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">{text.eyebrow}</p>
        <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">{text.title}</h1>
        <p className="text-base leading-7 text-muted-foreground">{text.description}</p>
      </section>

      {groups.length ? (
        <>
          <section className="space-y-4 rounded-2xl border bg-card p-5">
            <label className="block space-y-2 text-sm">
              <span className="font-medium text-foreground">{text.searchLabel}</span>
              <span className="relative block">
                <Search className={`pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground ${rtl ? "right-3" : "left-3"}`} />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={text.searchPlaceholder}
                  className={`h-11 w-full rounded-md border bg-background pr-11 text-sm outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring ${rtl ? "pl-11 pr-10" : "pl-10"}`}
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    className={`absolute top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground ${rtl ? "left-3" : "right-3"}`}
                    aria-label={text.clearSearch}
                  >
                    <X className="h-4 w-4" />
                  </button>
                ) : null}
              </span>
            </label>
            <div className="flex flex-wrap gap-2" role="group" aria-label={text.allCategories}>
              <button
                type="button"
                onClick={() => setCategoryId("all")}
                aria-pressed={categoryId === "all"}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  categoryId === "all"
                    ? "bg-primary text-primary-foreground"
                    : "border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {text.allCategories}
              </button>
              {groups.map((group) => (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => setCategoryId(group.id)}
                  aria-pressed={categoryId === group.id}
                  className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                    categoryId === group.id
                      ? "bg-primary text-primary-foreground"
                      : "border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  {group.name}
                </button>
              ))}
            </div>
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {text.resultCount.replace("{count}", String(resultCount))}
            </p>
          </section>

          {visibleGroups.length ? (
            <div className="grid gap-6">
              {visibleGroups.map((group) => (
                <section key={group.id} className="rounded-2xl border bg-card p-5">
                  <div className="mb-3">
                    <h2 className="text-xl font-semibold text-foreground">{group.name}</h2>
                    {group.description ? <p className="mt-1 text-sm leading-6 text-muted-foreground">{group.description}</p> : null}
                  </div>
                  <div className="divide-y">
                    {group.items.map((item) => (
                      <details key={item.id} id={`faq-${item.id}`} className="group scroll-mt-24 py-4">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-foreground marker:content-none">
                          <span className="min-w-0 leading-6">{item.question}</span>
                          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border text-lg text-muted-foreground transition-transform group-open:rotate-45" aria-hidden="true">+</span>
                          <span className="sr-only">{text.expand} / {text.collapse}</span>
                        </summary>
                        <div className="mt-3 whitespace-pre-wrap text-sm leading-7 text-muted-foreground">
                          {item.answer}
                        </div>
                      </details>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border bg-card p-8 text-center text-sm text-muted-foreground">
              {text.noResults}
              {query ? (
                <button type="button" onClick={() => setQuery("")} className="ml-2 font-medium text-primary hover:underline">
                  {text.clearSearch}
                </button>
              ) : null}
            </div>
          )}
        </>
      ) : (
        <div className="rounded-2xl border bg-card p-8 text-sm text-muted-foreground">{text.empty}</div>
      )}
    </div>
  );
}
