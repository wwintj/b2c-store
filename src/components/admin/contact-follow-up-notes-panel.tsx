"use client";

import { X } from "lucide-react";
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

const statusLabels: Record<string, string> = {
  new: "新询盘",
  read: "已读",
  in_progress: "跟进中",
  resolved: "已处理",
  archived: "已关闭",
  spam: "垃圾信息"
};

const priorityLabels: Record<string, string> = {
  low: "低",
  normal: "普通",
  high: "高",
  urgent: "紧急"
};

const noteActivityTypes = ["follow_up_note_created", "follow_up_note_updated", "follow_up_note_deleted"];
const visibleProcessActivityTypes = ["status_changed", "priority_changed", "reply_sent"];

function formatDateTime(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  return new Intl.DateTimeFormat("zh-CN", {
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

function labelValue(value: string | null | undefined, labels: Record<string, string>) {
  if (!value) return "内容不可用";
  return labels[value] || value;
}

function activityProcessAction(activity: ContactActivity) {
  if (activity.type === "follow_up_note_created") return "添加记录";
  if (activity.type === "follow_up_note_updated") return "更新记录";
  if (activity.type === "follow_up_note_deleted") return "删除记录";
  if (activity.type === "status_changed") return "状态更新";
  if (activity.type === "priority_changed") return "优先级更新";
  return activity.title || "系统动态";
}

function activityContentSummary(activity: ContactActivity) {
  if (activity.type === "follow_up_note_created") {
    return readMetadataString(activity.metadata, "content") || activity.toValue || "添加了一条跟进记录";
  }
  if (activity.type === "follow_up_note_updated") {
    return readMetadataString(activity.metadata, "after") || activity.toValue || "更新了一条跟进记录，修改后的内容不可用。";
  }
  if (activity.type === "follow_up_note_deleted") {
    return "删除了一条跟进记录。";
  }
  if (activity.type === "status_changed") {
    return `${labelValue(activity.fromValue, statusLabels)} → ${labelValue(activity.toValue, statusLabels)}`;
  }
  if (activity.type === "priority_changed") {
    return `${labelValue(activity.fromValue, priorityLabels)} → ${labelValue(activity.toValue, priorityLabels)}`;
  }
  return activity.description || "内容不可用";
}

function activityDisplayTitle(activity: ContactActivity) {
  if (activity.type === "follow_up_note_created") return "添加记录";
  if (activity.type === "follow_up_note_updated") return "更新记录";
  if (activity.type === "follow_up_note_deleted") return "删除记录";
  if (activity.type === "status_changed") return "状态更新";
  if (activity.type === "priority_changed") return "优先级更新";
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

function getAuditLogSections(activity: ContactActivity) {
  if (activity.type === "follow_up_note_updated") {
    const before = readMetadataString(activity.metadata, "before") || activity.fromValue || "内容不可用";
    const after = readMetadataString(activity.metadata, "after") || activity.toValue || "内容不可用";
    return [
      { label: "修改前", content: before },
      { label: "修改后", content: after }
    ];
  }

  if (activity.type === "follow_up_note_deleted") {
    return [
      {
        label: "删除前内容",
        content: readMetadataString(activity.metadata, "deletedContent") || activity.fromValue || "内容不可用"
      }
    ];
  }

  if (activity.type === "follow_up_note_created") {
    return [
      {
        label: "内容",
        content: readMetadataString(activity.metadata, "content") || activity.toValue || "内容不可用"
      }
    ];
  }

  if (activity.type === "status_changed") {
    return [
      {
        label: "状态变化",
        content: `${labelValue(activity.fromValue, statusLabels)} → ${labelValue(activity.toValue, statusLabels)}`
      }
    ];
  }

  if (activity.type === "priority_changed") {
    return [
      {
        label: "优先级变化",
        content: `${labelValue(activity.fromValue, priorityLabels)} → ${labelValue(activity.toValue, priorityLabels)}`
      }
    ];
  }

  return [{ label: "内容", content: activity.description || activity.toValue || activity.fromValue || "内容不可用" }];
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
  returnTo = "/admin/contact/messages",
  mode = "page",
  limit,
  detailHref,
  allowSortToggle = mode === "page",
  defaultSort = "desc"
}: {
  contactMessageId: string;
  notes: FollowUpNote[];
  activities?: ContactActivity[];
  returnTo?: string;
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
  const [isAuditLogOpen, setIsAuditLogOpen] = useState(false);
  const [expandedNoteIds, setExpandedNoteIds] = useState<string[]>([]);
  const [expandedActivityIds, setExpandedActivityIds] = useState<string[]>([]);
  const [expandedAuditLogIds, setExpandedAuditLogIds] = useState<string[]>([]);
  const [toast, setToast] = useState<ToastState>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    setLocalNotes(notes.map(normalizeNote));
  }, [notes]);

  useEffect(() => {
    if (!isAuditLogOpen) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [isAuditLogOpen]);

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

  function toggleAuditLogExpanded(activityId: string) {
    setExpandedAuditLogIds((current) =>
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
      formData.append("returnTo", returnTo);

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
      formData.append("returnTo", returnTo);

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
      formData.append("returnTo", returnTo);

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

  const noteActivitiesById = new Map<string, ContactActivity[]>();

  activities.forEach((activity) => {
    if (!noteActivityTypes.includes(activity.type)) return;
    const noteId = readMetadataNoteId(activity.metadata);
    if (!noteId) return;
    const noteActivities = noteActivitiesById.get(noteId) || [];
    noteActivities.push(activity);
    noteActivitiesById.set(noteId, noteActivities);
  });

  const activeNotesById = new Map<string, FollowUpNote>();
  localNotes.forEach((note) => {
    const current = activeNotesById.get(note.id);
    if (
      !current ||
      new Date(note.updatedAt || note.createdAt).getTime() >=
        new Date(current.updatedAt || current.createdAt).getTime()
    ) {
      activeNotesById.set(note.id, note);
    }
  });
  const activeNotes = Array.from(activeNotesById.values());

  const allTimelineItems = [
    ...activeNotes.map((note) => {
      const noteActivities = noteActivitiesById.get(note.id) || [];
      const latestNoteActivity = [...noteActivities]
        .filter((activity) => activity.type === "follow_up_note_created" || activity.type === "follow_up_note_updated")
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
      const updateCount = noteActivities.filter((activity) => activity.type === "follow_up_note_updated").length;

      return {
        kind: "note" as const,
        id: note.id,
        createdAt: latestNoteActivity?.createdAt || note.updatedAt || note.createdAt,
        actorActivity: latestNoteActivity || null,
        updateCount,
        note
      };
    }),
    ...activities
      .filter((activity) => visibleProcessActivityTypes.includes(activity.type))
      .map((activity) => ({
        kind: "activity" as const,
        id: activity.id,
        createdAt: activity.createdAt,
        activity
      }))
  ];
  const sortedTimelineItems = [...allTimelineItems].sort((a, b) => {
    const diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    return sortOrder === "asc" ? diff : -diff;
  });
  const visibleTimelineItems = limit
    ? [...allTimelineItems]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, limit)
        .sort((a, b) => {
          const diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          return sortOrder === "asc" ? diff : -diff;
        })
    : sortedTimelineItems;
  const isLimited = Boolean(limit && allTimelineItems.length > limit);
  const auditLogActivities = [...activities].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const selectedHistoryNote = historyNoteId ? activeNotesById.get(historyNoteId) || null : null;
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
            这里显示当前有效跟进内容和询盘状态变化。添加、编辑、删除等完整操作记录可在“详细日志”中查看。
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
          <div className="flex flex-nowrap items-center gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setIsAuditLogOpen(true)}>
              查看详细日志
            </Button>
            {!isAdding ? (
              <Button type="button" size="sm" onClick={() => setIsAdding(true)}>
                + 添加跟进记录
              </Button>
            ) : null}
          </div>
          {allowSortToggle ? (
            <div className="inline-flex rounded-md border bg-background p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setSortOrder("asc")}
                className={`rounded px-2 py-1 font-medium ${sortOrder === "asc" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                过程视图
              </button>
              <button
                type="button"
                onClick={() => setSortOrder("desc")}
                className={`rounded px-2 py-1 font-medium ${sortOrder === "desc" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                最新在上
              </button>
            </div>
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
            const isActivityExpanded = activity ? expandedActivityIds.includes(activity.id) : false;
            const noteUpdateCount = item.kind === "note" ? item.updateCount : 0;
            const noteHistory = note
              ? activities.filter((historyActivity) => readMetadataNoteId(historyActivity.metadata) === note.id)
              : [];
            const noteCreator = noteHistory.find((historyActivity) => historyActivity.type === "follow_up_note_created");
            const noteActorActivity = item.kind === "note" ? item.actorActivity || noteCreator : null;
            const displayActor = note ? actorLabel(noteActorActivity) : actorLabel(activity);
            const activitySummary = activity ? activityContentSummary(activity) : "";
            const activityIsLong = activitySummary.length > 140 || activitySummary.split(/\r?\n/).length > 3;
            const showActivitySummary =
              activity &&
              activitySummary;
            const isEditingCurrentNote = note ? editingNoteId === note.id : false;

            return (
            <article key={`${item.kind}-${item.id}`} className="relative border-l border-border pb-3 pl-4 text-sm last:pb-0">
              <span className="absolute -left-[4px] top-1.5 h-2 w-2 rounded-full bg-primary/60 ring-2 ring-background" aria-hidden="true" />
              <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-xs font-medium text-muted-foreground">{formatDateTime(item.createdAt)}</span>
                    <span className="text-xs text-muted-foreground">·</span>
                    <span className="text-xs font-medium text-foreground">{displayActor}</span>
                    <span className="text-xs text-muted-foreground">{note ? "跟进记录" : activity ? activityProcessAction(activity) : "动态"}</span>
                    {note && noteUpdateCount > 0 ? (
                      <span className="text-xs text-muted-foreground">已更新 {noteUpdateCount} 次</span>
                    ) : null}
                  </div>
                </div>
                {note && isEditingCurrentNote ? (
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
              {note && isEditingCurrentNote ? (
                <textarea
                  value={editingContent}
                  onChange={(event) => setEditingContent(event.target.value)}
                  rows={4}
                  maxLength={5000}
                  className="mt-2 w-full rounded-md border bg-background px-3 py-2"
                />
              ) : note ? (
                <div className="mt-1.5">
                  <p className={`whitespace-pre-wrap break-words leading-6 text-muted-foreground ${expandedNoteIds.includes(note.id) ? "" : "line-clamp-3"}`}>
                    {note.content}
                  </p>
                  {wasEdited(note) ? <p className="mt-1 text-[11px] text-muted-foreground">当前记录已编辑：{formatDateTime(note.updatedAt)}</p> : null}
                  {isLongNote(note.content) ? (
                    <button type="button" onClick={() => toggleExpanded(note.id)} className="mt-1 text-xs font-medium text-primary hover:underline">
                      {expandedNoteIds.includes(note.id) ? "收起" : "展开"}
                    </button>
                  ) : null}
                </div>
              ) : activity ? (
                <div className="mt-1.5 space-y-1">
                  {showActivitySummary ? (
                    <div>
                      <p className={`whitespace-pre-wrap break-words leading-6 text-muted-foreground ${isActivityExpanded ? "" : "line-clamp-3"}`}>
                        {activitySummary}
                      </p>
                      {activityIsLong ? (
                        <button type="button" onClick={() => toggleActivityExpanded(activity.id)} className="mt-1 text-xs font-medium text-primary hover:underline">
                          {isActivityExpanded ? "收起" : "展开"}
                        </button>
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
            <p className="mt-1">可以添加一条手动记录，系统也会在状态或优先级变化时记录过程。</p>
          </div>
        )}
      </div>
      {isLimited ? (
        <div className="mt-4 rounded-md border bg-muted/20 p-3 text-sm text-muted-foreground">
          已显示最近 {limit} 条动态，共 {allTimelineItems.length} 条。
          {detailHref ? (
            <Link href={detailHref} className="ml-1 font-medium text-primary hover:underline">
              打开详情页查看完整过程
            </Link>
          ) : null}
        </div>
      ) : null}
      {isAuditLogOpen ? (
        <div className="fixed inset-0 z-[70] flex items-center justify-center overscroll-contain bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="contact-audit-log-title">
          <div className="flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border bg-background shadow-xl">
            <div className="flex shrink-0 items-start justify-between gap-4 border-b p-5">
              <div>
                <h3 id="contact-audit-log-title" className="text-lg font-semibold">详细日志</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  这里显示该询盘的完整操作记录，包括修改前后内容、删除前内容、状态变化、优先级变化、操作者和时间，仅后台可见。
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAuditLogOpen(false)}
                className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label="关闭详细日志"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-5">
              {auditLogActivities.length ? (
                auditLogActivities.map((activity) => {
                  const sections = getAuditLogSections(activity);
                  const isExpanded = expandedAuditLogIds.includes(activity.id);
                  const hasLongSection = sections.some((section) => isLongNote(section.content));

                  return (
                    <article key={activity.id} className="rounded-md border bg-card p-4 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{formatDateTime(activity.createdAt)}</span>
                        <span className="text-muted-foreground">·</span>
                        <span className="font-medium">{actorLabel(activity)}</span>
                      </div>
                      <p className="mt-2 font-medium">{activityDisplayTitle(activity)}</p>
                      <div className="mt-3 grid gap-2">
                        {sections.map((section) => (
                          <div key={section.label} className="rounded-md border bg-muted/20 p-3">
                            <p className="text-[11px] font-medium text-muted-foreground">{section.label}</p>
                            <p className={`mt-1 whitespace-pre-wrap break-words leading-6 ${isExpanded ? "" : "line-clamp-4"}`}>
                              {section.content || "内容不可用"}
                            </p>
                          </div>
                        ))}
                      </div>
                      {hasLongSection ? (
                        <button type="button" onClick={() => toggleAuditLogExpanded(activity.id)} className="mt-2 text-xs font-medium text-primary hover:underline">
                          {isExpanded ? "收起" : "展开完整内容"}
                        </button>
                      ) : null}
                    </article>
                  );
                })
              ) : (
                <div className="rounded-md border bg-muted/20 p-4 text-sm text-muted-foreground">
                  暂无详细日志。旧留言可能创建于动态记录功能上线之前。
                </div>
              )}
            </div>
            <div className="flex shrink-0 justify-end border-t bg-background p-4">
              <Button type="button" variant="outline" onClick={() => setIsAuditLogOpen(false)}>
                关闭
              </Button>
            </div>
          </div>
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
