"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import { useEffect, useRef, useState } from "react";
import { Shield, User } from "lucide-react";
import { Button } from "@/components/ui/button";

export type AccountMenuItem = {
  href: string;
  label: string;
  highlight?: boolean;
  badge?: number;
};

export function AccountMenu({
  ariaLabel,
  items,
  logoutLabel,
  displayName
}: {
  ariaLabel: string;
  items: AccountMenuItem[];
  logoutLabel: string;
  displayName?: string;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const hasAdminLink = items.some((item) => item.highlight);

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <Button
        type="button"
        variant="ghost"
        size={displayName ? "sm" : "icon"}
        className={displayName ? "gap-2 px-2 sm:px-3" : undefined}
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        {hasAdminLink ? <Shield className="h-4 w-4" /> : <User className="h-4 w-4" />}
        {displayName ? (
          <span className="hidden max-w-24 truncate sm:inline">{displayName}</span>
        ) : null}
      </Button>

      {open ? (
        <div className="absolute right-0 z-[80] mt-2 w-48 overflow-hidden rounded-md border bg-background p-1 text-sm shadow-lg">
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center justify-between gap-2 rounded-sm px-3 py-2 hover:bg-muted ${
                item.highlight ? "font-semibold text-primary" : "text-foreground"
              }`}
              onClick={() => setOpen(false)}
            >
              <span>{item.label}</span>
              {item.badge ? (
                <span className="ml-2 rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">
                  {item.badge}
                </span>
              ) : null}
            </Link>
          ))}
          <button
            type="button"
            className="block w-full rounded-sm px-3 py-2 text-left text-foreground hover:bg-muted"
            onClick={() => {
              setOpen(false);
              void signOut({ callbackUrl: "/" });
            }}
          >
            {logoutLabel}
          </button>
        </div>
      ) : null}
    </div>
  );
}
