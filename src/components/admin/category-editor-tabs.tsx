"use client";

import type { KeyboardEvent } from "react";

export type CategoryEditorTabOption<T extends string> = {
  id: T;
  label: string;
  status?: "complete" | "incomplete";
  disabledLabel?: string;
};

export function CategoryEditorTabs<T extends string>({
  ariaLabel,
  idPrefix,
  tabs,
  activeTab,
  onChange,
  compact = false
}: {
  ariaLabel: string;
  idPrefix: string;
  tabs: Array<CategoryEditorTabOption<T>>;
  activeTab: T;
  onChange: (tab: T) => void;
  compact?: boolean;
}) {
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const currentIndex = tabs.findIndex((tab) => tab.id === activeTab);
    const nextIndex = event.key === "Home"
      ? 0
      : event.key === "End"
        ? tabs.length - 1
        : event.key === "ArrowLeft"
          ? (currentIndex - 1 + tabs.length) % tabs.length
          : (currentIndex + 1) % tabs.length;
    const next = tabs[nextIndex];
    onChange(next.id);
    event.currentTarget.querySelector<HTMLButtonElement>(`#${idPrefix}-tab-${next.id}`)?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
      className="flex max-w-full gap-1 overflow-x-auto border-b pb-px [scrollbar-width:thin]"
    >
      {tabs.map((tab) => {
        const active = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            id={`${idPrefix}-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={`${idPrefix}-panel-${tab.id}`}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(tab.id)}
            className={`${compact ? "min-h-10 px-3 text-sm" : "min-h-11 px-4 text-sm"} inline-flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${active ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"}`}
          >
            <span>{tab.label}</span>
            {tab.status ? (
              <span className={tab.status === "complete" ? "text-emerald-600" : "text-amber-600"} aria-label={tab.status === "complete" ? "已完成" : "待完善"}>
                {tab.status === "complete" ? "✓" : "!"}
              </span>
            ) : null}
            {tab.disabledLabel ? <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">{tab.disabledLabel}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
