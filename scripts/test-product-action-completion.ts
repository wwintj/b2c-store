import assert from "node:assert/strict";
import {
  advanceProductOperation,
  beginProductOperation,
  completeProductOperation,
  isProductOperationActivelyPending,
  isProductOperationLocked
} from "../src/lib/admin/product-operation-state";
import {
  nextProductStatus,
  productSaveIntent,
  productStatusIntent
} from "../src/lib/admin/product-save-validation";
import {
  normalizeProductActionRequestId,
  ProductSaveTimeoutError,
  withProductSaveTimeout
} from "../src/lib/admin/product-save-runtime";

const requestId = "request-12345678";
const pending = beginProductOperation("save", requestId, 100);
assert.equal(isProductOperationActivelyPending(pending), true);
assert.equal(isProductOperationLocked(pending), true);

const slow = advanceProductOperation(pending, requestId, "slow");
assert.equal(slow.status, "slow");
const uncertain = advanceProductOperation(slow, requestId, "uncertain");
assert.equal(uncertain.status, "uncertain");
assert.equal(isProductOperationActivelyPending(uncertain), false);
assert.equal(isProductOperationLocked(uncertain), true);

const lateSuccess = completeProductOperation(uncertain, {
  requestId,
  ok: true,
  message: "saved"
});
assert.equal(lateSuccess.status, "success");
assert.equal(isProductOperationLocked(lateSuccess), false);

const nextRequest = beginProductOperation("publish", "request-next-1234", 200);
const staleResponse = completeProductOperation(nextRequest, {
  requestId,
  ok: true,
  message: "stale"
});
assert.deepEqual(staleResponse, nextRequest);
assert.equal(advanceProductOperation(nextRequest, requestId, "slow"), nextRequest);

assert.equal(nextProductStatus("unpublish", "ACTIVE"), "DRAFT");
assert.equal(nextProductStatus("unpublish", "DRAFT"), null);
assert.equal(nextProductStatus("archive", "ACTIVE"), "ARCHIVED");
assert.equal(nextProductStatus("archive", "DRAFT"), "ARCHIVED");
assert.equal(nextProductStatus("archive", "ARCHIVED"), null);
assert.equal(nextProductStatus("restore", "ARCHIVED"), "DRAFT");
assert.equal(nextProductStatus("restore", "ACTIVE"), null);
assert.equal(productStatusIntent("unpublish"), "unpublish");
assert.equal(productStatusIntent("invalid"), null);

const statusForm = new FormData();
statusForm.set("id", "product-1");
statusForm.set("intent", "unpublish");
assert.equal(productSaveIntent(statusForm, true), "save");
statusForm.set("intent", "publish");
assert.equal(productSaveIntent(statusForm, true), "publish");

assert.equal(normalizeProductActionRequestId(requestId), requestId);
assert.equal(normalizeProductActionRequestId("bad id"), null);
assert.equal(normalizeProductActionRequestId("short"), null);

async function testTimeout() {
  await assert.rejects(
    withProductSaveTimeout(new Promise<never>(() => undefined), 5, "database"),
    (error: unknown) => error instanceof ProductSaveTimeoutError && error.stage === "database"
  );
}

testTimeout()
  .then(() => console.log("Product action completion tests passed."))
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
