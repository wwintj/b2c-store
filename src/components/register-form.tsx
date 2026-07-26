"use client";

import Link from "next/link";
import { signIn } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { GoogleLoginButton } from "@/components/google-login-button";
import type { Locale } from "@/i18n/routing";
import {
  registerCustomer,
  type RegisterCustomerErrorCode
} from "@/lib/auth/register";

const errorMessageKeys: Record<RegisterCustomerErrorCode, string> = {
  invalid_email: "invalidEmail",
  password_too_short: "passwordTooShort",
  password_too_long: "passwordTooLong",
  password_blank: "passwordBlank",
  password_weak: "passwordWeak",
  password_mismatch: "passwordsDoNotMatch",
  email_exists: "emailAlreadyExists",
  registration_failed: "registrationFailed"
};

export function RegisterForm({
  defaultRedirectUrl,
  loginHref,
  locale,
  googleLoginEnabled
}: {
  defaultRedirectUrl: string;
  loginHref: string;
  locale: Locale;
  googleLoginEnabled: boolean;
}) {
  const t = useTranslations("auth");
  const router = useRouter();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [pending, startTransition] = useTransition();

  return (
    <div className="space-y-4">
      {googleLoginEnabled ? (
        <GoogleLoginButton
          locale={locale}
          defaultRedirectUrl={defaultRedirectUrl}
          labels={{
            continueWithGoogle: t("continueWithGoogle"),
            orContinueWithEmail: t("orContinueWithEmail"),
            googleSignInPending: t("googleSignInPending"),
            googleSignInFailed: t("googleSignInFailed")
          }}
        />
      ) : null}

      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          setError("");
          setSuccess("");

          const formData = new FormData(event.currentTarget);

          startTransition(async () => {
            const result = await registerCustomer(formData);

            if (!result.ok) {
              setError(t(errorMessageKeys[result.code]));
              return;
            }

            setSuccess(t("registrationSuccessful"));

            const signInResult = await signIn("credentials", {
              email: result.email,
              password: String(formData.get("password") ?? ""),
              redirect: false
            });

            if (signInResult?.error) {
              router.push(loginHref);
              router.refresh();
              return;
            }

            router.push(defaultRedirectUrl);
            router.refresh();
          });
        }}
      >
        <label className="block space-y-2 text-sm">
          <span className="font-medium">{t("nameLabel")}</span>
          <input
            name="name"
            type="text"
            autoComplete="name"
            className="h-10 w-full rounded-md border bg-background px-3"
          />
        </label>

        <label className="block space-y-2 text-sm">
          <span className="font-medium">{t("emailLabel")}</span>
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            className="h-10 w-full rounded-md border bg-background px-3"
          />
        </label>

        <label className="block space-y-2 text-sm">
          <span className="font-medium">{t("passwordLabel")}</span>
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={128}
            className="h-10 w-full rounded-md border bg-background px-3"
          />
        </label>

        <label className="block space-y-2 text-sm">
          <span className="font-medium">{t("confirmPasswordLabel")}</span>
          <input
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={128}
            className="h-10 w-full rounded-md border bg-background px-3"
          />
        </label>

        {success ? (
          <p className="rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-700">
            {success}
          </p>
        ) : null}
        {error ? <p className="text-sm text-destructive">{error}</p> : null}

        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? t("creatingAccount") : t("createAccount")}
        </Button>

        <p className="text-center text-sm text-muted-foreground">
          {t("alreadyHaveAccount")}{" "}
          <Link
            href={loginHref}
            className="font-medium text-foreground underline-offset-4 hover:underline"
          >
            {t("signIn")}
          </Link>
        </p>
      </form>
    </div>
  );
}
