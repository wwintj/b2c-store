"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

type ProductEditSectionProps = {
  id: string;
  title: string;
  description?: string;
  defaultOpen?: boolean;
  children: ReactNode;
};

function currentHash() {
  return window.location.hash.replace(/^#/, "");
}

export function ProductEditSection({
  id,
  title,
  description,
  defaultOpen = false,
  children
}: ProductEditSectionProps) {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(defaultOpen);

  useEffect(() => {
    setOpen(defaultOpen || currentHash() === id);
  }, [defaultOpen, id]);

  useEffect(() => {
    function openAndScroll(shouldScroll: boolean) {
      if (currentHash() !== id) return;
      setOpen(true);
      if (shouldScroll) {
        requestAnimationFrame(() => {
          detailsRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
        });
      }
    }

    function handleHashChange() {
      openAndScroll(true);
    }

    function handleLinkClick(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const link = target.closest(`a[href="#${CSS.escape(id)}"]`);
      if (link) {
        setOpen(true);
      }
    }

    openAndScroll(false);
    window.addEventListener("hashchange", handleHashChange);
    document.addEventListener("click", handleLinkClick);

    return () => {
      window.removeEventListener("hashchange", handleHashChange);
      document.removeEventListener("click", handleLinkClick);
    };
  }, [id]);

  return (
    <details
      ref={detailsRef}
      id={id}
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="scroll-mt-72 rounded-md border bg-card xl:scroll-mt-52"
    >
      <summary className="cursor-pointer px-5 py-4">
        <span className="block text-lg font-semibold">{title}</span>
        {description ? <span className="mt-1 block text-sm text-muted-foreground">{description}</span> : null}
      </summary>
      <div className="border-t p-5">
        {children}
      </div>
    </details>
  );
}
