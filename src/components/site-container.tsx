import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const siteContainerClassName =
  "mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8";

type SiteContainerProps = {
  as?: "div" | "main" | "p";
  children: ReactNode;
  className?: string;
};

export function SiteContainer({
  as: Component = "div",
  children,
  className
}: SiteContainerProps) {
  return (
    <Component className={cn(siteContainerClassName, className)}>
      {children}
    </Component>
  );
}
