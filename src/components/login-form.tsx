"use client";

import { useState, useTransition } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  GoogleLoginButton,
  type GoogleLoginLabels
} from "@/components/google-login-button";
import type { Locale } from "@/i18n/routing";
import { getSafeInternalCallbackUrl } from "@/lib/auth/safe-callback-url";
import { mergeGuestCartIntoUserCart } from "@/lib/cart-actions";

type GoogleErrorLabels = {
  googleSignInFailed: string;
  googleAccountNotLinked: string;
  googleSignInUnavailable: string;
};

function getInitialError(
  errorCode: string | null,
  forbiddenLabel: string,
  googleErrorLabels: GoogleErrorLabels
) {
  if (errorCode === "forbidden") return forbiddenLabel;
  if (
    errorCode === "AccessDenied" ||
    errorCode === "OAuthAccountNotLinked" ||
    errorCode === "AccountNotLinked" ||
    errorCode === "googleAccountNotLinked"
  ) {
    return googleErrorLabels.googleAccountNotLinked;
  }
  if (errorCode === "Configuration" || errorCode === "googleSignInUnavailable") {
    return googleErrorLabels.googleSignInUnavailable;
  }
  if (
    errorCode === "OAuthSignInError" ||
    errorCode === "OAuthCallbackError" ||
    errorCode === "OAuthProfileParseError" ||
    errorCode === "CallbackRouteError" ||
    errorCode === "MissingCSRF" ||
    errorCode === "googleSignInFailed"
  ) {
    return googleErrorLabels.googleSignInFailed;
  }
  return "";
}

export function LoginForm({
  emailLabel,
  passwordLabel,
  submitLabel,
  invalidCredentialsLabel,
  forbiddenLabel,
  defaultRedirectUrl = "/account",
  locale = "zh",
  googleLoginEnabled = false,
  googleLabels,
  googleErrorLabels
}: {
  emailLabel: string;
  passwordLabel: string;
  submitLabel: string;
  invalidCredentialsLabel: string;
  forbiddenLabel: string;
  defaultRedirectUrl?: string;
  locale?: Locale;
  googleLoginEnabled?: boolean;
  googleLabels: GoogleLoginLabels;
  googleErrorLabels: GoogleErrorLabels;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackCandidate = searchParams.get("callbackUrl");
  const callbackUrl = getSafeInternalCallbackUrl(callbackCandidate, {
    allowAdmin: true,
    fallbackUrl: defaultRedirectUrl
  });
  const [error, setError] = useState(() =>
    getInitialError(
      searchParams.get("error"),
      forbiddenLabel,
      googleErrorLabels
    )
  );
  const [pending, startTransition] = useTransition();

  return (
    <div className="space-y-4">
      {googleLoginEnabled ? (
        <GoogleLoginButton
          locale={locale}
          callbackUrl={callbackCandidate}
          defaultRedirectUrl={defaultRedirectUrl}
          labels={googleLabels}
        />
      ) : null}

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

            await mergeGuestCartIntoUserCart();
            router.push(callbackUrl);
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
    </div>
  );
}
