import {
  addZonedCalendarDays,
  getZonedCalendarDate,
  normalizeSiteTimeZone,
  zonedDateTimeToUtc
} from "@/lib/site-time-zone";

export type DashboardMode = "store" | "inquiry";
export type DashboardStatus = "good" | "warning" | "critical" | "info" | "skipped";
export type DashboardTaskPriority = "blocker" | "warning" | "business" | "config";
export type DashboardLaunchDisplay = "critical" | "warning" | "compact" | "unavailable";

export type DashboardTaskCandidate = {
  id: string;
  label: string;
  description: string;
  status: DashboardStatus;
  priority: DashboardTaskPriority;
  count?: number;
  href?: string;
  actionLabel?: string;
};

export type RevenueGroup = {
  currency: string;
  orderCount: number;
  total: string;
};

export type CurrencySafeRevenue =
  | { kind: "revenue"; currency: string; orderCount: number; total: string }
  | { kind: "orders"; orderCount: number; currencies: string[] };

const taskPriority: Record<DashboardTaskPriority, number> = {
  blocker: 0,
  warning: 1,
  business: 2,
  config: 3
};

export function resolveDashboardMode(cartEnabled: boolean): DashboardMode {
  return cartEnabled ? "store" : "inquiry";
}

export function getDashboardDateRange(now: Date, timeZone: string) {
  const normalizedTimeZone = normalizeSiteTimeZone(timeZone);
  const today = getZonedCalendarDate(now, normalizedTimeZone);
  const tomorrow = addZonedCalendarDays(today, 1);
  const sevenDaysAgo = addZonedCalendarDays(today, -6);

  return {
    todayStart: zonedDateTimeToUtc(today, normalizedTimeZone),
    tomorrowStart: zonedDateTimeToUtc(tomorrow, normalizedTimeZone),
    sevenDaysStart: zonedDateTimeToUtc(sevenDaysAgo, normalizedTimeZone)
  };
}

export function selectCurrencySafeRevenue(
  groups: RevenueGroup[],
  defaultCurrency: string
): CurrencySafeRevenue {
  const normalized = groups.filter((group) => group.orderCount > 0);
  const orderCount = normalized.reduce((total, group) => total + group.orderCount, 0);
  const currencies = Array.from(new Set(normalized.map((group) => group.currency))).sort();

  if (currencies.some((currency) => currency !== defaultCurrency)) {
    return { kind: "orders", orderCount, currencies };
  }

  const defaultGroup = normalized.find((group) => group.currency === defaultCurrency);
  return {
    kind: "revenue",
    currency: defaultCurrency,
    orderCount,
    total: defaultGroup?.total ?? "0"
  };
}

export function sortDashboardTasks(tasks: DashboardTaskCandidate[], limit = 8) {
  return [...tasks]
    .sort((left, right) => {
      const priorityDifference = taskPriority[left.priority] - taskPriority[right.priority];
      if (priorityDifference !== 0) return priorityDifference;
      return (right.count ?? 0) - (left.count ?? 0) || left.label.localeCompare(right.label, "zh-CN");
    })
    .slice(0, limit);
}

export function resolveLaunchDisplay(
  status: "ready" | "needs_attention" | "not_ready" | null,
  blockers = 0
): DashboardLaunchDisplay {
  if (!status) return "unavailable";
  if (status === "not_ready" || blockers > 0) return "critical";
  if (status === "needs_attention") return "warning";
  return "compact";
}

export function dashboardStatusLabel(status: DashboardStatus) {
  if (status === "good") return "正常";
  if (status === "warning") return "注意";
  if (status === "critical") return "紧急";
  if (status === "skipped") return "未启用";
  return "暂无数据";
}
