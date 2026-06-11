"use client";

import { Phone, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

function WhatsappIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className="h-5 w-5 fill-current">
      <path d="M27.2 15.2c0 6.2-5 11.2-11.2 11.2-2 0-4-.5-5.7-1.6l-6 1.6 1.6-5.8c-1-1.7-1.5-3.6-1.5-5.6C4.4 9 9.4 4 15.6 4s11.6 5 11.6 11.2Z" />
      <path
        fill="#25D366"
        d="M16 5.5c-5.7 0-10.3 4.6-10.3 10.3 0 1.8.5 3.6 1.4 5.1l-1.1 4.1 4.2-1.1c1.5.8 3.1 1.3 4.8 1.3 5.7 0 10.3-4.6 10.3-10.3S21.7 5.5 16 5.5Z"
      />
      <path d="M21.2 18.5c-.3-.2-2-1-2.3-1.1-.3-.1-.5-.2-.8.2-.2.3-.8 1.1-1 1.3-.2.2-.4.2-.7.1-.3-.2-1.5-.5-2.8-1.7-1-1-1.7-2.1-1.9-2.4-.2-.3 0-.5.1-.7.1-.1.3-.3.4-.5.1-.2.2-.3.3-.5.1-.2 0-.4 0-.6 0-.2-.8-1.9-1.1-2.6-.3-.6-.5-.5-.8-.5h-.7c-.2 0-.6.1-.9.4-.3.3-1.1 1-1.1 2.4 0 1.4 1 2.7 1.2 2.9.2.2 2 3.1 5 4.3.7.3 1.2.5 1.7.7.7.2 1.3.2 1.8.1.5-.1 1.7-.7 1.9-1.4.2-.7.2-1.3.1-1.4-.1-.2-.3-.2-.6-.4Z" />
    </svg>
  );
}

function WechatIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className="h-5 w-5 fill-current">
      <path d="M11 7c-4.7 0-8.5 3.1-8.5 7 0 2.2 1.2 4.2 3.2 5.5l-.8 3.4 3.6-1.8c.8.2 1.7.3 2.5.3 4.7 0 8.5-3.1 8.5-7s-3.8-7-8.5-7Z" />
      <path d="M22.2 13.2c-4.1 0-7.3 2.7-7.3 6.2 0 1.9 1 3.6 2.7 4.8l-.7 2.7 2.9-1.5c.8.2 1.6.3 2.4.3 4 0 7.3-2.8 7.3-6.3 0-3.4-3.3-6.2-7.3-6.2Z" />
      <circle cx="8.6" cy="13.8" r="1.3" fill="#07C160" />
      <circle cx="13.2" cy="13.8" r="1.3" fill="#07C160" />
      <circle cx="19.8" cy="19.1" r="1.2" fill="#07C160" />
      <circle cx="24.3" cy="19.1" r="1.2" fill="#07C160" />
    </svg>
  );
}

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
    "flex h-12 w-12 items-center justify-center rounded-full text-white shadow-[0_14px_30px_rgba(15,23,42,0.18)] transition-all duration-200 hover:scale-105 hover:shadow-[0_16px_36px_rgba(15,23,42,0.24)] md:h-14 md:w-14";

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
            className="bg-gradient-to-br from-sky-500 to-blue-600"
          >
            <Phone className="h-5 w-5 stroke-[2.25]" />
          </FloatingActionButton>
        ) : null}

        {whatsappHref ? (
          <FloatingActionButton
            href={whatsappHref}
            label="WhatsApp 联络"
            className="bg-[#25D366]"
          >
            <WhatsappIcon />
          </FloatingActionButton>
        ) : null}

        {wechatId || wechatQrUrl ? (
          <FloatingActionButton
            onClick={() => setWechatOpen(true)}
            label="微信联络"
            className="bg-[#07C160]"
          >
            <WechatIcon />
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
