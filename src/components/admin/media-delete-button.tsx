"use client";

import { Button } from "@/components/ui/button";
import { deleteMedia } from "@/lib/admin/media-actions";

export function MediaDeleteButton({ kind, id, productId, source, returnTo }: { kind: string; id: string; productId: string; source: string; returnTo: string }) {
  return <form action={deleteMedia} onSubmit={(event) => { if (!window.confirm("确认删除此媒体？如果页面正在引用该 URL，删除后可能无法显示。")) event.preventDefault(); }}>
    <input type="hidden" name="kind" value={kind} />
    <input type="hidden" name="id" value={id} />
    <input type="hidden" name="productId" value={productId} />
    <input type="hidden" name="source" value={source} />
    <input type="hidden" name="returnTo" value={returnTo} />
    <Button type="submit" variant="destructive" className="w-full">删除媒体</Button>
  </form>;
}
