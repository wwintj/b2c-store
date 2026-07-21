"use client";

import { Copy, Mail, MessageCircle, Phone } from "lucide-react";
import { useState } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";

type ToastState = { id: number; type: "success" | "error"; message: string } | null;

function whatsappNumber(value: string) {
  const digits = value.replace(/[^\d]/g, "");
  return digits.length >= 7 && digits.length <= 15 ? digits : "";
}

export function GuestInquiryQuickContact({
  email,
  phone,
  fullInquiry
}: {
  email: string;
  phone: string;
  fullInquiry: string;
}) {
  const [toast, setToast] = useState<ToastState>(null);
  const whatsapp = whatsappNumber(phone);

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setToast({ id: Date.now(), type: "success", message: `${label}已复制。` });
    } catch {
      setToast({ id: Date.now(), type: "error", message: `${label}复制失败，请手动复制。` });
    }
  }

  return (
    <section className="rounded-xl border bg-card p-5 shadow-sm">
      {toast ? <AdminToast key={toast.id} type={toast.type} message={toast.message} /> : null}
      <h2 className="text-base font-semibold">快速联系</h2>
      <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
        <Button type="button" variant="outline" onClick={() => copy(email, "邮箱")}><Copy className="mr-2 h-4 w-4" />复制邮箱</Button>
        <Button asChild variant="outline"><a href={`mailto:${email}`}><Mail className="mr-2 h-4 w-4" />发送邮件</a></Button>
        {phone ? <Button type="button" variant="outline" onClick={() => copy(phone, "电话")}><Copy className="mr-2 h-4 w-4" />复制电话</Button> : null}
        {phone ? <Button asChild variant="outline"><a href={`tel:${phone}`}><Phone className="mr-2 h-4 w-4" />拨打电话</a></Button> : null}
        {whatsapp ? <Button asChild variant="outline"><a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer"><MessageCircle className="mr-2 h-4 w-4" />WhatsApp</a></Button> : null}
        <Button type="button" variant="outline" onClick={() => copy(fullInquiry, "完整询盘")}><Copy className="mr-2 h-4 w-4" />复制完整询盘</Button>
      </div>
    </section>
  );
}
