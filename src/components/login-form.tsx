"use client";

import { useState, useTransition } from "react";
import { getSession, signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";

export function LoginForm({
  emailLabel,
  passwordLabel,
  submitLabel,
  invalidCredentialsLabel,
  forbiddenLabel,
  defaultRedirectUrl = "/account"
}: {
  emailLabel: string;
  passwordLabel: string;
  submitLabel: string;
  invalidCredentialsLabel: string;
  forbiddenLabel: string;
  defaultRedirectUrl?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl");
  const forbidden = searchParams.get("error") === "forbidden";
  const [error, setError] = useState(forbidden ? forbiddenLabel : "");
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        setError("");

        const formData = new FormData(event.currentTarget);

        startTransition(async () => {
          const result = await signIn("credentials", {
            email: String(formData.get("email") ?? ""),
            password: String(formData.get("password") ?? ""),
            redirect: false
          });

          if (result?.error) {
            setError(invalidCredentialsLabel);
            return;
          }

          const session = await getSession();
          const nextUrl =
            callbackUrl ||
            (session?.user?.role === "super_admin" && session.user.status === "active"
              ? "/admin"
              : defaultRedirectUrl);
          router.push(nextUrl);
          router.refresh();
        });
      }}
    >
      <label className="block space-y-2 text-sm">
        <span className="font-medium">{emailLabel}</span>
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          className="h-10 w-full rounded-md border bg-background px-3"
        />
      </label>
      <label className="block space-y-2 text-sm">
        <span className="font-medium">{passwordLabel}</span>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="h-10 w-full rounded-md border bg-background px-3"
        />
      </label>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" className="w-full" disabled={pending}>
        {submitLabel}
      </Button>
    </form>
  );
}
