"use client";

import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";

export function HeaderSearchForm({
  placeholder,
  locale = "zh",
  className = "w-full",
  onNavigate,
  autoFocus = false
}: {
  placeholder: string;
  locale?: Locale;
  className?: string;
  onNavigate?: () => void;
  autoFocus?: boolean;
}) {
  const router = useRouter();
  const t = useTranslations("common");
  const [query, setQuery] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmed = query.trim().slice(0, 100);
    const searchPath = localePathFor("/search", locale);
    router.push(trimmed ? `${searchPath}?q=${encodeURIComponent(trimmed)}` : searchPath);
    onNavigate?.();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`flex min-w-0 items-center gap-2 ${className}`}
    >
      <input
        autoFocus={autoFocus}
        value={query}
        onChange={(event) => setQuery(event.target.value.slice(0, 100))}
        placeholder={placeholder}
        maxLength={100}
        className="h-9 min-w-0 flex-1 rounded-md border bg-background px-3 text-sm"
      />
      <Button type="submit" size="icon" variant="outline" aria-label={t("search")}>
        <Search className="h-4 w-4" />
      </Button>
    </form>
  );
}
