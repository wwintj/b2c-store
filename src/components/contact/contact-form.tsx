"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { submitContactMessage } from "@/lib/contact-actions";

const initialFormState = {
  name: "",
  email: "",
  phone: "",
  subject: "",
  message: "",
  website: ""
};

export function ContactForm() {
  const [formState, setFormState] = useState(initialFormState);
  const [feedback, setFeedback] = useState<{
    type: "idle" | "success" | "error";
    message: string;
  }>({
    type: "idle",
    message: ""
  });
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="mt-5 space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        setFeedback({
          type: "idle",
          message: ""
        });

        const formData = new FormData();
        Object.entries(formState).forEach(([key, value]) => {
          formData.append(key, value);
        });

        startTransition(async () => {
          try {
            const result = await submitContactMessage(formData);
            if (result.ok) {
              setFormState(initialFormState);
              setFeedback({
                type: "success",
                message: result.message
              });
            } else {
              setFeedback({
                type: "error",
                message: result.message
              });
            }
          } catch {
            setFeedback({
              type: "error",
              message: "提交失敗，請稍後再試。"
            });
          }
        });
      }}
    >
      <input
        type="text"
        name="website"
        value={formState.website}
        onChange={(event) => {
          setFormState((current) => ({
            ...current,
            website: event.target.value
          }));
        }}
        tabIndex={-1}
        autoComplete="off"
        className="hidden"
        aria-hidden="true"
      />

      <label className="block space-y-1 text-sm">
        <span>姓名</span>
        <input
          value={formState.name}
          onChange={(event) => {
            setFormState((current) => ({
              ...current,
              name: event.target.value
            }));
          }}
          className="h-10 w-full rounded-md border bg-background px-3"
          placeholder="您的姓名"
          required
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1 text-sm">
          <span>電子郵件</span>
          <input
            type="email"
            value={formState.email}
            onChange={(event) => {
              setFormState((current) => ({
                ...current,
                email: event.target.value
              }));
            }}
            className="h-10 w-full rounded-md border bg-background px-3"
            placeholder="you@example.com"
            required
          />
        </label>

        <label className="block space-y-1 text-sm">
          <span>電話</span>
          <input
            value={formState.phone}
            onChange={(event) => {
              setFormState((current) => ({
                ...current,
                phone: event.target.value
              }));
            }}
            className="h-10 w-full rounded-md border bg-background px-3"
            placeholder="選填"
          />
        </label>
      </div>

      <label className="block space-y-1 text-sm">
        <span>主題</span>
        <input
          value={formState.subject}
          onChange={(event) => {
            setFormState((current) => ({
              ...current,
              subject: event.target.value
            }));
          }}
          className="h-10 w-full rounded-md border bg-background px-3"
          placeholder="選填"
        />
      </label>

      <label className="block space-y-1 text-sm">
        <span>留言內容</span>
        <textarea
          value={formState.message}
          onChange={(event) => {
            setFormState((current) => ({
              ...current,
              message: event.target.value
            }));
          }}
          className="min-h-36 w-full rounded-md border bg-background px-3 py-2"
          placeholder="請簡要描述您的需求"
          required
        />
      </label>

      {feedback.type === "success" ? (
        <p className="text-sm text-muted-foreground">{feedback.message}</p>
      ) : null}
      {feedback.type === "error" ? (
        <p className="text-sm text-destructive">{feedback.message}</p>
      ) : null}

      <Button type="submit" disabled={pending}>
        {pending ? "提交中..." : "提交留言"}
      </Button>
    </form>
  );
}
