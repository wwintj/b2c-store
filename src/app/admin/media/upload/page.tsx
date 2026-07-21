import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { MediaUploadForm } from "@/components/admin/media-upload-form";
import { Button } from "@/components/ui/button";

export default function AdminMediaUploadPage() {
  return (
    <AdminShell
      title="上传媒体"
      description="上传图片、视频和公开附件资源。"
      actions={<Button asChild variant="outline"><Link href="/admin/media">返回媒体文件</Link></Button>}
      callbackUrl="/admin/media/upload"
    >
      <div className="space-y-5">
        <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
          <strong className="block">媒体库中的文件可以通过公开 URL 访问。</strong>
          请勿在这里上传数字商品交付文件、客户隐私文件、支付凭证或其他私密资料。
          <span className="block">数字商品仍应使用私有交付文件上传流程。</span>
        </div>
        <MediaUploadForm />
      </div>
    </AdminShell>
  );
}
