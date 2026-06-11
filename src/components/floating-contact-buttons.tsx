"use client";

import { Phone, X } from "lucide-react";
import { useState } from "react";
import { BrandWeChatIcon, BrandWhatsAppIcon } from "@/components/icons/brand-icons";
import { Button } from "@/components/ui/button";

function FloatingActionButton({
  href,
  onClick,
  label,
  className,
  children
}: {
  href?: string;
  onClick?: () => void;
  label: string;
  className: string;
  children: React.ReactNode;
}) {
  const sharedClassName =
    "flex h-11 w-11 items-center justify-center rounded-full text-white shadow-[0_12px_24px_rgba(15,23,42,0.18)] transition-all duration-200 hover:scale-105 hover:shadow-[0_16px_32px_rgba(15,23,42,0.24)] md:h-[52px] md:w-[52px]";

  if (href) {
    return (
      <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel={href.startsWith("http") ? "noopener noreferrer" : undefined} className={`${sharedClassName} ${className}`} aria-label={label}>
        {children}
      </a>
    );
  }

  return (
    <button type="button" onClick={onClick} className={`${sharedClassName} ${className}`} aria-label={label}>
      {children}
    </button>
  );
}

export function FloatingContactButtons({
  phoneHref,
  whatsappHref,
  wechatId,
  wechatQrUrl
}: {
  phoneHref: string;
  whatsappHref: string;
  wechatId: string;
  wechatQrUrl: string;
}) {
  const [wechatOpen, setWechatOpen] = useState(false);

  if (!phoneHref && !whatsappHref && !wechatId && !wechatQrUrl) {
    return null;
  }

  return (
    <>
      <div className="fixed bottom-4 right-4 z-40 flex flex-col gap-3 md:bottom-6 md:right-6">
        {phoneHref ? (
          <FloatingActionButton
            href={phoneHref}
            label="致电联络"
            className="bg-[#2563EB]"
          >
            <Phone className="h-[19px] w-[19px] stroke-[2.4]" />
          </FloatingActionButton>
        ) : null}

        {whatsappHref ? (
          <FloatingActionButton
            href={whatsappHref}
            label="WhatsApp 联络"
            className="bg-[#25D366]"
          >
            <BrandWhatsAppIcon className="h-[22px] w-[22px]" />
          </FloatingActionButton>
        ) : null}

        {wechatId || wechatQrUrl ? (
          <FloatingActionButton
            onClick={() => setWechatOpen(true)}
            label="微信联络"
            className="bg-[#07C160]"
          >
            <BrandWeChatIcon className="h-[22px] w-[22px]" />
          </FloatingActionButton>
        ) : null}
      </div>

      {wechatOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-sm rounded-2xl border bg-background p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">微信联络</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  请扫描二维码或添加微信联系我们
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setWechatOpen(false)}
                aria-label="关闭微信弹窗"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="mt-4 space-y-4">
              {wechatId ? (
                <div className="rounded-md border bg-muted/30 p-3 text-sm">
                  <span className="font-medium">微信号：</span>
                  <span className="text-muted-foreground">{wechatId}</span>
                </div>
              ) : null}

              {wechatQrUrl ? (
                <div className="overflow-hidden rounded-xl border bg-card p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={wechatQrUrl}
                    alt="微信二维码"
                    className="mx-auto aspect-square w-full max-w-[240px] rounded-lg object-contain"
                  />
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
