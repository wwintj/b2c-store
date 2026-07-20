export const defaultSiteTimeZone = "Asia/Shanghai";
export const siteTimeZoneSettingKey = "site_time_zone";

export const siteTimeZoneOptions = [
  { value: "Asia/Shanghai", label: "中国标准时间" },
  { value: "Asia/Singapore", label: "新加坡时间" },
  { value: "Asia/Hong_Kong", label: "香港时间" },
  { value: "Asia/Taipei", label: "台北时间" },
  { value: "Asia/Tokyo", label: "东京时间" },
  { value: "Asia/Seoul", label: "首尔时间" },
  { value: "Asia/Dubai", label: "迪拜时间" },
  { value: "Asia/Kolkata", label: "印度时间" },
  { value: "Europe/London", label: "伦敦时间" },
  { value: "Europe/Berlin", label: "中欧时间" },
  { value: "America/New_York", label: "美国东部时间" },
  { value: "America/Chicago", label: "美国中部时间" },
  { value: "America/Denver", label: "美国山区时间" },
  { value: "America/Los_Angeles", label: "美国太平洋时间" },
  { value: "Australia/Sydney", label: "澳大利亚东部时间" },
  { value: "UTC", label: "协调世界时" }
] as const;

export type ZonedCalendarDate = {
  year: number;
  month: number;
  day: number;
};

export type ZonedDateTimeParts = ZonedCalendarDate & {
  hour?: number;
  minute?: number;
  second?: number;
};

export function isValidIanaTimeZone(value: string) {
  const candidate = value.trim();
  if (!candidate || candidate.length > 100) return false;

  try {
    new Intl.DateTimeFormat("en-US", { timeZone: candidate }).format(new Date(0));
    return true;
  } catch {
    return false;
  }
}

export function normalizeSiteTimeZone(value: unknown) {
  const candidate = typeof value === "string" ? value.trim() : "";
  return isValidIanaTimeZone(candidate) ? candidate : defaultSiteTimeZone;
}

export function siteTimeZoneLabel(timeZone: string) {
  const normalized = normalizeSiteTimeZone(timeZone);
  return siteTimeZoneOptions.find((option) => option.value === normalized)?.label ?? normalized;
}

function getZonedDateTimeParts(value: Date, timeZone: string) {
  const formatter = new Intl.DateTimeFormat("en-US-u-ca-gregory-nu-latn", {
    timeZone: normalizeSiteTimeZone(timeZone),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  });
  const values = Object.fromEntries(
    formatter
      .formatToParts(value)
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, Number(part.value)])
  );

  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour: values.hour,
    minute: values.minute,
    second: values.second
  };
}

export function getZonedCalendarDate(value: Date, timeZone: string): ZonedCalendarDate {
  const parts = getZonedDateTimeParts(value, timeZone);
  return { year: parts.year, month: parts.month, day: parts.day };
}

export function zonedDateTimeToUtc(parts: ZonedDateTimeParts, timeZone: string) {
  const normalizedTimeZone = normalizeSiteTimeZone(timeZone);
  const targetAsUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour ?? 0,
    parts.minute ?? 0,
    parts.second ?? 0
  );
  let guess = targetAsUtc;

  // Re-evaluate the offset at the target date so DST transitions are handled correctly.
  for (let iteration = 0; iteration < 4; iteration += 1) {
    const observed = getZonedDateTimeParts(new Date(guess), normalizedTimeZone);
    const observedAsUtc = Date.UTC(
      observed.year,
      observed.month - 1,
      observed.day,
      observed.hour,
      observed.minute,
      observed.second
    );
    const adjustment = targetAsUtc - observedAsUtc;
    guess += adjustment;
    if (adjustment === 0) break;
  }

  return new Date(guess);
}

export function addZonedCalendarDays(date: ZonedCalendarDate, days: number): ZonedCalendarDate {
  const shifted = new Date(Date.UTC(date.year, date.month - 1, date.day + days));
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate()
  };
}
