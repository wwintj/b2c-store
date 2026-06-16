"use client";

import { useFormStatus } from "react-dom";
import {
  createAdminCoupon,
  deleteAdminCoupon,
  deactivateAdminCoupon,
  updateAdminCoupon
} from "@/lib/admin/coupon-actions";

type CouponFormValue = {
  id?: string;
  code?: string;
  type?: string;
  value?: string;
  currency?: string;
  minOrderAmount?: string;
  maxDiscountAmount?: string;
  usageLimit?: string;
  perUserLimit?: string;
  startsAt?: string;
  endsAt?: string;
  isActive?: boolean;
  adminNote?: string;
};

const inputClass = "mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm";
const textareaClass = "mt-1 min-h-24 w-full rounded-md border bg-background px-3 py-2 text-sm";

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? "保存中..." : label}
    </button>
  );
}

function toDateTimeLocal(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

export function CouponForm({
  coupon,
  mode
}: {
  coupon?: CouponFormValue;
  mode: "create" | "edit";
}) {
  const action = mode === "create" ? createAdminCoupon : updateAdminCoupon;

  return (
    <form action={action} className="space-y-5 rounded-md border bg-card p-5">
      {coupon?.id ? <input type="hidden" name="id" value={coupon.id} /> : null}

      <div className="grid gap-4 md:grid-cols-2">
        <label className="text-sm font-medium">
          優惠碼 <span className="text-red-600">*</span>
          <input
            name="code"
            required
            defaultValue={coupon?.code ?? ""}
            placeholder="WELCOME10"
            className={inputClass}
            onChange={(event) => {
              event.currentTarget.value = event.currentTarget.value.trimStart().toUpperCase();
            }}
          />
        </label>
        <label className="text-sm font-medium">
          類型 <span className="text-red-600">*</span>
          <select name="type" defaultValue={coupon?.type ?? "fixed_amount"} className={inputClass}>
            <option value="fixed_amount">固定金額</option>
            <option value="percentage">百分比</option>
          </select>
        </label>
        <label className="text-sm font-medium">
          折扣值 <span className="text-red-600">*</span>
          <input
            name="value"
            type="number"
            min="0.01"
            step="0.01"
            required
            defaultValue={coupon?.value ?? ""}
            className={inputClass}
          />
        </label>
        <label className="text-sm font-medium">
          幣種
          <input name="currency" defaultValue={coupon?.currency ?? "USD"} className={inputClass} />
        </label>
        <label className="text-sm font-medium">
          最低訂單金額
          <input
            name="minOrderAmount"
            type="number"
            min="0"
            step="0.01"
            defaultValue={coupon?.minOrderAmount ?? ""}
            className={inputClass}
          />
        </label>
        <label className="text-sm font-medium">
          最大折扣金額
          <input
            name="maxDiscountAmount"
            type="number"
            min="0"
            step="0.01"
            defaultValue={coupon?.maxDiscountAmount ?? ""}
            className={inputClass}
          />
        </label>
        <label className="text-sm font-medium">
          總使用上限
          <input
            name="usageLimit"
            type="number"
            min="0"
            step="1"
            defaultValue={coupon?.usageLimit ?? ""}
            className={inputClass}
          />
        </label>
        <label className="text-sm font-medium">
          每用戶使用上限
          <input
            name="perUserLimit"
            type="number"
            min="0"
            step="1"
            defaultValue={coupon?.perUserLimit ?? ""}
            className={inputClass}
          />
        </label>
        <label className="text-sm font-medium">
          開始時間
          <input
            name="startsAt"
            type="datetime-local"
            defaultValue={toDateTimeLocal(coupon?.startsAt)}
            className={inputClass}
          />
        </label>
        <label className="text-sm font-medium">
          結束時間
          <input
            name="endsAt"
            type="datetime-local"
            defaultValue={toDateTimeLocal(coupon?.endsAt)}
            className={inputClass}
          />
        </label>
      </div>

      <label className="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          name="isActive"
          defaultChecked={coupon?.isActive ?? true}
          className="h-4 w-4"
        />
        啟用優惠碼
      </label>

      <label className="block text-sm font-medium">
        內部備註
        <textarea name="adminNote" defaultValue={coupon?.adminNote ?? ""} className={textareaClass} />
      </label>

      <div className="flex flex-wrap gap-3">
        <SubmitButton label={mode === "create" ? "新增優惠碼" : "保存優惠碼"} />
      </div>
    </form>
  );
}

function DangerButton({
  label,
  pendingLabel,
  confirmMessage
}: {
  label: string;
  pendingLabel: string;
  confirmMessage: string;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex h-9 items-center justify-center rounded-md border border-red-200 bg-red-50 px-3 text-sm font-medium text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
      onClick={(event) => {
        if (!window.confirm(confirmMessage)) {
          event.preventDefault();
        }
      }}
    >
      {pending ? pendingLabel : label}
    </button>
  );
}

export function CouponDeactivateButton({ id }: { id: string }) {
  return (
    <form action={deactivateAdminCoupon}>
      <input type="hidden" name="id" value={id} />
      <DangerButton
        label="停用"
        pendingLabel="停用中..."
        confirmMessage="確定要停用此優惠碼嗎？"
      />
    </form>
  );
}

export function CouponDeleteButton({ id }: { id: string }) {
  return (
    <form action={deleteAdminCoupon}>
      <input type="hidden" name="id" value={id} />
      <DangerButton
        label="刪除"
        pendingLabel="刪除中..."
        confirmMessage="確定要刪除此優惠碼嗎？若已有使用記錄，系統會改為停用以保留歷史資料。"
      />
    </form>
  );
}
