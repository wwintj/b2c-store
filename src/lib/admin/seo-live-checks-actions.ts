"use server";

import { buildSeoLiveChecks } from "@/lib/admin/seo-live-checks";

export async function runSeoReadinessLiveChecks() {
  return buildSeoLiveChecks();
}
