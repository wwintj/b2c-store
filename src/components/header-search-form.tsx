"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";

export function HeaderSearchForm({
  placeholder,
  className = "w-full"
}: {
  placeholder: string;
  className?: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmed = query.trim();
    router.push(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/search");
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`flex min-w-0 items-center gap-2 ${className}`}
    >
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={placeholder}
        className="h-9 min-w-0 flex-1 rounded-md border bg-background px-3 text-sm"
      />
      <Button type="submit" size="icon" variant="outline" aria-label="Search">
        <Search className="h-4 w-4" />
      </Button>
    </form>
  );
}
