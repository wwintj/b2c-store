"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import {
  getCountryCallingCodeOptions,
  getCountryNameByCallingCode
} from "@/lib/country-calling-codes";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/routing";
import { submitContactMessage } from "@/lib/contact-actions";
import type { ContactProductContext } from "@/lib/contact-product-context";
import { validateContactPhone } from "@/lib/contact-phone-validation";
import type { ContactFormFieldSettings } from "@/lib/settings/contact-settings";

function initialFormState(productContext?: ContactProductContext | null) {
  return {
    name: "",
    companyName: "",
    email: "",
    phoneCountryCode: "+86",
    phoneNumber: "",
    category: productContext ? "product" : "general",
    subject: "",
    message: "",
    website: ""
  };
}

export function ContactForm({
  locale = "zh",
  productContext = null,
  sourcePath = "/contact-us",
  fields
}: {
  locale?: Locale;
  productContext?: ContactProductContext | null;
  sourcePath?: string;
  fields: ContactFormFieldSettings;
}) {
  const t = useTranslations("contact");
  const [formState, setFormState] = useState(() => initialFormState(productContext));
  const [feedback, setFeedback] = useState<{
    type: "idle" | "success" | "error";
    message: string;
  }>({
    type: "idle",
    message: ""
  });
  const [successModalOpen, setSuccessModalOpen] = useState(false);
  const [phoneError, setPhoneError] = useState("");
  const [pending, startTransition] = useTransition();
  const countryOptions = getCountryCallingCodeOptions(locale === "zh" ? "zh" : "en");
  const validatePhoneForCurrentSelection = ({
    phoneCountryCode,
    phoneNumber
  }: {
    phoneCountryCode: string;
    phoneNumber: string;
  }) => {
    if (!phoneNumber.trim()) {
      return "";
    }

    const phoneCountryName = getCountryNameByCallingCode(phoneCountryCode);
    return validateContactPhone({
      countryCode: phoneCountryCode,
      countryName: phoneCountryName,
      phoneNumber
    })
      ? ""
      : t("invalidChinaPhone");
  };

  return (
    <>
      <form
        className="mt-5 space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          setFeedback({
            type: "idle",
            message: ""
          });
          const nextPhoneError = validatePhoneForCurrentSelection(formState);

          if (nextPhoneError) {
            setPhoneError(nextPhoneError);
            setFeedback({
              type: "error",
              message: nextPhoneError
            });
            return;
          }

          const formData = new FormData();
          Object.entries(formState).forEach(([key, value]) => {
            formData.append(key, value);
          });
          formData.append("locale", locale);
          formData.append("sourceLocale", locale);
          formData.append("sourcePath", sourcePath);
          formData.append(
            "phoneCountryName",
            getCountryNameByCallingCode(formState.phoneCountryCode)
          );
          if (productContext) {
            formData.append("source", "product");
            formData.append("productSlug", productContext.productSlug);
            formData.append("productTitle", productContext.productTitle);
          }

          startTransition(async () => {
            try {
              const result = await submitContactMessage(formData);
              if (result.ok) {
                setFormState(initialFormState(productContext));
                setFeedback({
                  type: "success",
                  message: result.message
                });
                setSuccessModalOpen(true);
              } else {
                setFeedback({
                  type: "error",
                  message: result.message
                });
              }
            } catch {
              setFeedback({
                type: "error",
                message: t("submitError")
              });
            }
          });
        }}
      >
        <input
          type="text"
          name="website"
          value={formState.website}
          onChange={(event) => {
            setFormState((current) => ({
              ...current,
              website: event.target.value
            }));
          }}
          tabIndex={-1}
          autoComplete="off"
          className="hidden"
          aria-hidden="true"
        />
        <input type="hidden" name="sourceLocale" value={locale} />
        <input type="hidden" name="sourcePath" value={sourcePath} />
        {productContext ? (
          <>
            <input type="hidden" name="source" value="product" />
            <input type="hidden" name="productSlug" value={productContext.productSlug} />
            <input type="hidden" name="productTitle" value={productContext.productTitle} />
            <div className="rounded-lg border bg-primary/5 p-4 text-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                {t("productInquiryLabel")}
              </p>
              <p className="mt-2 text-muted-foreground">{t("productInquiryTitle")}：</p>
              <p className="mt-1 break-words font-semibold">{productContext.productTitle}</p>
              <p className="mt-2 text-muted-foreground">{t("productInquiryDescription")}</p>
            </div>
          </>
        ) : null}

        <div className="grid gap-4 md:grid-cols-2">
          <label className="block space-y-1 text-sm">
            <span>
              {t("name")}
              <span className="ml-1 text-destructive">*</span>
            </span>
            <input
              value={formState.name}
              onChange={(event) => {
                setFormState((current) => ({
                  ...current,
                  name: event.target.value
                }));
              }}
              className="h-10 w-full rounded-md border bg-background px-3"
              placeholder={t("namePlaceholder")}
              required
            />
          </label>

          {fields.showCompanyName ? <label className="block space-y-1 text-sm">
            <span>{t("companyName")}{fields.requireCompanyName ? <span className="ml-1 text-destructive">*</span> : null}</span>
            <input
              value={formState.companyName}
              onChange={(event) => {
                setFormState((current) => ({
                  ...current,
                  companyName: event.target.value
                }));
              }}
              className="h-10 w-full rounded-md border bg-background px-3"
              placeholder={t("optional")}
              required={fields.requireCompanyName}
            />
          </label> : null}
        </div>

        <div className={`grid gap-4 ${fields.showPhone ? "lg:grid-cols-[minmax(220px,0.9fr)_minmax(140px,180px)_minmax(260px,1.2fr)]" : ""}`}>
          {fields.showPhone ? <label className="block space-y-1 text-sm">
            <span>
              {t("email")}
              {fields.requirePhone ? <span className="ml-1 text-destructive">*</span> : null}
            </span>
            <input
              type="email"
              value={formState.email}
              onChange={(event) => {
                setFormState((current) => ({
                  ...current,
                  email: event.target.value
                }));
              }}
              className="h-10 w-full rounded-md border bg-background px-3"
              placeholder="you@example.com"
              required={fields.requirePhone}
            />
          </label> : null}

          {fields.showPhone ? <label className="block space-y-1 text-sm">
            <span>
              {t("countryCode")}
              {fields.requirePhone ? <span className="ml-1 text-destructive">*</span> : null}
            </span>
            <select
              value={formState.phoneCountryCode}
              onChange={(event) => {
                const nextPhoneCountryCode = event.target.value;
                setFormState((current) => ({
                  ...current,
                  phoneCountryCode: nextPhoneCountryCode
                }));
                setPhoneError(
                  validatePhoneForCurrentSelection({
                    phoneCountryCode: nextPhoneCountryCode,
                    phoneNumber: formState.phoneNumber
                  })
                );
              }}
              className="h-10 w-full rounded-md border bg-background px-3"
              required={fields.requirePhone}
            >
              {countryOptions.map((option) => (
                <option key={`${option.iso2}-${option.callingCode}`} value={option.callingCode}>
                  {option.label}
                </option>
              ))}
            </select>
          </label> : null}

          {fields.showPhone ? <label className="block space-y-1 text-sm">
            <span>
              {t("phoneNumber")}
              {fields.requirePhone ? <span className="ml-1 text-destructive">*</span> : null}
            </span>
            <input
              value={formState.phoneNumber}
              onChange={(event) => {
                const nextPhoneNumber = event.target.value;
                setFormState((current) => ({
                  ...current,
                  phoneNumber: nextPhoneNumber
                }));
                setPhoneError(
                  validatePhoneForCurrentSelection({
                    phoneCountryCode: formState.phoneCountryCode,
                    phoneNumber: nextPhoneNumber
                  })
                );
              }}
              className="h-10 w-full rounded-md border bg-background px-3"
              placeholder={t("phonePlaceholder")}
              aria-invalid={Boolean(phoneError)}
              required={fields.requirePhone}
            />
            {phoneError ? (
              <p className="text-xs text-destructive">{phoneError}</p>
            ) : null}
          </label> : null}
        </div>

        <label className="block space-y-1 text-sm">
          <span>{t("category")}</span>
          <select
            value={formState.category}
            onChange={(event) => {
              setFormState((current) => ({
                ...current,
                category: event.target.value
              }));
            }}
            className="h-10 w-full rounded-md border bg-background px-3"
          >
            {[
              "general",
              "product",
              "order",
              "payment",
              "shipping",
              "after_sales",
              "business",
              "other"
            ].map((category) => (
              <option key={category} value={category}>
                {t(`categories.${category}`)}
              </option>
            ))}
          </select>
        </label>

        {fields.showSubject ? <label className="block space-y-1 text-sm">
          <span>{t("subject")}{fields.requireSubject ? <span className="ml-1 text-destructive">*</span> : null}</span>
          <input
            value={formState.subject}
            onChange={(event) => {
              setFormState((current) => ({
                ...current,
                subject: event.target.value
              }));
            }}
            className="h-10 w-full rounded-md border bg-background px-3"
            placeholder={t("optional")}
            required={fields.requireSubject}
          />
        </label> : null}

        <label className="block space-y-1 text-sm">
          <span>
            {t("message")}
            <span className="ml-1 text-destructive">*</span>
          </span>
          <textarea
            value={formState.message}
            onChange={(event) => {
              setFormState((current) => ({
                ...current,
                message: event.target.value
              }));
            }}
            className="min-h-36 w-full rounded-md border bg-background px-3 py-2"
            placeholder={productContext ? t("productInquiryMessagePlaceholder") : t("messagePlaceholder")}
            required
          />
        </label>

        {feedback.type === "error" ? (
          <div className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {feedback.message}
          </div>
        ) : null}

        <Button type="submit" disabled={pending}>
          {pending ? t("submitting") : t("submit")}
        </Button>
      </form>

      {successModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-md rounded-2xl border bg-background p-6 shadow-2xl">
            <h2 className="text-xl font-semibold">{t("successTitle")}</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              {feedback.message}
            </p>
            <div className="mt-6 flex justify-end">
              <Button type="button" onClick={() => setSuccessModalOpen(false)}>
                {t("confirm")}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
