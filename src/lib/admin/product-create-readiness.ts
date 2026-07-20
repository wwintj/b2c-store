import { validateProductSaveForm } from "@/lib/admin/product-save-validation";

type ProductSaveValidationOptions = Parameters<typeof validateProductSaveForm>[1];

export type ProductCreateChecklistItem = {
  key: "productType" | "title" | "translation_en_slug" | "price" | "categoryId" | "shortDescription";
  label: string;
  required: boolean;
  complete: boolean;
  status: "已完成" | "未填写" | "已填写" | "可选" | "需要检查";
};

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

export function buildProductCreateChecklist(
  formData: FormData,
  validationOptions: ProductSaveValidationOptions
): ProductCreateChecklistItem[] {
  const errors = validateProductSaveForm(formData, validationOptions);
  const categoryId = text(formData, "categoryId");
  const shortDescription = text(formData, "shortDescription");
  const requiredItem = (
    key: ProductCreateChecklistItem["key"],
    label: string,
    value: string,
    errorKeys: string[] = [key]
  ): ProductCreateChecklistItem => {
    const hasValue = Boolean(value);
    const complete = hasValue && errorKeys.every((errorKey) => !errors[errorKey]);
    return { key, label, required: true, complete, status: complete ? "已完成" : hasValue ? "需要检查" : "未填写" };
  };

  return [
    requiredItem("productType", "产品类型", text(formData, "productType")),
    requiredItem("title", "产品标题", text(formData, "title")),
    requiredItem("translation_en_slug", "English Slug", text(formData, "translation_en_slug")),
    requiredItem("price", "主价格", text(formData, "priceEntryAmount"), ["priceEntryCurrency", "priceEntryAmount"]),
    {
      key: "categoryId",
      label: "产品分类",
      required: false,
      complete: Boolean(categoryId) && !errors.categoryId,
      status: !categoryId ? "可选" : errors.categoryId ? "需要检查" : "已填写"
    },
    {
      key: "shortDescription",
      label: "简短描述",
      required: false,
      complete: Boolean(shortDescription),
      status: shortDescription ? "已填写" : "可选"
    }
  ];
}
