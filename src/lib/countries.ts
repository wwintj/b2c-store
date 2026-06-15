import { countryCallingCodes } from "@/lib/country-calling-codes";

export type CountryOption = {
  iso2: string;
  nameEn: string;
  nameZh: string;
  pinyin: string;
  label: string;
};

export function getCountryOptions(locale = "en"): CountryOption[] {
  const isChinese = locale.toLowerCase().startsWith("zh");

  return countryCallingCodes
    .map((country) => ({
      iso2: country.iso2,
      nameEn: country.nameEn,
      nameZh: country.nameZh,
      pinyin: country.pinyin,
      label: isChinese ? country.nameZh : country.nameEn
    }))
    .sort((left, right) => {
      if (isChinese) {
        return left.pinyin.localeCompare(right.pinyin, "en", { sensitivity: "base" });
      }

      return left.nameEn.localeCompare(right.nameEn, "en", { sensitivity: "base" });
    });
}
