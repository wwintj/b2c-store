"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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

type MenuPosition = {
  top: number;
  left: number;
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
  const [position, setPosition] = useState<MenuPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = `admin-product-actions-${id}`;

  function openMenu() {
    setPosition(null);
    setOpen(true);
  }

  function closeMenu({ restoreFocus = false } = {}) {
    setOpen(false);
    setPosition(null);
    if (restoreFocus) triggerRef.current?.focus();
  }

  useLayoutEffect(() => {
    if (!open || !triggerRef.current || !menuRef.current) return;

    const viewportMargin = 8;
    const menuOffset = 6;
    const triggerRect = triggerRef.current.getBoundingClientRect();
    const menuRect = menuRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - triggerRect.bottom - menuOffset - viewportMargin;
    const spaceAbove = triggerRect.top - menuOffset - viewportMargin;
    const opensAbove = menuRect.height > spaceBelow && spaceAbove > spaceBelow;
    const desiredTop = opensAbove
      ? triggerRect.top - menuRect.height - menuOffset
      : triggerRect.bottom + menuOffset;
    const top = Math.max(
      viewportMargin,
      Math.min(desiredTop, window.innerHeight - menuRect.height - viewportMargin)
    );
    const desiredLeft = triggerRect.right - menuRect.width;
    const left = Math.max(
      viewportMargin,
      Math.min(desiredLeft, window.innerWidth - menuRect.width - viewportMargin)
    );

    setPosition({ top, left });
  }, [open]);

  useEffect(() => {
    if (!open || !position) return;
    const firstItem = menuRef.current?.querySelector<HTMLElement>("[role='menuitem']:not([disabled])");
    firstItem?.focus();
  }, [open, position]);

  useEffect(() => {
    if (!open) return;

    function closeFromViewport() {
      closeMenu();
    }

    window.addEventListener("resize", closeFromViewport);
    window.addEventListener("scroll", closeFromViewport, true);
    return () => {
      window.removeEventListener("resize", closeFromViewport);
      window.removeEventListener("scroll", closeFromViewport, true);
    };
  }, [open]);

  function handleMenuKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeMenu({ restoreFocus: true });
      return;
    }
    if (event.key === "Tab") {
      closeMenu();
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;

    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>("[role='menuitem']:not([disabled])") ?? []
    );
    if (!items.length) return;

    event.preventDefault();
    const currentIndex = items.indexOf(document.activeElement as HTMLElement);
    if (event.key === "Home") {
      items[0]?.focus();
      return;
    }
    if (event.key === "End") {
      items.at(-1)?.focus();
      return;
    }
    const nextIndex = event.key === "ArrowDown"
      ? (currentIndex + 1) % items.length
      : (currentIndex - 1 + items.length) % items.length;
    items[nextIndex]?.focus();
  }

  const menu = open && typeof document !== "undefined" ? createPortal(
    <>
      <div
        className="fixed inset-0 z-[99]"
        aria-hidden="true"
        onPointerDown={(event) => event.preventDefault()}
        onClick={() => closeMenu({ restoreFocus: true })}
      />
      <div
        ref={menuRef}
        id={menuId}
        role="menu"
        aria-label={`“${title}”的产品操作`}
        onKeyDown={handleMenuKeyDown}
        style={{ top: position?.top ?? 0, left: position?.left ?? 0 }}
        className={`fixed z-[100] max-h-[calc(100vh-1rem)] w-56 max-w-[calc(100vw-1rem)] overflow-y-auto rounded-lg border bg-popover p-1.5 text-popover-foreground opacity-100 shadow-xl ring-1 ring-black/10 ${position ? "visible" : "invisible"}`}
      >
        {viewHref ? (
          <a
            role="menuitem"
            href={viewHref}
            target="_blank"
            rel="noopener noreferrer"
            className={menuItemClassName}
            onClick={() => closeMenu()}
          >
            查看前台页面
          </a>
        ) : null}
        <a role="menuitem" href={checklistHref} className={menuItemClassName} onClick={() => closeMenu()}>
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
    </>,
    document.body
  ) : null;

  return (
    <div className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        aria-label={`打开“${title}”的更多操作`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => open ? closeMenu() : openMenu()}
        className="inline-flex h-9 w-9 items-center justify-center rounded-md border bg-background text-muted-foreground shadow-sm hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Ellipsis className="h-4 w-4" aria-hidden="true" />
      </button>
      {menu}
    </div>
  );
}
