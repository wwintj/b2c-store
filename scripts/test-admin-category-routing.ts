import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const actionsSource = readFileSync("src/lib/admin/catalog-actions.ts", "utf8");
const createPageSource = readFileSync("src/app/admin/categories/new/page.tsx", "utf8");
const editPageSource = readFileSync("src/app/admin/categories/[id]/edit/page.tsx", "utf8");
const createFormSource = readFileSync("src/components/admin/category-create-form.tsx", "utf8");
const editFormSource = readFileSync("src/components/admin/category-edit-form.tsx", "utf8");
const deleteDialogSource = readFileSync("src/components/admin/category-delete-dialog.tsx", "utf8");
const helperSource = readFileSync("src/lib/admin/admin-category-list.ts", "utf8");

assert.equal(existsSync("src/app/admin/categories/new/page.tsx"), true);
assert.equal(existsSync("src/app/admin/categories/[id]/edit/page.tsx"), true);
assert.match(createPageSource, /title="新增产品分类"/);
assert.match(editPageSource, /title="编辑产品分类"/);
assert.match(editFormSource, /target="_blank" rel="noopener noreferrer"/);
assert.match(editPageSource, /products\/category/);
assert.match(editPageSource, /enabledLocales=\{languageSettings\.enabledLocales\}/);
assert.match(editPageSource, /productCount: category\._count\.products/);
assert.match(createFormSource, /CategoryAiLocalizationPanel/);
assert.match(createFormSource, /CategorySeoFields/);
assert.match(editFormSource, /CategoryAiLocalizationPanel/);
assert.match(editFormSource, /CategorySeoFields/);
assert.match(editFormSource, /setUnsavedChangesSource/);
assert.match(editFormSource, /修改 Slug 可能影响前台链接和 SEO/);
assert.match(deleteDialogSource, /role="alertdialog"/);
assert.match(deleteDialogSource, /该分类当前关联/);
assert.match(deleteDialogSource, /这些产品会变为未分类/);
assert.match(actionsSource, /export async function moveCategory/);
assert.match(actionsSource, /where: \{ parentId: current\.parentId \}/);
assert.match(actionsSource, /TransactionIsolationLevel\.Serializable/);
assert.match(actionsSource, /action: "move_category"/);
assert.match(actionsSource, /productsMovedToUncategorized: true/);
assert.match(actionsSource, /safeAdminCategoriesReturnTo\(formData\.get\("returnTo"\)\)/);
assert.match(actionsSource, /text\(formData\.get\("translation_en_slug"\)\) \|\| text\(formData\.get\("slug"\)\)/);
assert.match(helperSource, /url\.origin !== "https:\/\/admin\.local"/);
assert.doesNotMatch(helperSource, /productSlugRedirect/i, "category routing must not reuse product slug redirects");

console.log("Admin category routing and action checks passed.");
