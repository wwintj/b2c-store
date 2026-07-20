import { NextResponse } from "next/server";
import {
  getPermanentProductDeleteContext,
  PermanentProductDeleteError
} from "@/lib/admin/deleted-product-service";
import { requireSuperAdmin } from "@/lib/auth/guards";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await requireSuperAdmin("/admin/products/deleted");
  try {
    const context = await getPermanentProductDeleteContext(id);
    return NextResponse.json({
      ok: true,
      productName: context.identity.name,
      impact: context.impact
    });
  } catch (error) {
    if (error instanceof PermanentProductDeleteError) {
      return NextResponse.json(
        { ok: false, error: error.code },
        { status: error.code === "not_found" ? 404 : 409 }
      );
    }
    console.error("Failed to load permanent product delete impact", { productId: id });
    return NextResponse.json({ ok: false, error: "impact_load_failed" }, { status: 500 });
  }
}
