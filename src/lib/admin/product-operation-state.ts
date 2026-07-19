import type { ProductSaveIntent } from "@/lib/admin/product-save-validation";

type ProductOperationBase = {
  intent: ProductSaveIntent;
  requestId: string;
  startedAt: number;
};

export type ProductOperationState =
  | { status: "idle" }
  | (ProductOperationBase & { status: "pending" | "slow" | "uncertain" })
  | (ProductOperationBase & { status: "success" | "error"; message: string });

export function beginProductOperation(
  intent: ProductSaveIntent,
  requestId: string,
  startedAt = Date.now()
): ProductOperationState {
  return { status: "pending", intent, requestId, startedAt };
}

export function advanceProductOperation(
  state: ProductOperationState,
  requestId: string,
  status: "slow" | "uncertain"
): ProductOperationState {
  if (
    state.status === "idle" ||
    state.requestId !== requestId ||
    state.status === "success" ||
    state.status === "error"
  ) {
    return state;
  }
  if (status === "slow" && state.status !== "pending") return state;
  if (status === "uncertain" && state.status !== "pending" && state.status !== "slow") return state;
  return { ...state, status };
}

export function completeProductOperation(
  state: ProductOperationState,
  result: {
    requestId: string;
    ok: boolean;
    message: string;
  }
): ProductOperationState {
  if (state.status === "idle" || state.requestId !== result.requestId) return state;
  return {
    intent: state.intent,
    requestId: state.requestId,
    startedAt: state.startedAt,
    status: result.ok ? "success" : "error",
    message: result.message
  };
}

export function isProductOperationActivelyPending(state: ProductOperationState) {
  return state.status === "pending" || state.status === "slow";
}

export function isProductOperationLocked(state: ProductOperationState) {
  return isProductOperationActivelyPending(state) || state.status === "uncertain";
}
