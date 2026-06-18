"use client";

import { useEffect, useRef } from "react";

const storageKey = "adminSidebarScrollTop";

export function AdminSidebarScroll({
  children,
  className
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }

    const savedScrollTop = Number(window.sessionStorage.getItem(storageKey) ?? "0");
    if (Number.isFinite(savedScrollTop) && savedScrollTop > 0) {
      element.scrollTop = savedScrollTop;
    }

    const handleScroll = () => {
      window.sessionStorage.setItem(storageKey, String(element.scrollTop));
    };

    element.addEventListener("scroll", handleScroll, { passive: true });
    return () => element.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <nav ref={ref} className={className}>
      {children}
    </nav>
  );
}
