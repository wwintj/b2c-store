import "server-only";

import { notFound, permanentRedirect, redirect } from "next/navigation";
import { findEnabledUrlLifecycleRule } from "@/lib/seo/url-lifecycle-settings";

export async function handleUrlLifecycleRequest(pathname: string) {
  const rule = await findEnabledUrlLifecycleRule(pathname);
  if (!rule) {
    return false;
  }

  if (rule.action === "permanent_redirect") {
    permanentRedirect(rule.targetPath);
  }

  if (rule.action === "temporary_redirect") {
    redirect(rule.targetPath);
  }

  notFound();
}

export const handleUrlLifecycleMiss = handleUrlLifecycleRequest;
