"use client";

import { useEffect, useRef, useState } from "react";
import { Ellipsis } from "lucide-react";
import {
  deleteProduct,
  movePinnedProduct,
  toggleProductPinned,
  toggleProductStatus
} from "@/lib/admin/catalog-actions";

type AdminProductActionsMenuProps = {
  id: string;
  title: string;
  status: string;
  isPinned: boolean;
  pinnedIndex: number;
  pinnedCount: number;
  viewHref?: string;
  checklistHref: string;
  returnTo: string;
};

const menuItemClassName =
  "flex w-full items-center rounded-md px-3 py-2 text-left text-sm text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40";

function HiddenFields({ id, returnTo }: { id: string; returnTo: string }) {
  return (
    <>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="returnTo" value={returnTo} />
    </>
  );
}

export function AdminProductActionsMenu({
  id,
  title,
  status,
  isPinned,
  pinnedIndex,
  pinnedCount,
  viewHref,
  checklistHref,
  returnTo
}: AdminProductActionsMenuProps) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  function openMenu() {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = 224;
    const estimatedHeight = 390;
    const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
    const top = rect.bottom + 6 + estimatedHeight > window.innerHeight
      ? Math.max(8, rect.top - estimatedHeight - 6)
      : rect.bottom + 6;
    setPosition({ top, left });
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;

    const firstItem = menuRef.current?.querySelector<HTMLElement>("[role='menuitem']:not([disabled])");
    firstItem?.focus();

    function closeFromPointer(event: PointerEvent) {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !menuRef.current?.contains(target)) setOpen(false);
    }
    function closeFromViewport() {
      setOpen(false);
    }
    document.addEventListener("pointerdown", closeFromPointer);
    window.addEventListener("resize", closeFromViewport);
    window.addEventListener("scroll", closeFromViewport, true);
    return () => {
      document.removeEventListener("pointerdown", closeFromPointer);
      window.removeEventListener("resize", closeFromViewport);
      window.removeEventListener("scroll", closeFromViewport, true);
    };
  }, [open]);

  function handleMenuKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;

    event.preventDefault();
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>("[role='menuitem']:not([disabled])") ?? []
    );
    const currentIndex = items.indexOf(document.activeElement as HTMLElement);
    const nextIndex = event.key === "ArrowDown"
      ? (currentIndex + 1) % items.length
      : (currentIndex - 1 + items.length) % items.length;
    items[nextIndex]?.focus();
  }

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        aria-label={`打开“${title}”的更多操作`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => open ? setOpen(false) : openMenu()}
        className="inline-flex h-9 w-9 items-center justify-center rounded-md border bg-background text-muted-foreground shadow-sm hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Ellipsis className="h-4 w-4" aria-hidden="true" />
      </button>
      {open ? (
        <div
          ref={menuRef}
          role="menu"
          aria-label={`“${title}”的产品操作`}
          onKeyDown={handleMenuKeyDown}
          style={{ top: position.top, left: position.left }}
          className="fixed z-50 w-56 rounded-lg border bg-popover p-1.5 text-popover-foreground shadow-lg"
        >
          {viewHref ? (
            <a
              role="menuitem"
              href={viewHref}
              target="_blank"
              rel="noopener noreferrer"
              className={menuItemClassName}
              onClick={() => setOpen(false)}
            >
              查看前台页面
            </a>
          ) : null}
          <a role="menuitem" href={checklistHref} className={menuItemClassName} onClick={() => setOpen(false)}>
            发布就绪检查
          </a>
          <form action={toggleProductStatus}>
            <HiddenFields id={id} returnTo={returnTo} />
            <input type="hidden" name="status" value={status === "ACTIVE" ? "DRAFT" : "ACTIVE"} />
            <button role="menuitem" type="submit" className={menuItemClassName}>
              {status === "ACTIVE" ? "下架为草稿" : "上架产品"}
            </button>
          </form>
          <form action={toggleProductPinned}>
            <HiddenFields id={id} returnTo={returnTo} />
            <input type="hidden" name="isPinned" value={isPinned ? "false" : "true"} />
            <button role="menuitem" type="submit" className={menuItemClassName}>
              {isPinned ? "取消置顶" : "置顶产品"}
            </button>
          </form>
          {isPinned ? (
            <>
              <form action={movePinnedProduct}>
                <HiddenFields id={id} returnTo={returnTo} />
                <input type="hidden" name="direction" value="up" />
                <button role="menuitem" type="submit" disabled={pinnedIndex <= 0} className={menuItemClassName}>
                  上移
                </button>
              </form>
              <form action={movePinnedProduct}>
                <HiddenFields id={id} returnTo={returnTo} />
                <input type="hidden" name="direction" value="down" />
                <button role="menuitem" type="submit" disabled={pinnedIndex < 0 || pinnedIndex >= pinnedCount - 1} className={menuItemClassName}>
                  下移
                </button>
              </form>
            </>
          ) : null}
          <div className="my-1 border-t" />
          <form action={deleteProduct}>
            <HiddenFields id={id} returnTo={returnTo} />
            <button
              role="menuitem"
              type="submit"
              className={`${menuItemClassName} text-destructive hover:bg-destructive/10 hover:text-destructive`}
              onClick={(event) => {
                if (!window.confirm("确定移入已删除产品吗？产品将不再在前台显示，之后仍可恢复。")) {
                  event.preventDefault();
                }
              }}
            >
              移入已删除产品
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
