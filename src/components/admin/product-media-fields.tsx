/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import { ProductMediaPicker, type MediaChoice } from "@/components/admin/product-media-picker";

export function ProductMediaFields({ existingImageUrl = "", onDirty }: { existingImageUrl?: string; onDirty?: () => void }) {
  const [imageUrl, setImageUrl] = useState("");
  const [image, setImage] = useState<MediaChoice | null>(null);
  const [video, setVideo] = useState<MediaChoice | null>(null);
  const [attachment, setAttachment] = useState<MediaChoice | null>(null);

  function selectImage(value: MediaChoice | null) {
    onDirty?.();
    setImage(value);
    setImageUrl(value?.url || "");
  }

  function selectVideo(value: MediaChoice | null) {
    onDirty?.();
    setVideo(value);
  }

  function selectAttachment(value: MediaChoice | null) {
    onDirty?.();
    setAttachment(value);
  }

  return <div className="space-y-6">
    <p className="text-sm text-muted-foreground">
      从统一媒体库选择或上传公开资源。这里的附件是公开资源，请不要上传付费数字产品交付文件。
      <span className="block text-xs">These attachments are public assets. Do not upload paid digital delivery files here.</span>
    </p>
      <div className="space-y-3"><label className="block space-y-2 text-sm"><span className="font-medium">图片 URL（可选）</span><input name="imageUrl" value={imageUrl} onChange={(event) => { setImageUrl(event.target.value); setImage(null); }} placeholder={existingImageUrl ? "已存在图片；可输入 URL 新增另一张" : "/uploads/media/images/..."} className="h-10 w-full rounded-md border bg-background px-3" /></label><input type="hidden" name="selectedImageMediaId" value={image?.id || ""} />{imageUrl && !image ? <div className="flex items-center gap-3 rounded-md border bg-muted/20 p-3"><img src={imageUrl} alt="图片预览" className="h-20 w-20 rounded-md border bg-background object-contain" /><code className="min-w-0 break-all text-xs">{imageUrl}</code></div> : null}<ProductMediaPicker kind="image" value={image} onChange={selectImage} /></div>
      <div className="space-y-3 border-t pt-5"><h3 className="font-medium">产品视频</h3><input type="hidden" name="selectedVideoMediaId" value={video?.id || ""} /><ProductMediaPicker kind="video" value={video} onChange={selectVideo} /></div>
      <div className="space-y-3 border-t pt-5"><h3 className="font-medium">公开附件</h3><input type="hidden" name="selectedAttachmentMediaId" value={attachment?.id || ""} /><ProductMediaPicker kind="attachment" value={attachment} onChange={selectAttachment} /></div>
  </div>;
}
