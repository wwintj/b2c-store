export type CountryCallingCodeOption = {
  name: string;
  code: string;
};

export const countryCallingCodes: CountryCallingCodeOption[] = [
  { name: "中國", code: "+86" },
  { name: "中國香港", code: "+852" },
  { name: "中國澳門", code: "+853" },
  { name: "中國台灣", code: "+886" },
  { name: "美國 / 加拿大", code: "+1" },
  { name: "英國", code: "+44" },
  { name: "澳大利亞", code: "+61" },
  { name: "新加坡", code: "+65" },
  { name: "馬來西亞", code: "+60" },
  { name: "日本", code: "+81" },
  { name: "韓國", code: "+82" },
  { name: "德國", code: "+49" },
  { name: "法國", code: "+33" },
  { name: "意大利", code: "+39" },
  { name: "西班牙", code: "+34" },
  { name: "俄羅斯", code: "+7" },
  { name: "阿聯酋", code: "+971" },
  { name: "沙特", code: "+966" },
  { name: "印度", code: "+91" },
  { name: "越南", code: "+84" },
  { name: "泰國", code: "+66" },
  { name: "印尼", code: "+62" },
  { name: "菲律賓", code: "+63" }
];

export function getCountryNameByCallingCode(code: string) {
  return countryCallingCodes.find((item) => item.code === code)?.name || "中國";
}

export function sanitizeDialCode(code: string) {
  const normalized = code.trim().replace(/[^\d+]/g, "");
  if (!normalized) {
    return "+86";
  }

  return normalized.startsWith("+") ? normalized : `+${normalized}`;
}

export function sanitizePhoneDigits(value: string) {
  return value.replace(/\D/g, "");
}

export function formatFullPhone({
  code,
  number
}: {
  code?: string | null;
  number?: string | null;
}) {
  const normalizedCode = code?.trim();
  const normalizedNumber = number?.trim();

  if (!normalizedCode && !normalizedNumber) {
    return "";
  }

  if (!normalizedCode) {
    return normalizedNumber || "";
  }

  if (!normalizedNumber) {
    return normalizedCode;
  }

  return `${normalizedCode} ${normalizedNumber}`;
}
