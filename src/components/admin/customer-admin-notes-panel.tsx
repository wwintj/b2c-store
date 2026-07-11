"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import {
  addCustomerAdminNoteAction,
  deleteCustomerAdminNoteAction,
  updateCustomerAdminNoteAction
} from "@/lib/admin/customer-note-actions";

type CustomerAdminNote = {
  id: string;
  customerEmail: string;
  content: string;
  actorUserId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
};

type ToastState = {
  id: number;
  type: "success" | "error";
  message: string;
} | null;

const maxLength = 5000;

function formatDateTime(value: Date | string) {
  return new Intl.DateTimeFormat("zh-TW", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(new Date(value));
}

function wasEdited(note: CustomerAdminNote) {
  return new Date(note.updatedAt).getTime() - new Date(note.createdAt).getTime() > 1000;
}

function actorLabel(note: CustomerAdminNote) {
  return note.actorName || note.actorEmail || "管理员";
}

function normalizeNote(note: CustomerAdminNote): CustomerAdminNote {
  return {
    ...note,
    createdAt: new Date(note.createdAt),
    updatedAt: new Date(note.updatedAt)
  };
}

export function CustomerAdminNotesPanel({
  customerEmail,
  notes
}: {
  customerEmail: string;
  notes: CustomerAdminNote[];
}) {
  const router = useRouter();
  const [localNotes, setLocalNotes] = useState<CustomerAdminNote[]>(notes.map(normalizeNote));
  const [draft, setDraft] = useState("");
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState("");
  const [toast, setToast] = useState<ToastState>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    setLocalNotes(notes.map(normalizeNote));
  }, [notes]);

  function showToast(type: "success" | "error", message: string) {
    setToast({ id: Date.now(), type, message });
  }

  function addNote() {
    const content = draft.trim();
    if (!content) {
      showToast("error", "请填写客户内部备注。");
      return;
    }

    if (content.length > maxLength) {
      showToast("error", `客户内部备注不能超过 ${maxLength} 字。`);
      return;
    }

    startTransition(async () => {
      const formData = new FormData();
      formData.append("customerEmail", customerEmail);
      formData.append("content", content);

      try {
        const result = await addCustomerAdminNoteAction(formData);
        if (!result.ok || !result.note) {
          showToast("error", result.message || "操作失败，请稍后重试。");
          return;
        }

        setLocalNotes((current) => [normalizeNote(result.note), ...current]);
        setDraft("");
        showToast("success", result.message || "客户内部备注已添加。");
        router.refresh();
      } catch {
        showToast("error", "操作失败，请稍后重试。");
      }
    });
  }

  function startEditing(note: CustomerAdminNote) {
    setEditingNoteId(note.id);
    setEditingContent(note.content);
  }

  function saveEditing(noteId: string) {
    const content = editingContent.trim();
    if (!content) {
      showToast("error", "请填写客户内部备注。");
      return;
    }

    if (content.length > maxLength) {
      showToast("error", `客户内部备注不能超过 ${maxLength} 字。`);
      return;
    }

    startTransition(async () => {
      const formData = new FormData();
      formData.append("noteId", noteId);
      formData.append("customerEmail", customerEmail);
      formData.append("content", content);

      try {
        const result = await updateCustomerAdminNoteAction(formData);
        if (!result.ok || !result.note) {
          showToast("error", result.message || "操作失败，请稍后重试。");
          return;
        }

        setLocalNotes((current) =>
          current.map((note) => (note.id === noteId ? normalizeNote(result.note) : note))
        );
        setEditingNoteId(null);
        setEditingContent("");
        showToast("success", result.message || "客户内部备注已更新。");
        router.refresh();
      } catch {
        showToast("error", "操作失败，请稍后重试。");
      }
    });
  }

  function deleteNote(noteId: string) {
    if (!window.confirm("确认删除这条客户内部备注吗？删除后默认不会再显示，但数据会保留在系统中。")) {
      return;
    }

    startTransition(async () => {
      const formData = new FormData();
      formData.append("noteId", noteId);
      formData.append("customerEmail", customerEmail);

      try {
        const result = await deleteCustomerAdminNoteAction(formData);
        if (!result.ok) {
          showToast("error", result.message || "操作失败，请稍后重试。");
          return;
        }

        setLocalNotes((current) => current.filter((note) => note.id !== noteId));
        showToast("success", result.message || "客户内部备注已删除。");
        router.refresh();
      } catch {
        showToast("error", "操作失败，请稍后重试。");
      }
    });
  }

  return (
    <section className="rounded-md border bg-card p-4">
      {toast ? <AdminToast key={toast.id} type={toast.type} message={toast.message} /> : null}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base font-semibold">客户内部备注</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            用于记录客户级别的长期信息，例如预算、偏好、沟通注意事项和后续跟进重点，不会显示给客户。
            如果是某一条具体询盘的处理进度，请在对应询盘详情中记录跟进。
          </p>
        </div>
      </div>

      <div className="mt-4 rounded-md border bg-muted/20 p-3">
        <label className="block space-y-2 text-sm">
          <span className="font-medium">新增客户内部备注</span>
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            rows={3}
            maxLength={maxLength}
            className="w-full rounded-md border bg-background px-3 py-2"
            placeholder="记录客户预算、偏好、长期需求、沟通注意事项或重点跟进信息。"
          />
        </label>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" disabled={pending} onClick={addNote}>
            {pending ? "保存中..." : "保存备注"}
          </Button>
          <span className="text-xs text-muted-foreground">{draft.trim().length} / {maxLength}</span>
        </div>
      </div>

      <div className="mt-5 space-y-3">
        {localNotes.length ? (
          localNotes.map((note) => {
            const isEditing = editingNoteId === note.id;
            return (
              <article key={note.id} className="rounded-md border bg-background p-3 text-sm">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 text-xs text-muted-foreground">
                    <span>{formatDateTime(note.createdAt)}</span>
                    <span className="mx-1.5">·</span>
                    <span>{actorLabel(note)}</span>
                    {wasEdited(note) ? (
                      <>
                        <span className="mx-1.5">·</span>
                        <span>已编辑：{formatDateTime(note.updatedAt)}</span>
                      </>
                    ) : null}
                  </div>
                  {isEditing ? (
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
                  ) : (
                    <div className="flex gap-2 text-xs">
                      <button type="button" disabled={pending} onClick={() => startEditing(note)} className="font-medium text-primary hover:underline disabled:opacity-50">
                        编辑
                      </button>
                      <span className="text-muted-foreground">·</span>
                      <button type="button" disabled={pending} onClick={() => deleteNote(note.id)} className="font-medium text-muted-foreground hover:text-destructive hover:underline disabled:opacity-50">
                        删除
                      </button>
                    </div>
                  )}
                </div>
                {isEditing ? (
                  <textarea
                    value={editingContent}
                    onChange={(event) => setEditingContent(event.target.value)}
                    rows={4}
                    maxLength={maxLength}
                    className="mt-3 w-full rounded-md border bg-background px-3 py-2"
                  />
                ) : (
                  <p className="mt-3 whitespace-pre-wrap break-words leading-6 text-muted-foreground">
                    {note.content}
                  </p>
                )}
              </article>
            );
          })
        ) : (
          <div className="rounded-md border bg-muted/20 p-4 text-sm text-muted-foreground">
            暂无客户内部备注
          </div>
        )}
      </div>
    </section>
  );
}
