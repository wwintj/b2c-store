"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/admin/audit-log";
import {
  getUrlLifecycleSettings,
  saveUrlLifecycleSettings,
  urlLifecycleSettingKey
} from "@/lib/seo/url-lifecycle-settings";
import {
  createsRedirectCycle,
  isBlockedLifecyclePath,
  isBlockedLifecycleTargetPath,
  normalizeLifecyclePath,
  urlLifecycleActions,
  urlLifecycleStatusCodes,
  type UrlLifecycleAction,
  type UrlLifecycleRule
} from "@/lib/seo/url-lifecycle-types";

type ActionResult = {
  ok: boolean;
  error?: string;
};

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function checkbox(formData: FormData, key: string) {
  return text(formData.get(key)) === "true";
}

function isAction(value: string): value is UrlLifecycleAction {
  return urlLifecycleActions.includes(value as UrlLifecycleAction);
}

function validateRuleInput({
  id,
  sourcePath,
  action,
  targetRaw,
  targetPath,
  rules,
  enabled
}: {
  id?: string;
  sourcePath: string;
  action: UrlLifecycleAction;
  targetRaw: string;
  targetPath: string;
  rules: UrlLifecycleRule[];
  enabled: boolean;
}) {
  if (!sourcePath || isBlockedLifecyclePath(sourcePath)) {
    return "source_path_invalid";
  }

  if (rules.some((rule) => rule.id !== id && rule.sourcePath === sourcePath)) {
    return "source_path_duplicate";
  }

  if (action === "permanent_redirect" || action === "temporary_redirect") {
    if (targetRaw.startsWith("http://") || targetRaw.startsWith("https://") || !targetPath || isBlockedLifecycleTargetPath(targetPath)) {
      return "target_path_invalid";
    }

    if (sourcePath === targetPath) {
      return "source_target_same";
    }

    if (createsRedirectCycle({ rules, id, sourcePath, targetPath, enabled })) {
      return "redirect_loop";
    }
  }

  return null;
}

function revalidateUrlLifecyclePaths() {
  revalidatePath("/admin/seo/url-lifecycle");
  revalidatePath("/admin/seo");
  revalidatePath("/sitemap.xml");
}

export async function saveUrlLifecycleRule(formData: FormData): Promise<ActionResult> {
  await requireSuperAdmin("/admin/seo/url-lifecycle");

  const id = text(formData.get("id"));
  const actionInput = text(formData.get("action"));
  if (!isAction(actionInput)) {
    return { ok: false, error: "action_invalid" };
  }

  const sourcePath = normalizeLifecyclePath(text(formData.get("sourcePath")));
  const targetRaw = text(formData.get("targetPath"));
  const targetPath = normalizeLifecyclePath(targetRaw);
  const enabled = checkbox(formData, "enabled");
  const note = text(formData.get("note")).slice(0, 500);
  const settings = await getUrlLifecycleSettings();
  const existing = id ? settings.rules.find((rule) => rule.id === id) : null;
  const validationError = validateRuleInput({
    id: existing?.id,
    sourcePath,
    action: actionInput,
    targetRaw,
    targetPath,
    rules: settings.rules,
    enabled
  });

  if (validationError) {
    return { ok: false, error: validationError };
  }

  const now = new Date().toISOString();
  const rule: UrlLifecycleRule = {
    id: existing?.id || crypto.randomUUID(),
    enabled,
    sourcePath,
    action: actionInput,
    targetPath: actionInput === "gone" || actionInput === "not_found" ? "" : targetPath,
    statusCode: urlLifecycleStatusCodes[actionInput],
    note,
    createdAt: existing?.createdAt || now,
    updatedAt: now
  };
  const nextRules = existing
    ? settings.rules.map((item) => (item.id === existing.id ? rule : item))
    : [rule, ...settings.rules];

  await saveUrlLifecycleSettings({ rules: nextRules });
  revalidateUrlLifecyclePaths();
  await writeAuditLog({
    action: existing ? "update_url_lifecycle_rule" : "create_url_lifecycle_rule",
    entityType: "settings",
    entityId: urlLifecycleSettingKey,
    entityLabel: rule.sourcePath,
    after: rule
  });

  return { ok: true };
}

export async function toggleUrlLifecycleRule(id: string): Promise<ActionResult> {
  await requireSuperAdmin("/admin/seo/url-lifecycle");
  const settings = await getUrlLifecycleSettings();
  const rule = settings.rules.find((item) => item.id === id);
  if (!rule) {
    return { ok: false, error: "not_found" };
  }

  const updatedRule = { ...rule, enabled: !rule.enabled, updatedAt: new Date().toISOString() };
  if (
    updatedRule.enabled &&
    (updatedRule.action === "permanent_redirect" || updatedRule.action === "temporary_redirect") &&
    createsRedirectCycle({
      rules: settings.rules,
      id: updatedRule.id,
      sourcePath: updatedRule.sourcePath,
      targetPath: updatedRule.targetPath,
      enabled: true
    })
  ) {
    return { ok: false, error: "redirect_loop" };
  }
  await saveUrlLifecycleSettings({
    rules: settings.rules.map((item) => (item.id === id ? updatedRule : item))
  });
  revalidateUrlLifecyclePaths();
  await writeAuditLog({
    action: "toggle_url_lifecycle_rule",
    entityType: "settings",
    entityId: urlLifecycleSettingKey,
    entityLabel: updatedRule.sourcePath,
    after: { id, enabled: updatedRule.enabled }
  });

  return { ok: true };
}

export async function deleteUrlLifecycleRule(id: string): Promise<ActionResult> {
  await requireSuperAdmin("/admin/seo/url-lifecycle");
  const settings = await getUrlLifecycleSettings();
  const rule = settings.rules.find((item) => item.id === id);
  if (!rule) {
    return { ok: false, error: "not_found" };
  }

  await saveUrlLifecycleSettings({
    rules: settings.rules.filter((item) => item.id !== id)
  });
  revalidateUrlLifecyclePaths();
  await writeAuditLog({
    action: "delete_url_lifecycle_rule",
    entityType: "settings",
    entityId: urlLifecycleSettingKey,
    entityLabel: rule.sourcePath,
    before: rule
  });

  return { ok: true };
}
