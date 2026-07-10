"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import {
  createContactMessageFollowUpNote,
  softDeleteContactMessageFollowUpNote,
  updateContactMessageFollowUpNote
} from "@/lib/contact-actions";

type FollowUpNote = {
  id: string;
  content: string;
  createdAt: Date | string;
  updatedAt: Date | string;
};

type ContactActivity = {
  id: string;
  type: string;
  title: string;
  description: string | null;
  fromValue: string | null;
  toValue: string | null;
  metadata: unknown;
  actorUserId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  createdAt: Date | string;
};

type ToastState = {
  id: number;
  type: "success" | "error";
  message: string;
} | null;

function formatDateTime(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  return new Intl.DateTimeFormat("zh-TW", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(date);
}

function isLongNote(content: string) {
  return content.length > 120 || content.split(/\r?\n/).length > 3;
}

function readMetadataString(metadata: unknown, key: string) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return "";
  const value = (metadata as Record<string, unknown>)[key];
  return typeof value === "string" ? value : "";
}

function readMetadataNoteId(metadata: unknown) {
  return readMetadataString(metadata, "noteId");
}

function actorLabel(activity?: ContactActivity | null) {
  return activity?.actorName || activity?.actorEmail || "管理员";
}

function activityContentSummary(activity: ContactActivity) {
  if (activity.type === "follow_up_note_created") {
    return readMetadataString(activity.metadata, "content") || activity.toValue || "";
  }
  if (activity.type === "follow_up_note_updated") {
    return readMetadataString(activity.metadata, "after") || activity.toValue || "";
  }
  if (activity.type === "follow_up_note_deleted") {
    return "删除前内容可在删除动态详情中查看。";
  }
  return activity.description || "";
}

function activityDisplayTitle(activity: ContactActivity) {
  if (activity.type === "follow_up_note_created") return "添加了跟进记录";
  if (activity.type === "follow_up_note_updated") return "编辑了跟进记录";
  if (activity.type === "follow_up_note_deleted") return "删除了跟进记录";
  return activity.description || activity.title;
}

function getActivityDetail(activity: ContactActivity) {
  if (activity.type === "follow_up_note_updated") {
    const before = readMetadataString(activity.metadata, "before") || activity.fromValue || "";
    const after = readMetadataString(activity.metadata, "after") || activity.toValue || "";
    return {
      toggleLabel: "查看修改前后",
      hideLabel: "收起修改内容",
      sections: [
        { label: "修改前", content: before },
        { label: "修改后", content: after }
      ].filter((section) => section.content.trim())
    };
  }

  if (activity.type === "follow_up_note_deleted") {
    const deletedContent = readMetadataString(activity.metadata, "deletedContent") || activity.fromValue || "";
    return {
      toggleLabel: "查看删除内容",
      hideLabel: "收起删除内容",
      sections: [{ label: "删除前内容", content: deletedContent }].filter((section) => section.content.trim())
    };
  }

  if (activity.type === "follow_up_note_created") {
    const content = readMetadataString(activity.metadata, "content") || activity.toValue || "";
    return {
      toggleLabel: "查看新增内容",
      hideLabel: "收起新增内容",
      sections: [{ label: "新增内容", content }].filter((section) => section.content.trim())
    };
  }

  return null;
}

function wasEdited(note: FollowUpNote) {
  return new Date(note.updatedAt).getTime() - new Date(note.createdAt).getTime() > 1000;
}

function normalizeNote(note: FollowUpNote): FollowUpNote {
  return {
    ...note,
    createdAt: note.createdAt instanceof Date ? note.createdAt.toISOString() : note.createdAt,
    updatedAt: note.updatedAt instanceof Date ? note.updatedAt.toISOString() : note.updatedAt
  };
}

export function ContactFollowUpNotesPanel({
  contactMessageId,
  notes,
  activities = [],
  mode = "page",
  limit,
  detailHref,
  allowSortToggle = mode === "page",
  defaultSort = "desc"
}: {
  contactMessageId: string;
  notes: FollowUpNote[];
  activities?: ContactActivity[];
  mode?: "modal" | "page";
  limit?: number;
  detailHref?: string;
  allowSortToggle?: boolean;
  defaultSort?: "desc" | "asc";
}) {
  const router = useRouter();
  const [localNotes, setLocalNotes] = useState<FollowUpNote[]>(notes.map(normalizeNote));
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">(defaultSort);
  const [draft, setDraft] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState("");
  const [historyNoteId, setHistoryNoteId] = useState<string | null>(null);
  const [expandedNoteIds, setExpandedNoteIds] = useState<string[]>([]);
  const [expandedActivityIds, setExpandedActivityIds] = useState<string[]>([]);
  const [toast, setToast] = useState<ToastState>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    setLocalNotes(notes.map(normalizeNote));
  }, [notes]);

  function showToast(type: "success" | "error", message: string) {
    setToast({ id: Date.now(), type, message });
  }

  function toggleExpanded(noteId: string) {
    setExpandedNoteIds((current) =>
      current.includes(noteId) ? current.filter((id) => id !== noteId) : [...current, noteId]
    );
  }

  function toggleActivityExpanded(activityId: string) {
    setExpandedActivityIds((current) =>
      current.includes(activityId) ? current.filter((id) => id !== activityId) : [...current, activityId]
    );
  }

  function addNote() {
    const content = draft.trim();
    if (!content) {
      showToast("error", "请填写跟进记录内容。");
      return;
    }

    if (content.length > 5000) {
      showToast("error", "跟进记录不能超过 5000 字。");
      return;
    }

    startTransition(async () => {
      const formData = new FormData();
      formData.append("contactMessageId", contactMessageId);
      formData.append("content", content);

      try {
        const result = await createContactMessageFollowUpNote(formData);
        if (!result.ok || !result.note) {
          showToast("error", result.message || "操作失败，请稍后重试。");
          return;
        }
        setLocalNotes((current) => [normalizeNote(result.note), ...current]);
        setDraft("");
        setIsAdding(false);
        showToast("success", result.message || "跟进记录已添加。");
        router.refresh();
      } catch {
        showToast("error", "操作失败，请稍后重试。");
      }
    });
  }

  function startEditing(note: FollowUpNote) {
    setEditingNoteId(note.id);
    setEditingContent(note.content);
    setExpandedNoteIds((current) => (current.includes(note.id) ? current : [...current, note.id]));
  }

  function saveEditing(noteId: string) {
    const content = editingContent.trim();
    if (!content) {
      showToast("error", "请填写跟进记录内容。");
      return;
    }

    if (content.length > 5000) {
      showToast("error", "跟进记录不能超过 5000 字。");
      return;
    }

    startTransition(async () => {
      const formData = new FormData();
      formData.append("noteId", noteId);
      formData.append("content", content);

      try {
        const result = await updateContactMessageFollowUpNote(formData);
        if (!result.ok || !result.note) {
          showToast("error", result.message || "操作失败，请稍后重试。");
          return;
        }
        setLocalNotes((current) =>
          current.map((note) => (note.id === noteId ? normalizeNote(result.note) : note))
        );
        setEditingNoteId(null);
        setEditingContent("");
        showToast("success", result.message || "跟进记录已更新。");
        router.refresh();
      } catch {
        showToast("error", "操作失败，请稍后重试。");
      }
    });
  }

  function deleteNote(noteId: string) {
    if (!window.confirm("确认删除这条跟进记录吗？删除后默认不会再显示，但数据会保留在系统中。")) {
      return;
    }

    startTransition(async () => {
      const formData = new FormData();
      formData.append("noteId", noteId);

      try {
        const result = await softDeleteContactMessageFollowUpNote(formData);
        if (!result.ok) {
          showToast("error", result.message || "操作失败，请稍后重试。");
          return;
        }
        setLocalNotes((current) => current.filter((note) => note.id !== noteId));
        showToast("success", result.message || "跟进记录已删除。");
        router.refresh();
      } catch {
        showToast("error", "操作失败，请稍后重试。");
      }
    });
  }

  const timelineItems = [
    ...localNotes.map((note) => ({
      kind: "note" as const,
      id: note.id,
      createdAt: note.createdAt,
      note
    })),
    ...activities.map((activity) => ({
      kind: "activity" as const,
      id: activity.id,
      createdAt: activity.createdAt,
      activity
    }))
  ].sort((a, b) => {
    const diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    return sortOrder === "asc" ? diff : -diff;
  });
  const visibleTimelineItems = limit ? timelineItems.slice(0, limit) : timelineItems;
  const isLimited = Boolean(limit && timelineItems.length > limit);
  const selectedHistoryNote = historyNoteId ? localNotes.find((note) => note.id === historyNoteId) : null;
  const selectedHistoryActivities = historyNoteId
    ? activities
        .filter((activity) =>
          ["follow_up_note_created", "follow_up_note_updated", "follow_up_note_deleted"].includes(activity.type) &&
          readMetadataNoteId(activity.metadata) === historyNoteId
        )
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    : [];

  return (
    <section className="rounded-md border bg-card p-4">
      {toast ? <AdminToast key={toast.id} type={toast.type} message={toast.message} /> : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base font-semibold">跟进动态</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            这里显示询盘处理过程。修改前后的完整审计信息可在每条跟进记录的“修改历史”中查看。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {allowSortToggle ? (
            <div className="inline-flex rounded-md border bg-background p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setSortOrder("desc")}
                className={`rounded px-2 py-1 font-medium ${sortOrder === "desc" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                最新在上
              </button>
              <button
                type="button"
                onClick={() => setSortOrder("asc")}
                className={`rounded px-2 py-1 font-medium ${sortOrder === "asc" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                过程视图
              </button>
            </div>
          ) : null}
          {!isAdding ? (
            <Button type="button" size="sm" variant="outline" onClick={() => setIsAdding(true)}>
              + 添加跟进记录
            </Button>
          ) : null}
        </div>
      </div>

      {isAdding ? (
        <div className="mt-4 rounded-md border bg-muted/20 p-3">
          <label className="block space-y-2 text-sm">
            <span className="font-medium">新增跟进记录</span>
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              rows={3}
              maxLength={5000}
              className="w-full rounded-md border bg-background px-3 py-2"
              placeholder="记录本次沟通、客户反馈、报价进展或下一步计划。"
            />
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" size="sm" disabled={pending} onClick={addNote}>
              保存
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={() => {
                setDraft("");
                setIsAdding(false);
              }}
            >
              取消
            </Button>
          </div>
        </div>
      ) : null}

      <div className="mt-5 space-y-0">
        {visibleTimelineItems.length ? (
          visibleTimelineItems.map((item) => {
            const note = item.kind === "note" ? item.note : null;
            const activity = item.kind === "activity" ? item.activity : null;
            const activityDetail = activity ? getActivityDetail(activity) : null;
            const mainActivityDetail = activity?.type === "follow_up_note_deleted" ? activityDetail : null;
            const isActivityExpanded = activity ? expandedActivityIds.includes(activity.id) : false;
            const noteHistory = note
              ? activities.filter((historyActivity) => readMetadataNoteId(historyActivity.metadata) === note.id)
              : [];
            const noteCreator = noteHistory.find((historyActivity) => historyActivity.type === "follow_up_note_created");
            const displayActor = note ? actorLabel(noteCreator) : actorLabel(activity);
            const activitySummary = activity ? activityContentSummary(activity) : "";
            const showActivitySummary =
              activity &&
              ["follow_up_note_created", "follow_up_note_updated", "follow_up_note_deleted"].includes(activity.type) &&
              activitySummary;

            return (
            <article key={`${item.kind}-${item.id}`} className="relative border-l border-border pb-4 pl-4 text-sm last:pb-0">
              <span className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full border border-primary/40 bg-background" aria-hidden="true" />
              <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${item.kind === "note" ? "bg-blue-100 text-blue-700" : "bg-slate-100 text-slate-700"}`}>
                      {item.kind === "note" ? "手动" : "系统"}
                    </span>
                    <span className="text-xs font-medium text-foreground">{displayActor}</span>
                    <p className="text-xs font-medium text-muted-foreground">{formatDateTime(item.createdAt)}</p>
                  </div>
                  {note && wasEdited(note) ? <p className="mt-0.5 text-[11px] text-muted-foreground">已编辑：{formatDateTime(note.updatedAt)}</p> : null}
                </div>
                {note && editingNoteId === note.id ? (
                  <div className="flex gap-3 text-xs">
                    <button type="button" disabled={pending} onClick={() => saveEditing(note.id)} className="font-medium text-primary hover:underline disabled:opacity-50">
                      保存
                    </button>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => {
                        setEditingNoteId(null);
                        setEditingContent("");
                      }}
                      className="font-medium text-muted-foreground hover:text-foreground hover:underline disabled:opacity-50"
                    >
                      取消
                    </button>
                  </div>
                ) : note ? (
                  <div className="flex gap-2 text-xs">
                    <button type="button" disabled={pending} onClick={() => startEditing(note)} className="font-medium text-primary hover:underline disabled:opacity-50">
                      编辑
                    </button>
                    <span className="text-muted-foreground">·</span>
                    <button type="button" disabled={pending} onClick={() => deleteNote(note.id)} className="font-medium text-muted-foreground hover:text-destructive hover:underline disabled:opacity-50">
                      删除
                    </button>
                    <span className="text-muted-foreground">·</span>
                    <button type="button" onClick={() => setHistoryNoteId(note.id)} className="font-medium text-muted-foreground hover:text-foreground hover:underline">
                      修改历史{noteHistory.length ? ` ${noteHistory.length}` : ""}
                    </button>
                  </div>
                ) : null}
              </div>
              {note && editingNoteId === note.id ? (
                <textarea
                  value={editingContent}
                  onChange={(event) => setEditingContent(event.target.value)}
                  rows={4}
                  maxLength={5000}
                  className="mt-2 w-full rounded-md border bg-background px-3 py-2"
                />
              ) : note ? (
                <div className="mt-1.5">
                  <p className={`whitespace-pre-wrap leading-6 ${expandedNoteIds.includes(note.id) ? "" : "line-clamp-3"}`}>
                    {note.content}
                  </p>
                  {isLongNote(note.content) ? (
                    <button type="button" onClick={() => toggleExpanded(note.id)} className="mt-1 text-xs font-medium text-primary hover:underline">
                      {expandedNoteIds.includes(note.id) ? "收起" : "展开"}
                    </button>
                  ) : null}
                </div>
              ) : activity ? (
                <div className="mt-1.5 space-y-1">
                  <p className="font-medium leading-6">{activityDisplayTitle(activity)}</p>
                  {showActivitySummary ? (
                    <div className="rounded-md bg-muted/20 p-3">
                      {activity.type === "follow_up_note_updated" ? <p className="mb-1 text-[11px] font-medium text-muted-foreground">修改后</p> : null}
                      {activity.type === "follow_up_note_deleted" ? <p className="mb-1 text-[11px] font-medium text-muted-foreground">删除前内容</p> : null}
                      <p className="line-clamp-3 whitespace-pre-wrap break-words leading-6 text-muted-foreground">{activitySummary}</p>
                    </div>
                  ) : activity.description ? (
                    <p className="whitespace-pre-wrap leading-6 text-muted-foreground">{activity.description}</p>
                  ) : null}
                  {mainActivityDetail && mainActivityDetail.sections.length ? (
                    <div>
                      <button type="button" onClick={() => toggleActivityExpanded(activity.id)} className="mt-1 text-xs font-medium text-primary hover:underline">
                        {isActivityExpanded ? mainActivityDetail.hideLabel : mainActivityDetail.toggleLabel}
                      </button>
                      {isActivityExpanded ? (
                        <div className="mt-2 grid gap-2">
                          {mainActivityDetail.sections.map((section) => (
                            <div key={section.label} className="rounded-md border bg-muted/20 p-3">
                              <p className="text-[11px] font-medium text-muted-foreground">{section.label}</p>
                              <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6">{section.content}</p>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </article>
            );
          })
        ) : (
          <div className="rounded-md border bg-muted/20 p-4 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">暂无跟进动态</p>
            <p className="mt-1">可以添加一条手动记录，系统也会在状态、优先级或跟进记录变化时自动记录动态。</p>
          </div>
        )}
      </div>
      {isLimited ? (
        <div className="mt-4 rounded-md border bg-muted/20 p-3 text-sm text-muted-foreground">
          已显示最近 {limit} 条动态，共 {timelineItems.length} 条。
          {detailHref ? (
            <Link href={detailHref} className="ml-1 font-medium text-primary hover:underline">
              打开详情页查看完整过程
            </Link>
          ) : null}
        </div>
      ) : null}
      {historyNoteId ? (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="follow-up-history-title">
          <div className="max-h-[86vh] w-full max-w-2xl overflow-y-auto rounded-xl border bg-background shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b p-5">
              <div>
                <h3 id="follow-up-history-title" className="text-lg font-semibold">修改历史</h3>
                <p className="mt-1 text-sm text-muted-foreground">这里显示该条跟进记录的创建、编辑和删除历史，仅后台可见。</p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryNoteId(null)}
                className="rounded-md px-2 py-1 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                关闭
              </button>
            </div>
            <div className="space-y-4 p-5">
              {selectedHistoryActivities.length ? (
                selectedHistoryActivities.map((activity) => {
                  const detail = getActivityDetail(activity);
                  const fallbackContent = activityContentSummary(activity) || selectedHistoryNote?.content || "内容不可用";
                  return (
                    <article key={activity.id} className="rounded-md border bg-card p-4 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">系统</span>
                        <span className="font-medium">{actorLabel(activity)}</span>
                        <span className="text-xs text-muted-foreground">{formatDateTime(activity.createdAt)}</span>
                      </div>
                      <p className="mt-2 font-medium">{activityDisplayTitle(activity)}</p>
                      {detail?.sections.length ? (
                        <div className="mt-3 grid gap-2">
                          {detail.sections.map((section) => (
                            <div key={section.label} className="rounded-md border bg-muted/20 p-3">
                              <p className="text-[11px] font-medium text-muted-foreground">{section.label}</p>
                              <p className="mt-1 whitespace-pre-wrap break-words leading-6">{section.content || "内容不可用"}</p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-3 whitespace-pre-wrap break-words rounded-md border bg-muted/20 p-3 leading-6">
                          {fallbackContent}
                        </p>
                      )}
                    </article>
                  );
                })
              ) : (
                <div className="rounded-md border bg-muted/20 p-4 text-sm text-muted-foreground">
                  暂无可追溯修改历史。旧记录可能创建于审计历史功能上线之前。
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
