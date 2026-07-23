"use client";

/* eslint-disable @next/next/no-img-element */
import { type FormEvent, type ReactNode, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AdminToast } from "@/components/admin/admin-toast";
import { CopyMediaSnippetButton } from "@/components/admin/copy-media-snippet-button";
import { ProductContentEditor } from "@/components/admin/product-content-editor";
import { ProductEditSection } from "@/components/admin/product-edit-section";
import { ProductImageUploadForm } from "@/components/admin/product-image-upload-form";
import { LocalizedMediaSeoEditor } from "@/components/admin/localized-media-seo-editor";
import { ProductMediaFields } from "@/components/admin/product-media-fields";
import { ProductPublishFlowGuard } from "@/components/admin/product-publish-flow-guard";
import { ProductPublishChecklistPanel } from "@/components/admin/product-publish-checklist-panel";
import { ProductPricingFields } from "@/components/admin/product-pricing-fields";
import { ProductSeoAuditCard } from "@/components/admin/product-seo-audit-card";
import { useAdminUnsavedChanges } from "@/components/admin/unsaved-changes-provider";
import { Button } from "@/components/ui/button";
import {
  changeProductStatus,
  deleteProductMedia,
  moveProductImage,
  saveProduct,
  setPrimaryProductImage,
  type ProductMediaActionResult
} from "@/lib/admin/catalog-actions";
import type { Locale } from "@/i18n/routing";
import type { CurrencyCode } from "@/lib/currency";
import {
  buildProductPublishChecklist,
  type ProductPublishChecklistContactReadiness,
  type ProductPublishChecklistResult
} from "@/lib/product-publish-checklist";
import {
  defaultProductDetailSections,
  type ProductDetailSections
} from "@/lib/product-detail-sections";
import {
  PRODUCT_FORM_VALUES_CHANGED_EVENT,
  buildInitialProductPublishChecklistInput,
  type ProductPublishFormInputOptions
} from "@/lib/admin/product-publish-form-input";
import { localePathFor } from "@/i18n/locale-detection";
import {
  firstProductSaveErrorField,
  initialProductSaveState,
  validateProductSaveForm,
  type ProductSaveIntent,
  type ProductSaveState,
  type ProductStatusIntent
} from "@/lib/admin/product-save-validation";
import {
  advanceProductOperation,
  beginProductOperation,
  completeProductOperation,
  isProductOperationActivelyPending,
  isProductOperationLocked,
  type ProductOperationState
} from "@/lib/admin/product-operation-state";
import {
  mediaSeoEntryForLocale,
  mediaSeoLocaleStatus,
  type MediaLocalizedSeo
} from "@/lib/media-localized-seo";

type CategoryOption = {
  id: string;
  slug: string;
  name: string;
};

type ProductMediaItem = {
  id: string;
  kind: "video" | "attachment";
  fileName: string;
  url: string;
  source?: "mediaLibrary";
  contentType?: string;
};

type ProductImageValue = NonNullable<ProductFormValue["images"]>[number];

type ProductImageSummary = {
  imageCount: number;
  hasPrimaryImage: boolean;
  missingAltCount: number;
  missingMetadataCount: number;
  defaultAltCompleteCount: number;
  localizedAltCompleteCount: number;
  localizedAltTotal: number;
  hasImageSeoIssues: boolean;
};

export type ProductFormValue = {
  id?: string;
  isDeleted?: boolean;
  title?: string;
  slug?: string;
  productType?: string;
  categoryId?: string;
  basePrice?: string;
  currency?: string;
  priceOverrides?: Partial<Record<CurrencyCode, bigint>>;
  shortDescription?: string;
  description?: string;
  status?: string;
  imageUrl?: string;
  sortOrder?: number;
  seoTitle?: string;
  seoDescription?: string;
  seoFocusKeyword?: string;
  seoTags?: string;
  stockQuantity?: number;
  trackInventory?: boolean;
  allowBackorder?: boolean;
  lowStockThreshold?: number;
  isPinned?: boolean;
  images?: Array<{ id: string; url: string; alt: string | null; fileName?: string; title?: string; caption?: string; description?: string; recommendedFileName?: string; isPrimary?: boolean; sortOrder?: number; source?: "mediaLibrary"; libraryMediaId?: string; localizedSeo?: MediaLocalizedSeo; libraryLocalizedSeo?: MediaLocalizedSeo; imageOptimization?: unknown }>;
  media?: ProductMediaItem[];
  detailSections?: ProductDetailSections;
  translations?: Partial<Record<Locale, {
    name?: string | null;
    shortDescription?: string | null;
    description?: string | null;
    slug?: string | null;
    seoTitle?: string | null;
    metaDescription?: string | null;
    focusKeyword?: string | null;
    seoTags?: string | null;
  }>>;
};

function hasText(value: unknown) {
  return typeof value === "string" && value.trim().length > 0;
}

function summarizeProductImages(images: ProductImageValue[] = [], enabledLocales: Locale[] = ["en"], defaultLocale: Locale = "en"): ProductImageSummary {
  const imageCount = images.length;
  const hasPrimaryImage = imageCount > 0 && images.some((image) => image.isPrimary);
  const defaultAltCompleteCount = images.filter((image) => hasText(mediaSeoEntryForLocale(image.localizedSeo, defaultLocale).alt)).length;
  const localizedAltTotal = imageCount * enabledLocales.length;
  const localizedAltCompleteCount = images.reduce((total, image) => total + enabledLocales.filter((locale) => hasText(mediaSeoEntryForLocale(image.localizedSeo, locale).alt)).length, 0);
  const missingAltCount = imageCount - defaultAltCompleteCount;
  const missingMetadataCount = images.filter((image) =>
    !hasText(image.recommendedFileName)
    || enabledLocales.some((locale) => mediaSeoLocaleStatus(image.localizedSeo, locale) !== "complete")
  ).length;

  return {
    imageCount,
    hasPrimaryImage,
    missingAltCount,
    missingMetadataCount,
    defaultAltCompleteCount,
    localizedAltCompleteCount,
    localizedAltTotal,
    hasImageSeoIssues: !hasPrimaryImage || missingAltCount > 0 || missingMetadataCount > 0
  };
}

function imageSummaryLine(summary: ProductImageSummary) {
  const primaryStatus = summary.hasPrimaryImage ? "主图已设置" : "尚未设置主图";
  return `当前 ${summary.imageCount} 张图片 · ${summary.imageCount > 0 ? primaryStatus : "缺少主图"} · 默认语言 ALT ${summary.defaultAltCompleteCount}/${summary.imageCount} · 启用语言覆盖 ${summary.localizedAltCompleteCount}/${summary.localizedAltTotal}`;
}

export function ProductForm({
  product,
  categories,
  enabledCurrencies = ["USD"],
  currencyRates = { USD: 1 },
  defaultCurrency = "USD",
  cartEnabled = true,
  enabledLocales = ["en"],
  defaultLocale = "en",
  productListHref = "/admin/products",
  contactReadiness = {
    formEnabled: false,
    hasContactEmail: false,
    hasPhone: false,
    hasWhatsapp: false,
    hasWechat: false,
    hasAnyContactEntry: false
  }
}: {
  product?: ProductFormValue;
  categories: CategoryOption[];
  enabledCurrencies?: CurrencyCode[];
  currencyRates?: Partial<Record<CurrencyCode, number>>;
  defaultCurrency?: CurrencyCode;
  cartEnabled?: boolean;
  enabledLocales?: Locale[];
  defaultLocale?: Locale;
  productListHref?: string;
  contactReadiness?: ProductPublishChecklistContactReadiness;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const submitLockRef = useRef(false);
  const publishValidationPassedRef = useRef(false);
  const saveStateRef = useRef<ProductSaveState>(initialProductSaveState);
  const activeRequestIdRef = useRef<string | null>(null);
  const slowTimerRef = useRef<number | null>(null);
  const uncertainTimerRef = useRef<number | null>(null);
  const [, startOperationTransition] = useTransition();
  const [saveState, setSaveState] = useState<ProductSaveState>(initialProductSaveState);
  const [operation, setOperation] = useState<ProductOperationState>({ status: "idle" });
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const [dismissedServerRevision, setDismissedServerRevision] = useState(0);
  const [clearedServerFields, setClearedServerFields] = useState<{ revision: number; fields: string[] }>({
    revision: 0,
    fields: []
  });
  const [currentStatus, setCurrentStatus] = useState<"DRAFT" | "ACTIVE" | "ARCHIVED">(
    product?.status === "ACTIVE" || product?.status === "ARCHIVED" ? product.status : "DRAFT"
  );
  const [currentTitle, setCurrentTitle] = useState(product?.title || "编辑产品");
  const [currentPublicSlug, setCurrentPublicSlug] = useState<string | undefined>(
    product?.translations?.[defaultLocale]?.slug || product?.translations?.en?.slug || product?.slug
  );
  const [aiDraftApplied, setAiDraftApplied] = useState(false);
  const [aiSaveRevision, setAiSaveRevision] = useState(0);
  const [readinessOpenRevision, setReadinessOpenRevision] = useState(0);
  const [toast, setToast] = useState<{ id: number; type: "success" | "error"; message: string } | null>(null);
  const { hasUnsavedChanges, setHasUnsavedChanges, confirmIfUnsaved } = useAdminUnsavedChanges();
  const rawServerErrors = saveState.revision > dismissedServerRevision && !saveState.ok ? saveState.fieldErrors ?? {} : {};
  const clearedFields = clearedServerFields.revision === saveState.revision
    ? new Set(clearedServerFields.fields)
    : new Set<string>();
  const serverErrors = Object.fromEntries(
    Object.entries(rawServerErrors).filter(([field]) => !clearedFields.has(field))
  );
  const fieldErrors = { ...serverErrors, ...clientErrors };
  const hasVisibleServerError = Object.keys(serverErrors).length > 0;

  function clearOperationTimers() {
    if (slowTimerRef.current !== null) window.clearTimeout(slowTimerRef.current);
    if (uncertainTimerRef.current !== null) window.clearTimeout(uncertainTimerRef.current);
    slowTimerRef.current = null;
    uncertainTimerRef.current = null;
  }

  function createRequestId() {
    return window.crypto?.randomUUID?.() ?? `product-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function beginOperation(intent: ProductSaveIntent) {
    const requestId = createRequestId();
    clearOperationTimers();
    submitLockRef.current = true;
    activeRequestIdRef.current = requestId;
    setOperation(beginProductOperation(intent, requestId));
    if (process.env.NODE_ENV === "development") {
      console.info(`[product-action] request=${requestId} intent=${intent} stage=request:start`);
    }
    slowTimerRef.current = window.setTimeout(() => {
      setOperation((state) => advanceProductOperation(state, requestId, "slow"));
    }, 18_000);
    uncertainTimerRef.current = window.setTimeout(() => {
      setOperation((state) => advanceProductOperation(state, requestId, "uncertain"));
      if (process.env.NODE_ENV === "development") {
        console.warn(`[product-action] request=${requestId} intent=${intent} stage=state:uncertain`);
      }
    }, 50_000);
    return requestId;
  }

  function finishOperation(requestId: string, ok: boolean, message: string) {
    if (activeRequestIdRef.current !== requestId) return false;
    clearOperationTimers();
    submitLockRef.current = false;
    activeRequestIdRef.current = null;
    setOperation((state) => completeProductOperation(state, { requestId, ok, message }));
    if (process.env.NODE_ENV === "development") {
      console.info(`[product-action] request=${requestId} stage=${ok ? "state:success" : "state:error"}`);
    }
    return true;
  }

  function markOperationUncertain(requestId: string) {
    if (activeRequestIdRef.current !== requestId) return false;
    clearOperationTimers();
    setOperation((state) => advanceProductOperation(state, requestId, "uncertain"));
    return true;
  }

  useEffect(() => () => {
    if (slowTimerRef.current !== null) window.clearTimeout(slowTimerRef.current);
    if (uncertainTimerRef.current !== null) window.clearTimeout(uncertainTimerRef.current);
  }, []);

  function markDirty() {
    setOperation((state) => state.status === "success" || state.status === "error" ? { status: "idle" } : state);
    setHasUnsavedChanges(true);
  }

  function clearFieldError(fieldName: string) {
    setClientErrors((current) => Object.fromEntries(
      Object.entries(current).filter(([field]) => field !== fieldName)
    ));
    setClearedServerFields((current) => {
      const fields = current.revision === saveState.revision ? current.fields : [];
      return fields.includes(fieldName)
        ? { revision: saveState.revision, fields }
        : { revision: saveState.revision, fields: [...fields, fieldName] };
    });
  }

  function clearLocalizedFieldErrors() {
    const localizedFields = Object.keys(fieldErrors).filter((field) => field === "title" || field.startsWith("translation_"));
    setClientErrors((current) => Object.fromEntries(
      Object.entries(current).filter(([field]) => !localizedFields.includes(field))
    ));
    setClearedServerFields((current) => {
      const fields = current.revision === saveState.revision ? current.fields : [];
      return { revision: saveState.revision, fields: Array.from(new Set([...fields, ...localizedFields])) };
    });
  }

  function focusFirstProductError(errors: Record<string, string>) {
    const fieldName = firstProductSaveErrorField(errors);
    if (!fieldName) return;
    if (fieldName === "title" || fieldName.startsWith("translation_")) {
      window.location.hash = "content";
    }
    window.setTimeout(() => {
      const field = formRef.current?.elements.namedItem(fieldName);
      if (field instanceof HTMLElement) {
        const section = field.closest("details");
        if (section instanceof HTMLDetailsElement) section.open = true;
        field.scrollIntoView({ behavior: "smooth", block: "center" });
        field.focus({ preventScroll: true });
      }
    }, fieldName === "title" || fieldName.startsWith("translation_") ? 120 : 0);
  }

  function validateCurrentForm() {
    const form = formRef.current;
    if (!form) return false;
    const errors = validateProductSaveForm(new FormData(form), {
      requireProductId: true,
      enabledCurrencies,
      rates: currencyRates,
      validCategoryIds: new Set(categories.map((category) => category.id))
    });
    setClientErrors(errors);
    if (Object.keys(errors).length > 0) {
      setHasUnsavedChanges(true);
      setToast({ id: Date.now(), type: "error", message: "保存失败，请检查标红字段。" });
      focusFirstProductError(errors);
      return false;
    }
    return true;
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    if (event.defaultPrevented) {
      publishValidationPassedRef.current = false;
      return;
    }
    event.preventDefault();
    if (submitLockRef.current) {
      return;
    }
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const intent = submitter instanceof HTMLButtonElement
      ? (submitter.value as ProductSaveIntent)
      : "save";
    const alreadyValidated = publishValidationPassedRef.current;
    publishValidationPassedRef.current = false;
    if (!alreadyValidated && !validateCurrentForm()) {
      return;
    }

    const formData = new FormData(event.currentTarget);
    const requestId = beginOperation(intent || "save");
    const appliedAiDraft = aiDraftApplied;
    formData.set("intent", intent || "save");
    formData.set("requestId", requestId);
    startOperationTransition(async () => {
      try {
        const result = await saveProduct(saveStateRef.current, formData);
        if (process.env.NODE_ENV === "development") {
          console.info(`[product-action] request=${requestId} intent=${intent} stage=response:received`);
        }
        if (result.requestId !== requestId) {
          if (!finishOperation(requestId, false, "服务器响应标识不匹配。")) return;
          setHasUnsavedChanges(true);
          setToast({ id: Date.now(), type: "error", message: `服务器响应无法确认，请重新加载检查。（请求 ID：${requestId}）` });
          return;
        }
        if (!finishOperation(requestId, result.ok, result.formError || result.message || "产品操作已完成。")) return;
        saveStateRef.current = result;
        setSaveState(result);
        if (!result.ok) {
          setClearedServerFields({ revision: result.revision, fields: [] });
          setHasUnsavedChanges(true);
          setToast({
            id: Date.now(),
            type: "error",
            message: `${result.formError || "保存失败，请检查标红字段。"}（请求 ID：${requestId}）`
          });
          focusFirstProductError(result.fieldErrors ?? {});
          return;
        }

        setClientErrors({});
        setDismissedServerRevision(result.revision);
        setClearedServerFields({ revision: result.revision, fields: [] });
        setHasUnsavedChanges(false);
        if (result.productStatus) setCurrentStatus(result.productStatus);
        if (result.productTitle) setCurrentTitle(result.productTitle);
        const savedSlug = result.localizedSlugs?.[defaultLocale] || result.localizedSlugs?.en;
        if (savedSlug) setCurrentPublicSlug(savedSlug);
        if (appliedAiDraft) setAiSaveRevision((value) => value + 1);
        setAiDraftApplied(false);
        setToast({ id: Date.now(), type: "success", message: result.message || "产品已保存。" });
      } catch {
        if (!finishOperation(requestId, false, "产品保存请求失败。")) return;
        setHasUnsavedChanges(true);
        setToast({ id: Date.now(), type: "error", message: `产品保存请求失败，请稍后重试。（请求 ID：${requestId}）` });
      }
    });
  }

  function runStatusChange(intent: ProductStatusIntent) {
    if (!product?.id || submitLockRef.current) return;
    const expectedCurrentStatus = currentStatus;
    const requestId = beginOperation(intent);
    const formData = new FormData();
    formData.set("productId", product.id);
    formData.set("intent", intent);
    formData.set("expectedCurrentStatus", expectedCurrentStatus);
    formData.set("requestId", requestId);
    startOperationTransition(async () => {
      try {
        const result = await changeProductStatus(formData);
        if (process.env.NODE_ENV === "development") {
          console.info(`[product-action] request=${requestId} intent=${intent} stage=response:received`);
        }
        if (result.requestId !== requestId) {
          if (!finishOperation(requestId, false, "服务器响应标识不匹配。")) return;
          setToast({ id: Date.now(), type: "error", message: `状态操作结果无法确认，请重新加载检查。（请求 ID：${requestId}）` });
          return;
        }
        if (result.uncertain) {
          if (!markOperationUncertain(requestId)) return;
          setToast({ id: Date.now(), type: "error", message: `${result.message}（请求 ID：${requestId}）` });
          return;
        }
        if (!finishOperation(requestId, result.ok, result.message)) return;
        if (!result.ok) {
          setToast({ id: Date.now(), type: "error", message: `${result.message}（请求 ID：${requestId}）` });
          return;
        }
        if (result.productStatus) setCurrentStatus(result.productStatus);
        setToast({ id: Date.now(), type: "success", message: result.message });
      } catch {
        if (!finishOperation(requestId, false, "产品状态请求失败。")) return;
        setToast({ id: Date.now(), type: "error", message: `产品状态请求失败，请稍后重试。（请求 ID：${requestId}）` });
      }
    });
  }

  function validateBeforePublish() {
    const valid = validateCurrentForm();
    publishValidationPassedRef.current = valid;
    return valid;
  }

  function handlePublishBlocked(result: ProductPublishChecklistResult) {
    setReadinessOpenRevision((revision) => revision + 1);
    setToast({
      id: Date.now(),
      type: "error",
      message: `发现 ${result.summary.blockers} 个发布阻塞项，已展开发布就绪检查。`
    });
  }

  const localizedValues = Object.fromEntries((["en", "zh", "es", "fr", "ru", "ar"] as Locale[]).map((locale) => {
    const translation = product?.translations?.[locale];
    return [locale, {
      name: locale === "en" ? product?.title ?? translation?.name ?? "" : translation?.name ?? "",
      shortDescription: locale === "en" ? product?.shortDescription ?? translation?.shortDescription ?? "" : translation?.shortDescription ?? "",
      description: locale === "en" ? product?.description ?? translation?.description ?? "" : translation?.description ?? "",
      slug: translation?.slug ?? (locale === "en" ? product?.slug ?? "" : ""),
      seoTitle: translation?.seoTitle ?? (locale === "en" ? product?.seoTitle ?? "" : ""),
      metaDescription: translation?.metaDescription ?? (locale === "en" ? product?.seoDescription ?? "" : ""),
      focusKeyword: translation?.focusKeyword ?? (locale === "en" ? product?.seoFocusKeyword ?? "" : ""),
      seoTags: translation?.seoTags ?? (locale === "en" ? product?.seoTags ?? "" : "")
    }];
  })) as Record<Locale, { name: string; shortDescription: string; description: string; slug: string; seoTitle: string; metaDescription: string; focusKeyword: string; seoTags: string }>;
  const detailSections = product?.detailSections ?? defaultProductDetailSections;
  const statusCopy = {
    DRAFT: {
      label: "草稿",
      badgeClass: "border-slate-200 bg-slate-50 text-slate-700",
      description: "草稿仅后台可见，客户暂时无法访问。"
    },
    ACTIVE: {
      label: "已上架",
      badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
      description: "产品已公开，保存修改后会影响前台展示。"
    },
    ARCHIVED: {
      label: "封存",
      badgeClass: "border-slate-300 bg-slate-100 text-slate-700",
      description: "产品已封存，不再作为正常销售产品展示。"
    }
  }[currentStatus];
  const publishInputOptions: ProductPublishFormInputOptions = {
    productId: product?.id,
    initialProduct: {
      isDeleted: product?.isDeleted,
      status: currentStatus,
      productType: product?.productType,
      title: product?.title,
      slug: product?.slug,
      categoryId: product?.categoryId,
      shortDescription: product?.shortDescription,
      description: product?.description,
      seoTitle: product?.seoTitle,
      seoDescription: product?.seoDescription,
      seoFocusKeyword: product?.seoFocusKeyword,
      seoTags: product?.seoTags,
      basePrice: product?.basePrice,
      currency: product?.currency ?? defaultCurrency,
      trackInventory: product?.trackInventory,
      stockQuantity: product?.stockQuantity,
      allowBackorder: product?.allowBackorder,
      imageUrl: product?.imageUrl,
      translations: product?.translations
    },
    images: product?.images ?? [],
    media: product?.media ?? [],
    initialDetailSections: detailSections,
    cartEnabled,
    enabledCurrencies,
    enabledLocales,
    defaultLocale,
    contactReadiness
  };
  const initialChecklist = buildProductPublishChecklist(buildInitialProductPublishChecklistInput(publishInputOptions));
  const publicHref = currentPublicSlug ? localePathFor(`/products/${currentPublicSlug}`, defaultLocale) : undefined;
  const imageSummary = summarizeProductImages(product?.images ?? [], enabledLocales, defaultLocale);
  const issueTargetIds = new Set(
    initialChecklist.groups
      .flatMap((group) => group.items)
      .filter((item) => (item.status === "failed" || item.status === "warning") && item.severity !== "info" && item.targetId)
      .map((item) => item.targetId as string)
  );
  const sectionOpen = (id: string, defaultOpen: boolean) => defaultOpen || issueTargetIds.has(id);
  const sectionNavItems = [
    ["basic", "基础信息"],
    ["content", "产品内容"],
    ["images", "产品图片"],
    ["pricing", "价格设置"],
    ["inventory", "库存设置"],
    ["seo-audit", "SEO 质量检查"],
    ["conversion", "产品详情与询盘转化"],
    ["media", "视频与附件"]
  ];
  const pendingLabel: Record<ProductSaveIntent, string> = {
    create: "正在创建…",
    save: "正在保存…",
    publish: "正在发布…",
    unpublish: "正在下架…",
    restore: "正在恢复…",
    archive: "正在封存…"
  };
  const operationPending = isProductOperationActivelyPending(operation);
  const operationLocked = isProductOperationLocked(operation);
  const operationIntent = operation.status === "idle" ? "save" : operation.intent;
  const saveStatus = operation.status === "pending"
    ? pendingLabel[operation.intent]
    : operation.status === "slow"
      ? "操作时间较长，服务器仍在处理中。请不要重复提交。"
      : operation.status === "uncertain"
        ? `操作结果待确认（请求 ID：${operation.requestId}）`
        : operation.status === "error"
          ? operation.message
          : hasVisibleServerError
      ? "保存失败，请检查标红字段"
      : aiDraftApplied && hasUnsavedChanges
        ? "AI 草稿已应用，尚未保存"
        : hasUnsavedChanges
          ? "有未保存修改"
          : "所有修改已保存";
  const saveStatusClass = operation.status === "uncertain"
    ? "border-amber-300 bg-amber-50 text-amber-900"
    : operation.status === "pending" || operation.status === "slow"
      ? operation.status === "slow"
        ? "border-amber-200 bg-amber-50 text-amber-900"
        : "border-blue-200 bg-blue-50 text-blue-800"
    : operation.status === "error"
      ? "border-red-200 bg-red-50 text-red-800"
    : hasVisibleServerError
      ? "border-red-200 bg-red-50 text-red-800"
      : hasUnsavedChanges
        ? "border-amber-200 bg-amber-50 text-amber-800"
        : "border-emerald-200 bg-emerald-50 text-emerald-800";

  return (
    <div className="space-y-8">
      {toast ? <AdminToast key={toast.id} type={toast.type} message={toast.message} /> : null}
      <div className="sticky top-0 z-30 -mx-5 bg-background px-5 pb-3 pt-3 md:-mx-8 md:px-8">
        <header className="relative rounded-lg border bg-background p-4 shadow-md">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="min-w-0 break-words text-xl font-semibold">{currentTitle}</h1>
                <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${statusCopy.badgeClass}`}>
                  {statusCopy.label}
                </span>
              </div>
              <div className={`mt-2 inline-flex rounded-md border px-2.5 py-1 text-xs font-medium ${saveStatusClass}`} role={operation.status === "error" || operation.status === "uncertain" || hasVisibleServerError ? "alert" : "status"} aria-live="polite">
                {saveStatus}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{statusCopy.description}</p>
              {operation.status === "uncertain" ? (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                  {product?.id ? (
                    <a
                      href={`/admin/products/${product.id}/edit`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-primary underline-offset-4 hover:underline"
                    >
                      在新标签页检查当前产品
                    </a>
                  ) : null}
                  <button
                    type="button"
                    className="font-medium text-primary underline-offset-4 hover:underline"
                    onClick={() => {
                      if (confirmIfUnsaved()) window.location.reload();
                    }}
                  >
                    重新加载检查
                  </button>
                </div>
              ) : null}
            </div>
            <ProductPublishFlowGuard
              {...publishInputOptions}
              currentStatus={currentStatus}
              publicHref={currentStatus === "ACTIVE" ? publicHref : undefined}
              productListHref={productListHref}
              pending={operationPending}
              disabled={operationLocked}
              pendingIntent={operationIntent}
              hasUnsavedChanges={hasUnsavedChanges}
              validateBeforePublish={validateBeforePublish}
              onStatusChange={runStatusChange}
              onPublishBlocked={handlePublishBlocked}
            />
          </div>
          <nav className="mt-4 flex gap-2 overflow-x-auto pb-1 text-sm" aria-label="产品表单区块导航">
            {sectionNavItems.map(([id, label]) => (
              <a key={id} href={`#${id}`} className="whitespace-nowrap rounded-full border px-3 py-1.5 text-muted-foreground hover:border-primary hover:text-primary">
                {label}
              </a>
            ))}
          </nav>
        </header>
      </div>

      <section className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(280px,2fr)]" aria-label="产品发布与内容质量概览">
        <ProductPublishChecklistPanel
          {...publishInputOptions}
          openRequestRevision={readinessOpenRevision}
        />
        <ProductSeoAuditCard {...publishInputOptions} variant="summary" />
      </section>

      <form
        ref={formRef}
        id="product-form"
        onSubmit={handleSubmit}
        onChange={(event) => {
          markDirty();
          const target = event.target;
          if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) {
            if (target.name) clearFieldError(target.name);
          }
        }}
        noValidate
        className="space-y-8"
      >
        {product?.id ? <input type="hidden" name="id" value={product.id} /> : null}
        <input type="hidden" name="status" value={currentStatus} />
        <ProductEditSection
          id="basic"
          title="基础信息"
          description="设置产品类型、分类、状态等基础资料；各语言 Slug 在产品内容区域维护。"
          defaultOpen={sectionOpen("basic", true)}
        >
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="space-y-2 text-sm">
              <span className="font-medium">产品类型 *</span>
              <select name="productType" defaultValue={product?.productType ?? "PHYSICAL"} aria-invalid={Boolean(fieldErrors.productType)} aria-describedby={fieldErrors.productType ? "product-type-error" : undefined} className={`h-10 w-full rounded-md border bg-background px-3 ${fieldErrors.productType ? "border-destructive ring-1 ring-destructive" : ""}`}>
                <option value="PHYSICAL">实体产品</option>
                <option value="DIGITAL">数字产品</option>
                <option value="SERVICE">服务产品</option>
              </select>
              {fieldErrors.productType ? <span id="product-type-error" className="block text-xs text-destructive">{fieldErrors.productType}</span> : null}
              <span className="block text-xs text-muted-foreground">
                产品类型会推荐对应详情模板。数字产品关注交付，服务产品关注预约，实体产品关注库存和发货。
              </span>
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">分类</span>
              <select name="categoryId" defaultValue={product?.categoryId ?? ""} aria-invalid={Boolean(fieldErrors.categoryId)} aria-describedby={fieldErrors.categoryId ? "product-category-error" : undefined} className={`h-10 w-full rounded-md border bg-background px-3 ${fieldErrors.categoryId ? "border-destructive ring-1 ring-destructive" : ""}`}>
                <option value="">未分类</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name || category.slug}
                  </option>
                ))}
              </select>
              {fieldErrors.categoryId ? <span id="product-category-error" className="block text-xs text-destructive">{fieldErrors.categoryId}</span> : null}
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">排序 sortOrder</span>
              <input name="sortOrder" type="number" defaultValue={product?.sortOrder ?? 0} className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
          </div>
        </ProductEditSection>

        <ProductContentEditor
          initialProductType={product?.productType ?? "PHYSICAL"}
          values={localizedValues}
          defaultOpen={sectionOpen("content", true) || Object.keys(fieldErrors).some((field) => field === "title" || field.startsWith("translation_"))}
          fieldErrors={fieldErrors}
          saveRevision={aiSaveRevision}
          onDirty={markDirty}
          onFieldChange={clearFieldError}
          onAiApplied={() => {
            clearLocalizedFieldErrors();
            setAiDraftApplied(true);
            markDirty();
            requestAnimationFrame(() => window.dispatchEvent(new Event(PRODUCT_FORM_VALUES_CHANGED_EVENT)));
          }}
        />

        <ProductImageEntryCard summary={imageSummary} />

        <input type="hidden" name="currency" value="USD" />
        <ProductEditSection
          id="pricing"
          title="价格设置"
          description="设置产品价格、货币和基础销售价格。"
          defaultOpen={sectionOpen("pricing", true)}
        >
          <ProductPricingFields basePrice={product?.basePrice ?? "0.00"} enabledCurrencies={enabledCurrencies} priceOverrides={product?.priceOverrides} rates={currencyRates} initialEntryCurrency={typeof product?.priceOverrides?.CNY === "bigint" ? "CNY" : product?.id ? "USD" : defaultCurrency} embedded fieldErrors={fieldErrors} />
        </ProductEditSection>

        <ProductEditSection
          id="inventory"
          title="库存设置"
          description="设置库存数量、是否跟踪库存、缺货时是否允许继续销售。"
          defaultOpen={sectionOpen("inventory", true)}
        >
          <p className="text-sm text-muted-foreground">
            启用库存追踪后，系统会在加入购物车、下单和支付确认时校验库存。不允许缺货下单时，库存不足的商品不能购买。
          </p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="flex items-center gap-3 rounded-md border bg-background p-3 text-sm">
              <input
                name="trackInventory"
                type="checkbox"
                defaultChecked={product?.trackInventory ?? true}
                className="h-4 w-4"
              />
              <span>
                <span className="block font-medium">追踪库存</span>
                <span className="text-xs text-muted-foreground">虚拟商品和服务商品可按需要关闭。</span>
              </span>
            </label>
            <label className="flex items-center gap-3 rounded-md border bg-background p-3 text-sm">
              <input
                name="isPinned"
                type="checkbox"
                defaultChecked={product?.isPinned ?? false}
                className="h-4 w-4"
              />
              <span>
                <span className="block font-medium">置顶产品</span>
                <span className="text-xs text-muted-foreground">置顶产品会在前台产品列表和分类列表中优先显示。</span>
              </span>
            </label>
            <label className="flex items-center gap-3 rounded-md border bg-background p-3 text-sm">
              <input
                name="allowBackorder"
                type="checkbox"
                defaultChecked={product?.allowBackorder ?? false}
                className="h-4 w-4"
              />
              <span>
                <span className="block font-medium">允许缺货下单</span>
                <span className="text-xs text-muted-foreground">开启后库存不足仍可购买。</span>
              </span>
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">库存数量</span>
              <input
                name="stockQuantity"
                type="number"
                min="0"
                defaultValue={product?.stockQuantity ?? 0}
                aria-invalid={Boolean(fieldErrors.stockQuantity)}
                aria-describedby={fieldErrors.stockQuantity ? "product-stock-error" : undefined}
                className={`h-10 w-full rounded-md border bg-background px-3 ${fieldErrors.stockQuantity ? "border-destructive ring-1 ring-destructive" : ""}`}
              />
              {fieldErrors.stockQuantity ? <span id="product-stock-error" className="block text-xs text-destructive">{fieldErrors.stockQuantity}</span> : null}
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">低库存阈值</span>
              <input
                name="lowStockThreshold"
                type="number"
                min="0"
                defaultValue={product?.lowStockThreshold ?? 5}
                aria-invalid={Boolean(fieldErrors.lowStockThreshold)}
                aria-describedby={fieldErrors.lowStockThreshold ? "product-low-stock-error" : undefined}
                className={`h-10 w-full rounded-md border bg-background px-3 ${fieldErrors.lowStockThreshold ? "border-destructive ring-1 ring-destructive" : ""}`}
              />
              {fieldErrors.lowStockThreshold ? <span id="product-low-stock-error" className="block text-xs text-destructive">{fieldErrors.lowStockThreshold}</span> : null}
            </label>
          </div>
        </ProductEditSection>

        <div id="seo-audit" className="scroll-mt-72 xl:scroll-mt-52">
          <ProductSeoAuditCard {...publishInputOptions} variant="full" />
        </div>

        <ProductEditSection
          id="conversion"
          title="产品详情与询盘转化"
          description="补充产品亮点、规格参数、应用场景、FAQ 和询盘按钮，帮助客户理解产品并提交询盘。"
          defaultOpen={sectionOpen("conversion", false)}
        >
          <ProductDetailSectionsFields sections={detailSections} />
        </ProductEditSection>

        <ProductEditSection
          id="media"
          title="视频与附件"
          description="添加公开展示的视频、资料下载或产品附件。"
          defaultOpen={sectionOpen("media", false)}
        >
          <ProductMediaFields existingImageUrl={product?.imageUrl} onDirty={markDirty} />
        </ProductEditSection>

      </form>

      <ProductEditSection
        id="images"
        title="产品图片"
        description="图片上传、设为主图、排序和删除会独立立即保存，不受主产品保存按钮影响。此区域保持在主产品表单外，避免嵌套 form。"
        defaultOpen={sectionOpen("images", true)}
      >
        <ProductImagesManager product={product} summary={imageSummary} enabledLocales={enabledLocales} defaultLocale={defaultLocale} />
      </ProductEditSection>
    </div>
  );
}

function ProductImageEntryCard({ summary }: { summary: ProductImageSummary }) {
  return (
    <div className="rounded-md border border-dashed bg-card p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">产品图片</h2>
          <p className="mt-1 text-sm text-muted-foreground">{imageSummaryLine(summary)}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            图片上传、设主图、排序和删除是独立操作，会立即保存；点击下方入口管理图片，不会提交当前产品表单。
          </p>
        </div>
        <a
          href="#images"
          className="inline-flex h-10 items-center justify-center rounded-md border px-4 text-sm font-medium hover:bg-muted"
        >
          管理产品图片
        </a>
      </div>
    </div>
  );
}

function ProductImageStatusGrid({ summary }: { summary: ProductImageSummary }) {
  const items = [
    { label: "图片数量", value: `${summary.imageCount} 张`, tone: "slate" },
    { label: "主图状态", value: summary.hasPrimaryImage ? "主图已设置" : "缺少主图", tone: summary.hasPrimaryImage ? "green" : "red" },
    {
      label: "默认语言 ALT",
      value: summary.imageCount === 0 ? "暂无图片" : `${summary.defaultAltCompleteCount} / ${summary.imageCount}`,
      tone: summary.imageCount === 0 ? "slate" : summary.missingAltCount > 0 ? "amber" : "green"
    },
    {
      label: "启用语言覆盖",
      value: summary.imageCount === 0 ? "暂无图片" : `${summary.localizedAltCompleteCount} / ${summary.localizedAltTotal}`,
      tone: summary.imageCount === 0 ? "slate" : summary.missingMetadataCount > 0 ? "amber" : "green"
    }
  ];

  const toneClass = {
    slate: "border-slate-200 bg-slate-50 text-slate-800",
    green: "border-emerald-200 bg-emerald-50 text-emerald-800",
    amber: "border-amber-200 bg-amber-50 text-amber-800",
    red: "border-red-200 bg-red-50 text-red-800"
  };

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className={`rounded-md border p-3 text-sm ${toneClass[item.tone as keyof typeof toneClass]}`}>
          <span className="block text-xs font-medium opacity-80">{item.label}</span>
          <strong className="mt-1 block">{item.value}</strong>
        </div>
      ))}
    </div>
  );
}

function ProductImageIssueAlerts({ summary }: { summary: ProductImageSummary }) {
  if (!summary.hasImageSeoIssues) {
    return (
      <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
        图片基础信息较完整。
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {!summary.hasPrimaryImage ? (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          缺少主图：建议至少上传 1 张清晰产品主图，并设为主图。
        </div>
      ) : null}
      {summary.missingAltCount > 0 ? (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          默认语言有 {summary.missingAltCount} 张图片尚未填写本地化 ALT；旧版 ALT 仍可作为前台 fallback。
        </div>
      ) : null}
      {summary.missingMetadataCount > 0 ? (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          部分图片仍缺少全局文件名建议或旧版图片说明；请优先完善上方启用语言覆盖。
        </div>
      ) : null}
    </div>
  );
}

function ProductImageSaveSemantics() {
  return (
    <div className="rounded-md border bg-muted/20 p-3 text-sm text-muted-foreground">
      <p className="font-medium text-foreground">保存说明</p>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>图片上传、删除、设为主图和排序会立即保存，并刷新当前产品图片列表。</li>
        <li>每张图片可按启用语言独立保存 ALT、Title、Caption 与 Description，不提交产品主表单。</li>
        <li>产品图片本地化内容优先于媒体库通用内容；旧版全局信息继续作为前台 fallback。</li>
        <li>顶部固定操作栏用于保存产品标题、内容、价格、库存、SEO、询盘设置等主产品字段。</li>
      </ul>
    </div>
  );
}

function ProductImagesManager({ product, summary, enabledLocales, defaultLocale }: { product?: ProductFormValue; summary: ProductImageSummary; enabledLocales: Locale[]; defaultLocale: Locale }) {
  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm text-muted-foreground">
          新增产品请先保存基础信息，进入编辑页后再逐张上传图片。复制 Markdown 后可贴到详情描述中插入图片。
        </p>
        <p className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          建议为产品图片补齐 Recommended File Name、Alternative Text (ALT)、Title、Caption、Description。前台图片 ALT 会优先使用 ALT，缺失时 fallback 到产品标题。
        </p>
      </div>
      <ProductImageStatusGrid summary={summary} />
      <ProductImageIssueAlerts summary={summary} />
      <ProductImageSaveSemantics />
      {product?.id ? (
        <ProductImageUploadForm productId={product.id} />
      ) : (
        <p className="rounded-md border bg-muted/30 p-3 text-sm text-muted-foreground">
          保存产品后可上传图片。
        </p>
      )}
      {product?.images?.length || product?.media?.length ? (
        <div className="space-y-3">
          <h3 className="text-sm font-medium">已上传文件</h3>
          <div className="space-y-2">
            {product.images?.map((image, index) => (
              <div key={image.id} className="space-y-2 rounded-lg border bg-card p-2">
                <MediaDeleteRow
                  productId={product.id ?? ""}
                  mediaId={image.id}
                  kind="image"
                  label={image.fileName || image.url.split("/").pop() || image.url}
                  previewUrl={image.url}
                  altText={image.alt ?? ""}
                  caption={image.caption ?? ""}
                  titleText={image.title ?? ""}
                  description={image.description ?? ""}
                  recommendedFileName={image.recommendedFileName ?? ""}
                  isPrimary={image.isPrimary}
                  imageCount={product.images?.length ?? 0}
                  imageIndex={index}
                  source={image.source}
                />
                <details className="rounded-md border bg-muted/10">
                  <summary className="cursor-pointer px-3 py-2 text-sm font-medium">
                    编辑多语言 SEO · ALT {enabledLocales.filter((locale) => Boolean(mediaSeoEntryForLocale(image.localizedSeo, locale).alt)).length} / {enabledLocales.length} · 完整 {enabledLocales.filter((locale) => mediaSeoLocaleStatus(image.localizedSeo, locale) === "complete").length} / {enabledLocales.length}
                  </summary>
                  <div className="border-t p-2">
                    <LocalizedMediaSeoEditor
                      id={image.id}
                      productId={product.id ?? ""}
                      source="productImage"
                      initialLocalizedSeo={image.localizedSeo ?? {}}
                      fallbackLocalizedSeo={image.libraryLocalizedSeo}
                      legacyValues={{ alt: image.alt ?? "", title: image.title ?? "", caption: image.caption ?? "", description: image.description ?? "" }}
                      recommendedFileName={image.recommendedFileName ?? ""}
                      enabledLocales={enabledLocales}
                      defaultLocale={defaultLocale}
                      compact
                    />
                  </div>
                </details>
              </div>
            ))}
            {product.media?.map((item) => (
              <MediaDeleteRow
                key={item.id}
                productId={product.id ?? ""}
                mediaId={item.id}
                kind={item.kind}
                label={`${item.kind === "video" ? "影片" : "附件"}：${item.fileName}${item.contentType ? ` (${item.contentType})` : ""}`}
                previewUrl={item.url}
                source={item.source}
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ProductDetailSectionsFields({ sections }: { sections: ProductDetailSections }) {
  const highlights = Array.from({ length: 8 }, (_, index) => sections.highlights[index] ?? { text: "", enabled: true });
  const specifications = Array.from({ length: 20 }, (_, index) => sections.specifications[index] ?? { name: "", value: "", enabled: true });
  const applications = Array.from({ length: 8 }, (_, index) => sections.applications[index] ?? { text: "", enabled: true });
  const faqs = Array.from({ length: 10 }, (_, index) => sections.faqs[index] ?? { question: "", answer: "", enabled: true });

  return (
    <div data-legacy-id="b2b-sections" className="space-y-6">
      <details className="rounded-md border bg-background" open>
        <summary className="cursor-pointer px-4 py-3 font-medium">产品亮点 Highlights（最多 8 条）</summary>
        <div className="space-y-3 border-t p-4">
          {highlights.map((item, index) => (
            <div key={`highlight-${index}`} className="grid gap-2 md:grid-cols-[auto_minmax(0,1fr)] md:items-center">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name={`highlight_${index}_enabled`} defaultChecked={item.enabled} className="h-4 w-4" />
                启用
              </label>
              <input name={`highlight_${index}_text`} defaultValue={item.text} className="h-10 w-full rounded-md border bg-background px-3" placeholder={`Highlight ${index + 1}`} />
            </div>
          ))}
        </div>
      </details>

      <details className="rounded-md border bg-background">
        <summary className="cursor-pointer px-4 py-3 font-medium">规格参数 Specifications（最多 20 行）</summary>
        <div className="space-y-3 border-t p-4">
          <p className="text-sm text-muted-foreground">
            规格参数用于展示材质、尺寸、颜色、MOQ、包装、认证等采购关心的信息。
          </p>
          {specifications.map((item, index) => (
            <div key={`specification-${index}`} className="grid gap-2 md:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] md:items-center">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name={`specification_${index}_enabled`} defaultChecked={item.enabled} className="h-4 w-4" />
                启用
              </label>
              <input name={`specification_${index}_name`} defaultValue={item.name} className="h-10 w-full rounded-md border bg-background px-3" placeholder="Material / Size / MOQ" />
              <input name={`specification_${index}_value`} defaultValue={item.value} className="h-10 w-full rounded-md border bg-background px-3" placeholder="Silicone rubber / Custom / 100 pcs" />
            </div>
          ))}
        </div>
      </details>

      <details className="rounded-md border bg-background">
        <summary className="cursor-pointer px-4 py-3 font-medium">应用场景 Applications（最多 8 条）</summary>
        <div className="space-y-3 border-t p-4">
          <p className="text-sm text-muted-foreground">
            应用场景用于说明产品适合哪些行业、用途、客户类型或使用环境。
          </p>
          {applications.map((item, index) => (
            <div key={`application-${index}`} className="grid gap-2 md:grid-cols-[auto_minmax(0,1fr)] md:items-center">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name={`application_${index}_enabled`} defaultChecked={item.enabled} className="h-4 w-4" />
                启用
              </label>
              <input name={`application_${index}_text`} defaultValue={item.text} className="h-10 w-full rounded-md border bg-background px-3" placeholder={`Application ${index + 1}`} />
            </div>
          ))}
        </div>
      </details>

      <details className="rounded-md border bg-background">
        <summary className="cursor-pointer px-4 py-3 font-medium">产品 FAQ（最多 10 条）</summary>
        <div className="space-y-4 border-t p-4">
          {faqs.map((item, index) => (
            <div key={`faq-${index}`} className="space-y-2 rounded-md border bg-muted/20 p-3">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name={`faq_${index}_enabled`} defaultChecked={item.enabled} className="h-4 w-4" />
                启用 FAQ {index + 1}
              </label>
              <input name={`faq_${index}_question`} defaultValue={item.question} className="h-10 w-full rounded-md border bg-background px-3" placeholder="Question" />
              <textarea name={`faq_${index}_answer`} defaultValue={item.answer} rows={3} className="w-full rounded-md border bg-background px-3 py-2" placeholder="Answer" />
            </div>
          ))}
        </div>
      </details>

      <details className="rounded-md border bg-background" open>
        <summary className="cursor-pointer px-4 py-3 font-medium">询盘按钮 / Request a Quote 区块</summary>
        <div className="grid gap-4 border-t p-4 md:grid-cols-2">
          <p className="text-sm text-muted-foreground md:col-span-2">
            询盘按钮用于引导客户获取报价、咨询定制、联系销售或提交采购需求。
          </p>
          <label className="flex items-center gap-3 rounded-md border bg-muted/20 p-3 text-sm md:col-span-2">
            <input type="checkbox" name="inquiryEnabled" defaultChecked={sections.inquiry.enabled} className="h-4 w-4" />
            <span>
              <span className="block font-medium">启用询盘按钮</span>
              <span className="text-xs text-muted-foreground">购物车关闭时会更突出显示；购物车开启时作为轻量联系入口。</span>
            </span>
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">CTA Title</span>
            <input name="inquiryTitle" defaultValue={sections.inquiry.title} className="h-10 w-full rounded-md border bg-background px-3" />
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">Button Text</span>
            <input name="inquiryButtonText" defaultValue={sections.inquiry.buttonText} className="h-10 w-full rounded-md border bg-background px-3" />
          </label>
          <label className="space-y-2 text-sm md:col-span-2">
            <span className="font-medium">CTA Description</span>
            <textarea name="inquiryDescription" defaultValue={sections.inquiry.description} rows={3} className="w-full rounded-md border bg-background px-3 py-2" />
          </label>
          <label className="space-y-2 text-sm md:col-span-2">
            <span className="font-medium">Button Link</span>
            <input name="inquiryButtonLink" defaultValue={sections.inquiry.buttonLink} className="h-10 w-full rounded-md border bg-background px-3" placeholder="/contact-us" />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="inquiryShowContactButton" defaultChecked={sections.inquiry.showContactButton} className="h-4 w-4" />
            显示 Contact Us 按钮
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="inquiryShowWhatsAppButton" defaultChecked={sections.inquiry.showWhatsAppButton} className="h-4 w-4" />
            预留 WhatsApp 按钮开关
          </label>
        </div>
      </details>
    </div>
  );
}

function escapeAttribute(value: string) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

function InlineProductMediaActionForm({
  action,
  fields,
  children,
  pendingLabel,
  disabled = false,
  variant = "default"
}: {
  action: (formData: FormData) => Promise<ProductMediaActionResult>;
  fields: Record<string, string>;
  children: ReactNode;
  pendingLabel: string;
  disabled?: boolean;
  variant?: "default" | "outline";
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [toast, setToast] = useState<{ id: number; type: "success" | "error"; message: string } | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setToast(null);
    startTransition(async () => {
      try {
        const result = await action(formData);
        setToast({ id: Date.now(), type: result.ok ? "success" : "error", message: result.message });
        if (result.ok) router.refresh();
      } catch {
        setToast({ id: Date.now(), type: "error", message: "图片操作失败，请稍后再试。" });
      }
    });
  }

  return (
    <form onSubmit={submit}>
      {toast ? <AdminToast key={toast.id} type={toast.type} message={toast.message} /> : null}
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <Button type="submit" size="sm" variant={variant} disabled={disabled || pending}>
        {pending ? pendingLabel : children}
      </Button>
    </form>
  );
}

function MediaDeleteRow({
  productId,
  mediaId,
  kind,
  label,
  previewUrl,
  altText = "",
  caption = "",
  titleText = "",
  description = "",
  recommendedFileName = "",
  isPrimary = false,
  imageCount = 0,
  imageIndex = 0,
  source
}: {
  productId: string;
  mediaId: string;
  kind: "image" | "video" | "attachment";
  label: string;
  previewUrl?: string;
  altText?: string;
  caption?: string;
  titleText?: string;
  description?: string;
  recommendedFileName?: string;
  isPrimary?: boolean;
  imageCount?: number;
  imageIndex?: number;
  source?: "mediaLibrary";
}) {
  const safeAlt = escapeAttribute(altText);
  const safeCaption = escapeAttribute(caption);
  const htmlSnippet = previewUrl
    ? `<figure>\n  <img src="${previewUrl}" alt="${safeAlt}" />${safeCaption ? `\n  <figcaption>${safeCaption}</figcaption>` : ""}\n</figure>`
    : "";
  const markdownAlt = (altText || label).replace(/[\[\]\r\n]/g, " ").trim() || "product image";
  const markdownSnippet = previewUrl && kind === "image" ? `![${markdownAlt}](${previewUrl.replace(/\(/g, "%28").replace(/\)/g, "%29")})` : "";

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-muted/30 p-3 text-sm">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {previewUrl && kind === "image" ? (
          <img
            src={previewUrl}
            alt={label}
            className="h-14 w-14 flex-none rounded-md border bg-background object-contain"
          />
        ) : previewUrl && kind === "video" ? <video src={previewUrl} controls className="h-20 w-28 flex-none rounded-md border bg-black" /> : null}
        <div className="min-w-0 space-y-1">
          <span className="flex flex-wrap items-center gap-2 break-all">
            {label}
            {isPrimary ? (
              <span className="rounded-full bg-green-50 px-2 py-0.5 text-xs font-medium text-green-700">主图</span>
            ) : null}
          </span>
          {previewUrl ? (
            <code className="block break-all rounded bg-background px-2 py-1 text-xs text-muted-foreground">
              {previewUrl}
            </code>
          ) : null}
          {kind === "image" ? (
            <dl className="grid gap-x-3 gap-y-1 text-xs text-muted-foreground sm:grid-cols-[150px_minmax(0,1fr)]">
              <dt>Recommended File Name</dt><dd className="break-words">{recommendedFileName || "未填写"}</dd>
              <dt>Alternative Text (ALT)</dt><dd className="break-words">{altText || "未填写"}</dd>
              <dt>Title</dt><dd className="break-words">{titleText || "未填写"}</dd>
              <dt>Caption</dt><dd className="break-words">{caption || "未填写"}</dd>
              <dt>Description</dt><dd className="break-words">{description || "未填写"}</dd>
            </dl>
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {previewUrl ? (
          <>
            <CopyMediaSnippetButton text={previewUrl} label="复制 URL" />
            {kind === "image" ? <><CopyMediaSnippetButton text={markdownSnippet} label="复制 Markdown" /><CopyMediaSnippetButton text={htmlSnippet} label="复制 HTML（旧内容）" /></> : null}
            {!isPrimary ? (
              <InlineProductMediaActionForm
                action={setPrimaryProductImage}
                fields={{ productId, imageId: mediaId }}
                pendingLabel="设置中..."
              >
                设为主图
              </InlineProductMediaActionForm>
            ) : null}
            {imageCount > 3 ? (
              <>
                <InlineProductMediaActionForm
                  action={moveProductImage}
                  fields={{ productId, imageId: mediaId, direction: "up" }}
                  pendingLabel="移动中..."
                  disabled={imageIndex === 0}
                >
                  上移
                </InlineProductMediaActionForm>
                <InlineProductMediaActionForm
                  action={moveProductImage}
                  fields={{ productId, imageId: mediaId, direction: "down" }}
                  pendingLabel="移动中..."
                  disabled={imageIndex >= imageCount - 1}
                >
                  下移
                </InlineProductMediaActionForm>
              </>
            ) : null}
          </>
        ) : null}
        <InlineProductMediaActionForm
          action={deleteProductMedia}
          fields={{ productId, mediaId, kind }}
          pendingLabel="清除中..."
          variant="outline"
        >
          {source === "mediaLibrary" ? "清除引用" : "删除"}
        </InlineProductMediaActionForm>
      </div>
    </div>
  );
}
