"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/routing";
import { createBlogTagInline } from "@/lib/admin/blog-actions";

type TagOption = { id: string; name: string };

export function BlogTagSelector({
  tags,
  selectedTagIds = [],
  defaultEditorLocale = "zh",
  onSelectedTagIdsChange,
  onSelectedTagNamesChange
}: {
  tags: TagOption[];
  selectedTagIds?: string[];
  defaultEditorLocale?: Locale;
  onSelectedTagIdsChange?: (ids: string[]) => void;
  onSelectedTagNamesChange?: (names: string[]) => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [options, setOptions] = useState(tags);
  const [selectedIds, setSelectedIds] = useState(() => Array.from(new Set(selectedTagIds)));
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [creating, startCreating] = useTransition();
  const selectedOptions = useMemo(
    () => options.filter((tag) => selectedIds.includes(tag.id)),
    [options, selectedIds]
  );
  const hiddenSelectedIds = selectedIds.filter((id) => !options.some((tag) => tag.id === id));
  const matches = useMemo(() => {
    const keyword = query.trim().toLocaleLowerCase();
    return options.filter((tag) => !selectedIds.includes(tag.id) && (!keyword || tag.name.toLocaleLowerCase().includes(keyword))).slice(0, 8);
  }, [options, query, selectedIds]);
  const exactMatch = options.find((tag) => tag.name.toLocaleLowerCase() === query.trim().toLocaleLowerCase());
  const trimmedQuery = query.trim();

  useEffect(() => {
    function closeOnOutsideClick(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, []);

  useEffect(() => {
    onSelectedTagNamesChange?.(selectedOptions.map((tag) => tag.name));
  }, [onSelectedTagNamesChange, selectedOptions]);

  useEffect(() => {
    setOptions(tags);
  }, [tags]);

  useEffect(() => {
    setSelectedIds(Array.from(new Set(selectedTagIds)));
  }, [selectedTagIds]);

  function updateSelectedIds(updater: (current: string[]) => string[]) {
    setSelectedIds((current) => {
      const next = updater(current);
      onSelectedTagIdsChange?.(next);
      return next;
    });
  }

  function selectTag(tag: TagOption) {
    updateSelectedIds((current) => current.includes(tag.id) ? current : [...current, tag.id]);
    setQuery("");
    setOpen(false);
  }

  function createTag() {
    const name = query.trim();
    if (!name) return;
    setFeedback(null);
    startCreating(async () => {
      const result = await createBlogTagInline(name, defaultEditorLocale);
      if (!result.ok) {
        setFeedback({ type: "error", message: result.message });
        return;
      }
      setOptions((current) => current.some((tag) => tag.id === result.tag.id) ? current : [...current, result.tag]);
      updateSelectedIds((current) => current.includes(result.tag.id) ? current : [...current, result.tag.id]);
      setQuery("");
      setOpen(false);
      setFeedback({ type: "success", message: result.message });
    });
  }

  return (
    <div ref={rootRef} className="space-y-3">
      {[...selectedIds].map((id) => <input key={id} type="hidden" name="tagIds" value={id} />)}
      {selectedIds.length ? (
        <div className="flex flex-wrap gap-2">
          {selectedOptions.map((tag) => (
            <span key={tag.id} className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1.5 text-sm text-primary">
              {tag.name}
              <button type="button" onClick={() => updateSelectedIds((current) => current.filter((id) => id !== tag.id))} className="rounded-full px-1 hover:bg-primary/10" aria-label={`移除標籤 ${tag.name}`}>×</button>
            </span>
          ))}
          {hiddenSelectedIds.length ? <span className="rounded-full bg-muted px-3 py-1.5 text-xs text-muted-foreground">另有 {hiddenSelectedIds.length} 個已隱藏標籤</span> : null}
        </div>
      ) : <p className="text-sm text-muted-foreground">尚未選擇標籤。</p>}

      <div className="relative">
        <input
          value={query}
          onChange={(event) => { setQuery(event.target.value); setOpen(true); setFeedback(null); }}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setOpen(false);
            if (event.key === "Enter") {
              event.preventDefault();
              if (exactMatch && !selectedIds.includes(exactMatch.id)) selectTag(exactMatch);
              else if (matches.length === 1) selectTag(matches[0]);
              else createTag();
            }
          }}
          placeholder="搜索或输入新标签名称..."
          className="h-10 w-full rounded-md border bg-background px-3"
          disabled={creating}
        />
        {open ? (
          <div className="absolute inset-x-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-md border bg-popover p-1 shadow-lg">
            {matches.map((tag) => <button key={tag.id} type="button" onClick={() => selectTag(tag)} className="flex w-full items-center justify-between rounded px-3 py-2 text-left text-sm hover:bg-muted"><span>{tag.name}</span><span className="text-xs text-emerald-700">active</span></button>)}
            {!trimmedQuery ? <p className="px-3 py-2 text-sm text-muted-foreground">输入关键词搜索标签</p> : null}
            {trimmedQuery && matches.length === 1 ? <p className="px-3 py-2 text-xs text-muted-foreground">按 Enter 选择该标签</p> : null}
            {trimmedQuery && !exactMatch ? <Button type="button" variant="ghost" onClick={createTag} disabled={creating} className="w-full justify-start">{creating ? "创建中..." : `没有找到匹配标签，按 Enter 创建：${trimmedQuery}`}</Button> : null}
            {trimmedQuery && exactMatch && !matches.length ? <p className="px-3 py-2 text-sm text-muted-foreground">没有更多符合的标签</p> : null}
          </div>
        ) : null}
      </div>
      {!open ? <p className="text-xs text-muted-foreground">输入关键词搜索标签；没有匹配时可按 Enter 创建新标签。</p> : null}
      {feedback ? <div role={feedback.type === "error" ? "alert" : "status"} className={feedback.type === "success" ? "rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-800" : "rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"}>{feedback.message}</div> : null}
    </div>
  );
}
