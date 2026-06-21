import { AdminShell } from "@/components/admin-shell";
import { MediaUploadForm } from "@/components/admin/media-upload-form";

export default function AdminMediaUploadPage() {
  return <AdminShell title="上传媒体" description="上传公开图片、视频和附件资源。" callbackUrl="/admin/media/upload">
    <div className="space-y-5">
      <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
        <strong>媒体库文件是公开资源。</strong> 请不要上传付费数字产品交付文件；数字商品仍应使用私有交付上传流程。
        <span className="mt-1 block text-xs">Media library files are public assets. Do not upload paid digital delivery files here.</span>
      </div>
      <MediaUploadForm />
    </div>
  </AdminShell>;
}
