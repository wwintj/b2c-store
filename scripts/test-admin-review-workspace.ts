import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildReviewListHref,
  getProductReviewEditChanges,
  parseReviewListFilters,
  reviewStatusBadgeClass,
  reviewStatusLabel,
  reviewStatusLabels
} from "../src/lib/admin/review-ui";

const root = process.cwd();

assert.deepEqual(reviewStatusLabels, {
  pending: "待审核",
  approved: "已通过",
  hidden: "已隐藏",
  rejected: "已拒绝"
});
assert.match(reviewStatusBadgeClass("pending"), /amber/);
assert.match(reviewStatusBadgeClass("approved"), /emerald/);
assert.match(reviewStatusBadgeClass("rejected"), /red/);
assert.equal(reviewStatusLabel("invalid"), "未知状态");

assert.deepEqual(
  parseReviewListFilters({
    status: "approved",
    rating: "5",
    verified: "yes",
    followUp: "pending",
    q: "  ORD-100  ",
    page: "3"
  }),
  { status: "approved", rating: 5, verified: "yes", followUp: "pending", q: "ORD-100", page: 3 }
);
assert.deepEqual(
  parseReviewListFilters({ status: "bad", rating: "9", verified: "maybe", followUp: "bad", q: "  ", page: "-2" }),
  { status: undefined, rating: undefined, verified: undefined, followUp: undefined, q: "", page: 1 }
);
assert.equal(
  buildReviewListHref({ status: "pending", rating: 4, verified: "no", followUp: "none", q: "sample", page: 2 }),
  "/admin/reviews?status=pending&rating=4&verified=no&followUp=none&q=sample&page=2"
);
assert.equal(buildReviewListHref({ page: 1, q: "  " }), "/admin/reviews");

assert.deepEqual(
  getProductReviewEditChanges(
    { rating: 5, title: null, content: "Same" },
    { rating: 5, title: "", content: "Same" }
  ),
  { ratingChanged: false, titleChanged: false, contentChanged: false }
);
assert.deepEqual(
  getProductReviewEditChanges(
    { rating: 5, title: "Old", content: "Old body" },
    { rating: 3, title: "New", content: "New body" }
  ),
  { ratingChanged: true, titleChanged: true, contentChanged: true }
);

const listSource = readFileSync(`${root}/src/app/admin/reviews/page.tsx`, "utf8");
const detailSource = readFileSync(`${root}/src/app/admin/reviews/[id]/page.tsx`, "utf8");
const actionSource = readFileSync(`${root}/src/lib/admin/review-actions.ts`, "utf8");
const deleteButtonSource = readFileSync(`${root}/src/components/admin/review-delete-button.tsx`, "utf8");

for (const heading of ["评价内容", "商品与订单", "客户", "状态与时间", "操作"]) {
  assert.match(listSource, new RegExp(`>${heading}<`));
}
for (const oldHeading of ["星级", "标题", "已购买", "提交时间"]) {
  assert.doesNotMatch(listSource, new RegExp(`<th[^>]*>${oldHeading}</th>`));
}
assert.match(listSource, /const PAGE_SIZE = 20/);
assert.match(listSource, /skip: \(page - 1\) \* PAGE_SIZE/);
assert.match(listSource, /take: PAGE_SIZE/);
assert.match(listSource, /orderBy: \{ createdAt: "desc" \}/);
assert.match(listSource, /orderNumber: \{ contains: filters\.q \}/);
assert.match(listSource, /hidden overflow-hidden[^"]*lg:block/);
assert.match(listSource, /space-y-3 lg:hidden/);
assert.match(listSource, /line-clamp-3/);
assert.match(listSource, /查看处理/);
assert.doesNotMatch(listSource, /ReviewDeleteButton|updateProductReviewStatus|deleteProductReview/);
assert.match(listSource, /AdminToast/);
assert.match(listSource, /clearQueryParams=\{\["deleted", "error"\]\}/);
assert.match(listSource, /上一页/);
assert.match(listSource, /下一页/);

for (const heading of ["客户评价", "审核处理", "评价状态", "商品与订单", "客户信息", "危险操作"]) {
  assert.match(detailSource, new RegExp(`>${heading}<`));
}
assert.doesNotMatch(detailSource, /快捷操作/);
assert.equal((detailSource.match(/name="status"/g) ?? []).length, 1);
assert.equal((detailSource.match(/id="review-moderation-form"/g) ?? []).length, 1);
assert.match(detailSource, /form="review-moderation-form"/);
assert.match(detailSource, /xl:grid-cols-12/);
assert.match(detailSource, /xl:col-span-8/);
assert.match(detailSource, /xl:col-span-4/);
assert.match(detailSource, /xl:sticky xl:top-24/);
assert.match(detailSource, /当前评价/);
assert.match(detailSource, /客户提交的新内容/);
assert.match(detailSource, /ratingChanged/);
assert.match(detailSource, /titleChanged/);
assert.match(detailSource, /contentChanged/);
assert.match(detailSource, /review\.updatedAt\.toLocaleString/);
assert.match(detailSource, /ReviewDeleteButton label="删除评价"/);
assert.match(detailSource, /AdminToast/);
assert.match(deleteButtonSource, /window\.confirm/);

for (const action of ["updateProductReviewStatus", "deleteProductReview", "reviewProductReviewEditRequest"]) {
  assert.match(actionSource, new RegExp(`export async function ${action}`));
}
assert.match(actionSource, /writeAuditLog/);
assert.match(actionSource, /revalidatePath\("\/products"\)/);

console.log("Admin review workspace tests passed.");
