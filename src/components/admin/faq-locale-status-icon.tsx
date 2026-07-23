import { Circle, CircleAlert, CircleCheck } from "lucide-react";

export type FaqLocaleStatus = "complete" | "partial" | "empty";

const labels: Record<FaqLocaleStatus, string> = {
  complete: "已完整",
  partial: "内容不完整",
  empty: "未填写"
};

export function FaqLocaleStatusIcon({
  status,
  active = false
}: {
  status: FaqLocaleStatus;
  active?: boolean;
}) {
  const Icon = status === "complete"
    ? CircleCheck
    : status === "partial"
      ? CircleAlert
      : Circle;
  const color = active
    ? "text-primary-foreground"
    : status === "complete"
      ? "text-emerald-600 dark:text-emerald-400"
      : status === "partial"
        ? "text-destructive"
        : "text-muted-foreground";

  return (
    <>
      <Icon className={`h-4 w-4 shrink-0 ${color}`} aria-hidden="true" />
      <span className="sr-only">{labels[status]}</span>
    </>
  );
}
