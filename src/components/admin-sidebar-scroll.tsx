"use client";

import type { ComponentPropsWithoutRef } from "react";

export function AdminSidebarScroll({ children, className, ...props }: ComponentPropsWithoutRef<"nav">) {
  return (
    <nav className={className} {...props}>
      {children}
    </nav>
  );
}
