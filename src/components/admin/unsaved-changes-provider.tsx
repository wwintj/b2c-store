"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

const unsavedChangesMessage = "当前页面有未保存修改。如果离开此页面，这些修改将会丢失。是否继续离开？";

type UnsavedChangesContextValue = {
  hasUnsavedChanges: boolean;
  setHasUnsavedChanges: (value: boolean) => void;
  setUnsavedChangesSource: (source: string, value: boolean) => void;
  confirmIfUnsaved: () => boolean;
};

const UnsavedChangesContext = createContext<UnsavedChangesContextValue | null>(null);

function shouldIgnoreClick(event: MouseEvent) {
  return event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
}

function isSamePageUrl(url: URL) {
  return url.pathname === window.location.pathname && url.search === window.location.search && url.hash !== "";
}

export function AdminUnsavedChangesProvider({ children }: { children: React.ReactNode }) {
  const [hasUnsavedChanges, setHasUnsavedChangesState] = useState(false);
  const dirtyRef = useRef(false);
  const dirtySourcesRef = useRef(new Set<string>());
  const popGuardActiveRef = useRef(false);
  const allowNextPopRef = useRef(false);

  const setUnsavedChangesSource = useCallback((source: string, value: boolean) => {
    if (value) dirtySourcesRef.current.add(source);
    else dirtySourcesRef.current.delete(source);
    const next = dirtySourcesRef.current.size > 0;
    dirtyRef.current = next;
    setHasUnsavedChangesState(next);
  }, []);

  const setHasUnsavedChanges = useCallback((value: boolean) => {
    setUnsavedChangesSource("legacy-form", value);
  }, [setUnsavedChangesSource]);

  const clearAllUnsavedChanges = useCallback(() => {
    dirtySourcesRef.current.clear();
    dirtyRef.current = false;
    setHasUnsavedChangesState(false);
  }, []);

  const confirmIfUnsaved = useCallback(() => {
    if (!dirtyRef.current) {
      return true;
    }

    const confirmed = window.confirm(unsavedChangesMessage);
    if (confirmed) {
      clearAllUnsavedChanges();
    }
    return confirmed;
  }, [clearAllUnsavedChanges]);

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!dirtyRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, []);

  useEffect(() => {
    if (!hasUnsavedChanges || popGuardActiveRef.current) {
      return;
    }

    popGuardActiveRef.current = true;
    window.history.pushState({ ...(window.history.state || {}), __adminUnsavedGuard: true }, "", window.location.href);
  }, [hasUnsavedChanges]);

  useEffect(() => {
    const handlePopState = () => {
      if (!dirtyRef.current) {
        popGuardActiveRef.current = false;
        return;
      }

      if (allowNextPopRef.current) {
        allowNextPopRef.current = false;
        return;
      }

      if (confirmIfUnsaved()) {
        allowNextPopRef.current = true;
        window.setTimeout(() => window.history.back(), 0);
        return;
      }

      window.history.pushState({ ...(window.history.state || {}), __adminUnsavedGuard: true }, "", window.location.href);
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [confirmIfUnsaved]);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (!dirtyRef.current || shouldIgnoreClick(event)) {
        return;
      }

      const target = event.target instanceof Element ? event.target : null;
      const anchor = target?.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) {
        return;
      }

      if (anchor.target && anchor.target !== "_self") {
        return;
      }

      const url = new URL(anchor.href);
      if (url.origin !== window.location.origin || isSamePageUrl(url)) {
        return;
      }

      if (!confirmIfUnsaved()) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, [confirmIfUnsaved]);

  useEffect(() => clearAllUnsavedChanges, [clearAllUnsavedChanges]);

  const value = useMemo(() => ({
    hasUnsavedChanges,
    setHasUnsavedChanges,
    setUnsavedChangesSource,
    confirmIfUnsaved
  }), [confirmIfUnsaved, hasUnsavedChanges, setHasUnsavedChanges, setUnsavedChangesSource]);

  return (
    <UnsavedChangesContext.Provider value={value}>
      {children}
    </UnsavedChangesContext.Provider>
  );
}

export function useAdminUnsavedChanges() {
  const context = useContext(UnsavedChangesContext);
  if (!context) {
    return {
      hasUnsavedChanges: false,
      setHasUnsavedChanges: () => {},
      setUnsavedChangesSource: () => {},
      confirmIfUnsaved: () => true
    };
  }
  return context;
}
