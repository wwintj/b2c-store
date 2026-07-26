"use client";

import { signIn } from "next-auth/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { getSafeInternalCallbackUrl } from "@/lib/auth/safe-callback-url";

export type GoogleLoginLabels = {
  continueWithGoogle: string;
  orContinueWithEmail: string;
  googleSignInPending: string;
  googleSignInFailed: string;
};

export function GoogleLoginButton({
  locale,
  callbackUrl,
  defaultRedirectUrl,
  labels
}: {
  locale: Locale;
  callbackUrl?: string | null;
  defaultRedirectUrl: string;
  labels: GoogleLoginLabels;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const startGoogleSignIn = async () => {
    if (pending) return;
    setPending(true);
    setError("");

    const safeTarget = getSafeInternalCallbackUrl(callbackUrl, {
      allowAdmin: false,
      fallbackUrl: defaultRedirectUrl
    });
    const completionPath = localePathFor("/auth/complete", locale);
    const completionParams = new URLSearchParams({ callbackUrl: safeTarget });

    try {
      await signIn("google", {
        redirectTo: `${completionPath}?${completionParams.toString()}`
      });
    } catch {
      setError(labels.googleSignInFailed);
      setPending(false);
    }
  };

  return (
    <div className="space-y-4">
      <Button
        type="button"
        variant="outline"
        className="w-full gap-3"
        disabled={pending}
        onClick={startGoogleSignIn}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-5 shrink-0"
        >
          <path
            fill="#4285F4"
            d="M21.6 12.23c0-.71-.06-1.4-.18-2.07H12v3.91h5.38a4.6 4.6 0 0 1-2 3.02v2.54h3.24c1.9-1.75 2.98-4.33 2.98-7.4Z"
          />
          <path
            fill="#34A853"
            d="M12 22c2.7 0 4.98-.9 6.63-2.38l-3.24-2.53c-.9.6-2.05.96-3.39.96-2.61 0-4.82-1.76-5.61-4.13H3.04v2.61A10 10 0 0 0 12 22Z"
          />
          <path
            fill="#FBBC05"
            d="M6.39 13.92A6 6 0 0 1 6.08 12c0-.67.11-1.32.31-1.92V7.47H3.04A10 10 0 0 0 2 12c0 1.63.39 3.17 1.04 4.53l3.35-2.61Z"
          />
          <path
            fill="#EA4335"
            d="M12 5.95c1.47 0 2.79.5 3.83 1.5l2.87-2.87A9.64 9.64 0 0 0 12 2a10 10 0 0 0-8.96 5.47l3.35 2.61C7.18 7.71 9.39 5.95 12 5.95Z"
          />
        </svg>
        <span>
          {pending ? labels.googleSignInPending : labels.continueWithGoogle}
        </span>
      </Button>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-border" />
        <span className="text-xs text-muted-foreground">
          {labels.orContinueWithEmail}
        </span>
        <span className="h-px flex-1 bg-border" />
      </div>
    </div>
  );
}
