"use client";

import { useEffect, useState } from "react";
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
  hasConsumedHistory?: boolean;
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
  mode,
  enabledCurrencies
}: {
  coupon?: CouponFormValue;
  mode: "create" | "edit";
  enabledCurrencies: string[];
}) {
  const action = mode === "create" ? createAdminCoupon : updateAdminCoupon;
  const [type, setType] = useState(coupon?.type ?? "fixed_amount");
  const [timezoneOffset, setTimezoneOffset] = useState("0");
  const coreFieldsLocked = Boolean(coupon?.hasConsumedHistory);

  useEffect(() => {
    setTimezoneOffset(String(new Date().getTimezoneOffset()));
  }, []);

  return (
    <form action={action} className="space-y-5 rounded-md border bg-card p-5">
      {coupon?.id ? <input type="hidden" name="id" value={coupon.id} /> : null}
      <input type="hidden" name="timezoneOffset" value={timezoneOffset} />

      {coreFieldsLocked ? (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          此优惠码已有核销记录，优惠码、折扣类型和币种不可修改。
        </p>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        <label className="text-sm font-medium">
          优惠码 <span className="text-red-600">*</span>
          <input
            name="code"
            required
            minLength={3}
            maxLength={32}
            pattern="[A-Z0-9_-]{3,32}"
            disabled={coreFieldsLocked}
            defaultValue={coupon?.code ?? ""}
            placeholder="WELCOME10"
            className={inputClass}
            onChange={(event) => {
              event.currentTarget.value = event.currentTarget.value.trimStart().toUpperCase();
            }}
          />
          {coreFieldsLocked ? <input type="hidden" name="code" value={coupon?.code ?? ""} /> : null}
        </label>
        <label className="text-sm font-medium">
          类型 <span className="text-red-600">*</span>
          <select
            name="type"
            value={type}
            disabled={coreFieldsLocked}
            onChange={(event) => setType(event.currentTarget.value)}
            className={inputClass}
          >
            <option value="fixed_amount">固定金额</option>
            <option value="percentage">百分比</option>
          </select>
          {coreFieldsLocked ? <input type="hidden" name="type" value={type} /> : null}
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
          币种
          <select
            name="currency"
            defaultValue={coupon?.currency ?? enabledCurrencies[0] ?? "USD"}
            disabled={coreFieldsLocked}
            className={inputClass}
          >
            {enabledCurrencies.map((currency) => (
              <option key={currency} value={currency}>{currency}</option>
            ))}
          </select>
          {coreFieldsLocked ? <input type="hidden" name="currency" value={coupon?.currency ?? "USD"} /> : null}
        </label>
        <label className="text-sm font-medium">
          最低订单金额
          <input
            name="minOrderAmount"
            type="number"
            min="0"
            step="0.01"
            defaultValue={coupon?.minOrderAmount ?? ""}
            className={inputClass}
          />
        </label>
        {type === "percentage" ? (
          <label className="text-sm font-medium">
            最大折扣金额
            <input
              name="maxDiscountAmount"
              type="number"
              min="0"
              step="0.01"
              defaultValue={coupon?.maxDiscountAmount ?? ""}
              className={inputClass}
            />
          </label>
        ) : null}
        <label className="text-sm font-medium">
          总使用上限
          <input
            name="usageLimit"
            type="number"
            min="1"
            step="1"
            defaultValue={coupon?.usageLimit ?? ""}
            className={inputClass}
          />
        </label>
        <label className="text-sm font-medium">
          每客户使用上限
          <input
            name="perUserLimit"
            type="number"
            min="1"
            step="1"
            defaultValue={coupon?.perUserLimit ?? ""}
            className={inputClass}
          />
        </label>
        <label className="text-sm font-medium">
          开始时间
          <input
            name="startsAt"
            type="datetime-local"
            defaultValue={toDateTimeLocal(coupon?.startsAt)}
            className={inputClass}
          />
        </label>
        <label className="text-sm font-medium">
          结束时间
          <input
            name="endsAt"
            type="datetime-local"
            defaultValue={toDateTimeLocal(coupon?.endsAt)}
            className={inputClass}
          />
        </label>
      </div>

      <p className="text-xs text-muted-foreground">
        时间按浏览器本地时区填写，保存时转换为 UTC。
      </p>

      <label className="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          name="isActive"
          defaultChecked={coupon?.isActive ?? true}
          className="h-4 w-4"
        />
        启用优惠码
      </label>

      <label className="block text-sm font-medium">
        内部备注
        <textarea name="adminNote" defaultValue={coupon?.adminNote ?? ""} className={textareaClass} />
      </label>

      <div className="flex flex-wrap gap-3">
        <SubmitButton label={mode === "create" ? "新增优惠码" : "保存优惠码"} />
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
        confirmMessage="确定要停用此优惠码吗？"
      />
    </form>
  );
}

export function CouponDeleteButton({ id }: { id: string }) {
  return (
    <form action={deleteAdminCoupon}>
      <input type="hidden" name="id" value={id} />
      <DangerButton
        label="删除"
        pendingLabel="删除中..."
        confirmMessage="确定要删除此优惠码吗？若已有使用记录，系统会改为停用以保留历史数据。"
      />
    </form>
  );
}
