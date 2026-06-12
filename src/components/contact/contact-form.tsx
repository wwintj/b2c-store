"use client";

import { useState, useTransition } from "react";
import {
  getCountryCallingCodeOptions,
  getCountryNameByCallingCode
} from "@/lib/country-calling-codes";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/routing";
import { submitContactMessage } from "@/lib/contact-actions";

const initialFormState = {
  name: "",
  companyName: "",
  email: "",
  phoneCountryCode: "+86",
  phoneNumber: "",
  subject: "",
  message: "",
  website: ""
};

const labels: Record<Locale, {
  name: string;
  companyName: string;
  email: string;
  countryCode: string;
  phoneNumber: string;
  subject: string;
  message: string;
  optional: string;
  namePlaceholder: string;
  phonePlaceholder: string;
  messagePlaceholder: string;
  submit: string;
  submitting: string;
  submitError: string;
  successTitle: string;
  confirm: string;
}> = {
  zh: {
    name: "姓名",
    companyName: "公司名称",
    email: "電子郵件",
    countryCode: "國家 / 區號",
    phoneNumber: "電話號碼",
    subject: "主題",
    message: "留言內容",
    optional: "選填",
    namePlaceholder: "您的姓名",
    phonePlaceholder: "請輸入電話號碼",
    messagePlaceholder: "請簡要描述您的需求",
    submit: "提交留言",
    submitting: "提交中...",
    submitError: "提交失敗，請稍後再試。",
    successTitle: "提交成功",
    confirm: "確定"
  },
  en: {
    name: "Name",
    companyName: "Company name",
    email: "Email",
    countryCode: "Country / Code",
    phoneNumber: "Phone number",
    subject: "Subject",
    message: "Message",
    optional: "Optional",
    namePlaceholder: "Your name",
    phonePlaceholder: "Enter your phone number",
    messagePlaceholder: "Briefly describe your request",
    submit: "Submit message",
    submitting: "Submitting...",
    submitError: "Submission failed. Please try again later.",
    successTitle: "Submitted",
    confirm: "OK"
  },
  es: {
    name: "Nombre",
    companyName: "Empresa",
    email: "Correo electrónico",
    countryCode: "País / Código",
    phoneNumber: "Teléfono",
    subject: "Asunto",
    message: "Mensaje",
    optional: "Opcional",
    namePlaceholder: "Su nombre",
    phonePlaceholder: "Introduzca su teléfono",
    messagePlaceholder: "Describa brevemente su solicitud",
    submit: "Enviar mensaje",
    submitting: "Enviando...",
    submitError: "No se pudo enviar. Inténtelo más tarde.",
    successTitle: "Enviado",
    confirm: "OK"
  },
  fr: {
    name: "Nom",
    companyName: "Entreprise",
    email: "E-mail",
    countryCode: "Pays / Indicatif",
    phoneNumber: "Téléphone",
    subject: "Sujet",
    message: "Message",
    optional: "Facultatif",
    namePlaceholder: "Votre nom",
    phonePlaceholder: "Saisissez votre téléphone",
    messagePlaceholder: "Décrivez brièvement votre demande",
    submit: "Envoyer",
    submitting: "Envoi...",
    submitError: "Échec de l’envoi. Veuillez réessayer plus tard.",
    successTitle: "Envoyé",
    confirm: "OK"
  },
  ru: {
    name: "Имя",
    companyName: "Компания",
    email: "Эл. почта",
    countryCode: "Страна / Код",
    phoneNumber: "Телефон",
    subject: "Тема",
    message: "Сообщение",
    optional: "Необязательно",
    namePlaceholder: "Ваше имя",
    phonePlaceholder: "Введите телефон",
    messagePlaceholder: "Кратко опишите запрос",
    submit: "Отправить",
    submitting: "Отправка...",
    submitError: "Не удалось отправить. Попробуйте позже.",
    successTitle: "Отправлено",
    confirm: "OK"
  },
  ar: {
    name: "الاسم",
    companyName: "اسم الشركة",
    email: "البريد الإلكتروني",
    countryCode: "الدولة / الرمز",
    phoneNumber: "رقم الهاتف",
    subject: "الموضوع",
    message: "الرسالة",
    optional: "اختياري",
    namePlaceholder: "اسمك",
    phonePlaceholder: "أدخل رقم الهاتف",
    messagePlaceholder: "اكتب طلبك باختصار",
    submit: "إرسال الرسالة",
    submitting: "جارٍ الإرسال...",
    submitError: "فشل الإرسال. حاول لاحقًا.",
    successTitle: "تم الإرسال",
    confirm: "حسنًا"
  }
};

export function ContactForm({ locale = "zh" }: { locale?: Locale }) {
  const copy = labels[locale] ?? labels.zh;
  const [formState, setFormState] = useState(initialFormState);
  const [feedback, setFeedback] = useState<{
    type: "idle" | "success" | "error";
    message: string;
  }>({
    type: "idle",
    message: ""
  });
  const [successModalOpen, setSuccessModalOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const countryOptions = getCountryCallingCodeOptions(locale === "zh" ? "zh" : "en");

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

          const formData = new FormData();
          Object.entries(formState).forEach(([key, value]) => {
            formData.append(key, value);
          });
          formData.append(
            "phoneCountryName",
            getCountryNameByCallingCode(formState.phoneCountryCode)
          );

          startTransition(async () => {
            try {
              const result = await submitContactMessage(formData);
              if (result.ok) {
                setFormState(initialFormState);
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
              message: copy.submitError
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

        <div className="grid gap-4 md:grid-cols-2">
          <label className="block space-y-1 text-sm">
            <span>
              {copy.name}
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
              placeholder={copy.namePlaceholder}
              required
            />
          </label>

          <label className="block space-y-1 text-sm">
            <span>{copy.companyName}</span>
            <input
              value={formState.companyName}
              onChange={(event) => {
                setFormState((current) => ({
                  ...current,
                  companyName: event.target.value
                }));
              }}
              className="h-10 w-full rounded-md border bg-background px-3"
              placeholder={copy.optional}
            />
          </label>
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(220px,0.9fr)_minmax(140px,180px)_minmax(260px,1.2fr)]">
          <label className="block space-y-1 text-sm">
            <span>
              {copy.email}
              <span className="ml-1 text-destructive">*</span>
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
              required
            />
          </label>

          <label className="block space-y-1 text-sm">
            <span>
              {copy.countryCode}
              <span className="ml-1 text-destructive">*</span>
            </span>
            <select
              value={formState.phoneCountryCode}
              onChange={(event) => {
                setFormState((current) => ({
                  ...current,
                  phoneCountryCode: event.target.value
                }));
              }}
              className="h-10 w-full rounded-md border bg-background px-3"
              required
            >
              {countryOptions.map((option) => (
                <option key={`${option.iso2}-${option.callingCode}`} value={option.callingCode}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1 text-sm">
            <span>
              {copy.phoneNumber}
              <span className="ml-1 text-destructive">*</span>
            </span>
            <input
              value={formState.phoneNumber}
              onChange={(event) => {
                setFormState((current) => ({
                  ...current,
                  phoneNumber: event.target.value
                }));
              }}
              className="h-10 w-full rounded-md border bg-background px-3"
              placeholder={copy.phonePlaceholder}
              required
            />
          </label>
        </div>

        <label className="block space-y-1 text-sm">
          <span>{copy.subject}</span>
          <input
            value={formState.subject}
            onChange={(event) => {
              setFormState((current) => ({
                ...current,
                subject: event.target.value
              }));
            }}
            className="h-10 w-full rounded-md border bg-background px-3"
            placeholder={copy.optional}
          />
        </label>

        <label className="block space-y-1 text-sm">
          <span>
            {copy.message}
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
            placeholder={copy.messagePlaceholder}
            required
          />
        </label>

        {feedback.type === "error" ? (
          <div className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {feedback.message}
          </div>
        ) : null}

        <Button type="submit" disabled={pending}>
          {pending ? copy.submitting : copy.submit}
        </Button>
      </form>

      {successModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-md rounded-2xl border bg-background p-6 shadow-2xl">
            <h2 className="text-xl font-semibold">{copy.successTitle}</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              {feedback.message}
            </p>
            <div className="mt-6 flex justify-end">
              <Button type="button" onClick={() => setSuccessModalOpen(false)}>
                {copy.confirm}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
