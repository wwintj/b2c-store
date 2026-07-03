import { NextResponse, type NextRequest } from "next/server";
import { getIndexNowKeyForPath } from "@/lib/seo/search-engine-submission-settings";
import { findEnabledUrlLifecycleRule } from "@/lib/seo/url-lifecycle-settings";
import { normalizeLifecyclePath } from "@/lib/seo/url-lifecycle-types";

export const dynamic = "force-dynamic";

function noIndexResponse(status: 404 | 410, statusText: string) {
  return new Response(statusText, {
    status,
    statusText,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "x-robots-tag": "noindex"
    }
  });
}

async function handleLifecycleRequest(request: NextRequest, path: string[]) {
  const pathname = normalizeLifecyclePath(`/${path.join("/")}`);
  const indexNowKey = await getIndexNowKeyForPath(pathname);
  if (indexNowKey) {
    return new Response(indexNowKey, {
      status: 200,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "public, max-age=300"
      }
    });
  }

  const rule = await findEnabledUrlLifecycleRule(pathname);

  if (!rule) {
    return noIndexResponse(404, "Not Found");
  }

  if (rule.action === "permanent_redirect" || rule.action === "temporary_redirect") {
    return NextResponse.redirect(new URL(rule.targetPath, request.url), rule.statusCode);
  }

  if (rule.action === "gone") {
    return noIndexResponse(410, "Gone");
  }

  return noIndexResponse(404, "Not Found");
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path?: string[] }> }
) {
  const { path = [] } = await params;
  return handleLifecycleRequest(request, path);
}

export async function HEAD(
  request: NextRequest,
  { params }: { params: Promise<{ path?: string[] }> }
) {
  const { path = [] } = await params;
  return handleLifecycleRequest(request, path);
}
