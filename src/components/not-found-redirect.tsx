"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

const redirectSeconds = 5;

function safeSameSiteReferrer() {
  if (typeof window === "undefined" || !document.referrer) {
    return "";
  }

  try {
    const referrer = new URL(document.referrer);
    const current = new URL(window.location.href);
    if (referrer.origin !== current.origin || referrer.href === current.href) {
      return "";
    }

    return `${referrer.pathname}${referrer.search}${referrer.hash}`;
  } catch {
    return "";
  }
}

export function NotFoundRedirect({
  title,
  description,
  redirecting,
  backLabel,
  homeLabel,
  homeHref,
  preferAdminReferrer = false
}: {
  title: string;
  description: string;
  redirecting: string;
  backLabel: string;
  homeLabel: string;
  homeHref: string;
  preferAdminReferrer?: boolean;
}) {
  const router = useRouter();
  const [remaining, setRemaining] = useState(redirectSeconds);
  const [elapsed, setElapsed] = useState(0);
  const referrerPath = useMemo(() => {
    const sameSiteReferrer = safeSameSiteReferrer();
    if (!sameSiteReferrer) {
      return "";
    }

    if (preferAdminReferrer) {
      return sameSiteReferrer.startsWith("/admin") ? sameSiteReferrer : "";
    }

    return sameSiteReferrer;
  }, [preferAdminReferrer]);
  const targetHref = referrerPath || homeHref;

  useEffect(() => {
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      const nextElapsed = Math.min(redirectSeconds, (Date.now() - startedAt) / 1000);
      setElapsed(nextElapsed);
      setRemaining(Math.max(0, Math.ceil(redirectSeconds - nextElapsed)));
    }, 100);
    const redirectTimer = window.setTimeout(() => {
      router.push(targetHref);
    }, redirectSeconds * 1000);

    return () => {
      window.clearInterval(timer);
      window.clearTimeout(redirectTimer);
    };
  }, [router, targetHref]);

  const progress = Math.min(100, (elapsed / redirectSeconds) * 100);

  return (
    <main className="flex min-h-[70vh] items-center justify-center px-4 py-16">
      <section className="w-full max-w-xl rounded-3xl border bg-card p-8 text-center shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-muted-foreground">404</p>
        <h1 className="mt-4 text-3xl font-semibold text-foreground sm:text-4xl">{title}</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">{description}</p>
        <p className="mt-6 text-sm font-medium text-foreground">
          {redirecting.replace("{seconds}", String(remaining))}
        </p>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-blue-600 transition-[width] duration-100"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => router.push(targetHref)}
            className="inline-flex h-10 items-center justify-center rounded-md border px-4 text-sm font-medium transition hover:bg-muted"
          >
            {backLabel}
          </button>
          <Link
            href={homeHref}
            className="inline-flex h-10 items-center justify-center rounded-md bg-blue-600 px-4 text-sm font-medium text-white transition hover:bg-blue-700"
          >
            {homeLabel}
          </Link>
        </div>
      </section>
    </main>
  );
}
