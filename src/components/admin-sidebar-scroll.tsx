"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

const storageKey = "adminSidebarScrollTop";
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function AdminSidebarScroll({
  children,
  className
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLElement>(null);

  useIsoLayoutEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }

    const restoreScrollTop = () => {
      const savedScrollTop = Number(window.sessionStorage.getItem(storageKey) ?? "0");
      if (!Number.isFinite(savedScrollTop) || savedScrollTop <= 0) {
        return;
      }

      element.scrollTop = savedScrollTop;
    };

    restoreScrollTop();
    const restoreFrame = window.requestAnimationFrame(restoreScrollTop);

    const handleScroll = () => {
      window.sessionStorage.setItem(storageKey, String(element.scrollTop));
    };

    const saveCurrentScroll = () => {
      window.sessionStorage.setItem(storageKey, String(element.scrollTop));
    };

    element.addEventListener("scroll", handleScroll, { passive: true });
    element.addEventListener("click", saveCurrentScroll, { capture: true });
    return () => {
      window.cancelAnimationFrame(restoreFrame);
      saveCurrentScroll();
      element.removeEventListener("scroll", handleScroll);
      element.removeEventListener("click", saveCurrentScroll, { capture: true });
    };
  }, []);

  return (
    <nav ref={ref} className={className}>
      {children}
    </nav>
  );
}
