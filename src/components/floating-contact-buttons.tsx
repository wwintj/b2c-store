"use client";

import { Phone, X } from "lucide-react";
import { useTranslations } from "next-intl";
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
  wechatQrUrl,
  desktopEnabled,
  mobileEnabled,
  position
}: {
  phoneHref: string;
  whatsappHref: string;
  wechatId: string;
  wechatQrUrl: string;
  desktopEnabled: boolean;
  mobileEnabled: boolean;
  position: "left" | "right";
}) {
  const t = useTranslations("floatingContact");
  const [wechatOpen, setWechatOpen] = useState(false);

  if ((!desktopEnabled && !mobileEnabled) || (!phoneHref && !whatsappHref && !wechatId && !wechatQrUrl)) {
    return null;
  }

  return (
    <>
      <div className={`fixed bottom-4 z-40 flex-col gap-3 md:bottom-6 ${position === "left" ? "left-4 md:left-6" : "right-4 md:right-6"} ${desktopEnabled && mobileEnabled ? "flex" : desktopEnabled ? "hidden md:flex" : "flex md:hidden"}`}>
        {phoneHref ? (
          <FloatingActionButton
            href={phoneHref}
            label={t("phone")}
            className="bg-[#2563EB]"
          >
            <Phone className="h-[19px] w-[19px] stroke-[2.4]" />
          </FloatingActionButton>
        ) : null}

        {whatsappHref ? (
          <FloatingActionButton
            href={whatsappHref}
            label={t("whatsapp")}
            className="bg-[#25D366]"
          >
            <BrandWhatsAppIcon className="h-[22px] w-[22px]" />
          </FloatingActionButton>
        ) : null}

        {wechatId || wechatQrUrl ? (
          <FloatingActionButton
            onClick={() => setWechatOpen(true)}
            label={t("wechat")}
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
                <h2 className="text-lg font-semibold">{t("wechat")}</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t("wechatDescription")}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setWechatOpen(false)}
                aria-label={t("closeWechat")}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="mt-4 space-y-4">
              {wechatId ? (
                <div className="rounded-md border bg-muted/30 p-3 text-sm">
                  <span className="font-medium">{t("wechatId")}</span>
                  <span className="text-muted-foreground">{wechatId}</span>
                </div>
              ) : null}

              {wechatQrUrl ? (
                <div className="overflow-hidden rounded-xl border bg-card p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={wechatQrUrl}
                    alt={t("qrAlt")}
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
