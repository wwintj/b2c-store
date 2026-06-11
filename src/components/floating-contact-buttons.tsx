"use client";

import { MessageCircle, Phone, QrCode, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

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
          <a
            href={phoneHref}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-900 text-white shadow-lg transition-transform hover:scale-105 hover:bg-slate-800 md:h-12 md:w-12"
            aria-label="致電聯絡"
          >
            <Phone className="h-4 w-4" />
          </a>
        ) : null}

        {whatsappHref ? (
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg transition-transform hover:scale-105 hover:bg-emerald-500 md:h-12 md:w-12"
            aria-label="WhatsApp 聯絡"
          >
            <MessageCircle className="h-4 w-4" />
          </a>
        ) : null}

        {wechatId || wechatQrUrl ? (
          <button
            type="button"
            onClick={() => setWechatOpen(true)}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-[#07C160] text-white shadow-lg transition-transform hover:scale-105 hover:bg-[#06ad57] md:h-12 md:w-12"
            aria-label="微信聯絡"
          >
            <QrCode className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {wechatOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-sm rounded-2xl border bg-background p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">微信聯絡</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  請掃描二維碼或添加微信聯絡我們
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setWechatOpen(false)}
                aria-label="關閉微信彈窗"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="mt-4 space-y-4">
              {wechatId ? (
                <div className="rounded-md border bg-muted/30 p-3 text-sm">
                  <span className="font-medium">微信號：</span>
                  <span className="text-muted-foreground">{wechatId}</span>
                </div>
              ) : null}

              {wechatQrUrl ? (
                <div className="overflow-hidden rounded-xl border bg-card p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={wechatQrUrl}
                    alt="微信二維碼"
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
