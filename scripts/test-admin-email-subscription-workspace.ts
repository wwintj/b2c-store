import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  applyEmailSubscriptionLocalizationDraft,
  hasFillableEmailSubscriptionFields,
  normalizeEmailSubscriptionLocalizationDraft
} from "../src/lib/email-subscription-localization";
import { generateDeepSeekEmailSubscriptionLocalization } from "../src/lib/ai/deepseek-email-subscription-localization";
import { ProductLocalizationError } from "../src/lib/ai/product-localization-result";
import type { AiLocalizationSettings } from "../src/lib/settings/ai-localization-settings";
import { defaultEmailSubscriptionSettings, type EmailSubscriptionSettings } from "../src/lib/settings/email-subscription-settings";

function cloneSettings() {
  return JSON.parse(JSON.stringify(defaultEmailSubscriptionSettings)) as EmailSubscriptionSettings;
}

function expectInvalidSchema(run: () => unknown) {
  assert.throws(run, (error: unknown) => error instanceof ProductLocalizationError && error.code === "PROVIDER_INVALID_SCHEMA");
}

const aiSettings: AiLocalizationSettings = {
  deepseek: {
    enabled: true,
    apiKey: "test-key-not-a-real-secret",
    apiKeyPreview: "tes****cret",
    model: "deepseek-v4-flash",
    baseUrl: "https://provider.example",
    glossary: "",
    updatedAt: ""
  }
};

async function withFetch(mock: typeof fetch, run: () => Promise<void>) {
  const original = globalThis.fetch;
  globalThis.fetch = mock;
  try {
    await run();
  } finally {
    globalThis.fetch = original;
  }
}

async function run() {
  const [page, subnav, form, stats, generator, action, provider, settingsActions, aiPage, legacyAiPage, aiForm, aiSettingsActions] = await Promise.all([
    readFile("src/app/admin/marketing/email-subscription/page.tsx", "utf8"),
    readFile("src/components/admin/email-subscription-subnav.tsx", "utf8"),
    readFile("src/components/admin/email-subscription-settings-form.tsx", "utf8"),
    readFile("src/lib/admin/email-subscription.ts", "utf8"),
    readFile("src/lib/ai/deepseek-email-subscription-localization.ts", "utf8"),
    readFile("src/lib/settings/email-subscription-ai-actions.ts", "utf8"),
    readFile("src/lib/ai/deepseek-product-localization.ts", "utf8"),
    readFile("src/lib/settings/email-subscription-settings-actions.ts", "utf8"),
    readFile("src/app/admin/settings/ai-content/page.tsx", "utf8"),
    readFile("src/app/admin/seo/ai-localization/page.tsx", "utf8"),
    readFile("src/components/admin/ai-localization-settings-form.tsx", "utf8"),
    readFile("src/lib/settings/ai-localization-settings-actions.ts", "utf8")
  ]);

  for (const label of ["订阅概览", "订阅者管理", "订阅设置"]) assert.ok(subnav.includes(label));
  for (const view of ["overview", "subscribers", "settings"]) assert.ok(subnav.includes(`view: "${view}"`));
  assert.ok(subnav.includes("?view=${item.view}"));
  assert.ok(subnav.includes('aria-current={currentView === item.view ? "page" : undefined}'));
  assert.ok(page.includes('value === "subscribers" || value === "settings" ? value : "overview"'));
  assert.ok(page.includes('view === "overview" ? <OverviewWorkspace />'));
  assert.ok(page.includes("async function OverviewWorkspace"));
  assert.ok(page.includes("async function SubscribersWorkspace"));
  assert.ok(page.includes("async function SettingsWorkspace"));
  assert.ok(page.includes("noStore()") && page.includes("requireSuperAdmin"));

  for (const label of ["总订阅数", "已订阅", "待确认", "已退订", "风险状态", "今日新增", "本月新增", "订阅功能状态"]) assert.ok(page.includes(label));
  assert.ok(stats.includes("risk: bounced + complained + blocked"));
  assert.ok(page.includes("邮件确认已开启，但确认邮件发送尚未完整接入"));
  assert.ok(page.includes("Footer 顶部横幅") && page.includes("Footer 第一列下方") && page.includes("Footer 独立栏目"));

  for (const label of ["搜索邮箱", "全部状态", "全部语言", "全部来源", "筛选", "清除筛选", "导出 CSV", "上一页", "下一页"]) assert.ok(page.includes(label));
  for (const label of ["中文", "English", "Español", "Français", "Русский", "العربية"]) assert.ok(page.includes(label));
  assert.ok(page.includes('className="space-y-3 md:hidden"'));
  assert.ok(page.includes('className="hidden overflow-x-auto rounded-xl border md:block"'));
  assert.equal(page.includes("min-w-[1150px]"), false);
  assert.ok(page.includes("const filters = { q: params.q, status: params.status, locale: params.locale, source: params.source }"));
  assert.ok(page.includes("new URLSearchParams(filterEntries)"), "CSV filters must exclude view and page");

  assert.ok(form.includes("settingsDraft"));
  assert.ok(form.includes("useAdminUnsavedChanges"));
  assert.ok(form.includes("UnsavedStatusIndicator"));
  assert.ok(form.includes("setUnsavedChangesSource(unsavedSource, true)"));
  assert.ok(form.includes("setUnsavedChangesSource(unsavedSource, false)"));
  assert.ok(form.includes('lang={locale.id} dir={locale.id === "ar" ? "rtl" : "ltr"}'));
  assert.ok(form.includes("需要邮件确认（确认邮件尚未接入）"));
  assert.ok(form.includes("AI 多语言草稿已生成，请检查后保存。"));
  assert.ok(form.includes("AI 草稿已生成，但当前没有可应用的字段。"));
  assert.ok(form.includes("AI 请求未能正常完成，请稍后重试。"));
  assert.ok(form.includes("const requestId = crypto.randomUUID()"));
  assert.ok(form.includes("try {") && form.includes("} catch {"));
  assert.ok(form.includes("只填写空白字段") && form.includes("覆盖所选目标语言"));
  assert.ok(form.includes("readEmailSubscriptionLocaleValues(settings, group, sourceLocale)"), "AI must use the current controlled draft");
  assert.equal(form.includes("saveEmailSubscriptionSettings(data)"), false, "AI generation must not save automatically");
  assert.ok(settingsActions.includes("settings: normalizeEmailSubscriptionSettings"), "save/reset must return synchronized settings");

  assert.ok(action.includes('requireSuperAdmin("/admin/marketing/email-subscription")'));
  assert.ok(action.includes("getAiLocalizationSettingsStrict"));
  assert.ok(action.includes("requestId"));
  assert.ok(action.includes("generate_email_subscription_localization_draft"));
  assert.ok(action.includes("group, sourceLocale, targetLocales, targetCount: targetLocales.length, applyMode, requestId, model"));
  assert.equal(action.includes("emailSubscriber"), false, "subscriber data must never enter AI generation");
  assert.equal(action.includes("systemSetting.upsert"), false, "AI action must only return a draft");
  assert.equal(generator.includes("fetch("), false, "email subscription generator must reuse the shared provider transport");
  assert.ok(generator.includes("requestDeepSeekContent"));
  assert.ok(provider.includes("export async function requestDeepSeekContent"));
  assert.ok(aiPage.includes("邮件订阅等模块"));
  assert.ok(legacyAiPage.includes('redirect("/admin/settings/ai-content")'));
  assert.equal(legacyAiPage.includes("AiLocalizationSettingsForm"), false);
  assert.ok(aiForm.includes("邮件订阅文案"));
  assert.ok(aiSettingsActions.includes('revalidatePath("/admin/marketing/email-subscription")'));

  const input = {
    group: "home" as const,
    sourceLocale: "zh" as const,
    targetLocales: ["en", "es"] as const,
    source: { title: "订阅", description: "", placeholder: "邮箱", buttonText: "订阅", privacyText: "" }
  };
  const validRaw = { translations: [
    { locale: "en", title: "Subscribe", description: "must be cleared", placeholder: "Email", buttonText: "Subscribe", privacyText: "must be cleared" },
    { locale: "es", title: "Suscríbete", description: "", placeholder: "Correo", buttonText: "Suscribirse", privacyText: "" }
  ] };
  const normalized = normalizeEmailSubscriptionLocalizationDraft(validRaw, { ...input, targetLocales: [...input.targetLocales] });
  assert.equal(normalized.translations[0].values.description, "", "empty source fields must stay empty");
  assert.equal(normalized.translations[0].values.privacyText, "", "empty optional source copy must stay empty");
  assert.throws(() => normalizeEmailSubscriptionLocalizationDraft({ translations: [validRaw.translations[0]] }, { ...input, targetLocales: [...input.targetLocales] }));
  assert.throws(() => normalizeEmailSubscriptionLocalizationDraft({ translations: [validRaw.translations[0], validRaw.translations[0]] }, { ...input, targetLocales: [...input.targetLocales] }));
  assert.throws(() => normalizeEmailSubscriptionLocalizationDraft({ translations: [{ ...validRaw.translations[0], locale: "zh" }, validRaw.translations[1]] }, { ...input, targetLocales: [...input.targetLocales] }));
  assert.throws(() => normalizeEmailSubscriptionLocalizationDraft({ translations: [{ ...validRaw.translations[0], locale: "fr" }, validRaw.translations[1]] }, { ...input, targetLocales: [...input.targetLocales] }));
  assert.throws(() => normalizeEmailSubscriptionLocalizationDraft({ translations: [{ ...validRaw.translations[0], title: 10 }, validRaw.translations[1]] }, { ...input, targetLocales: [...input.targetLocales] }));

  for (const field of ["title", "placeholder", "buttonText"] as const) {
    for (const blank of ["", "   "]) {
      const invalid = { translations: validRaw.translations.map((translation, index) => index === 0 ? { ...translation, [field]: blank } : translation) };
      expectInvalidSchema(() => normalizeEmailSubscriptionLocalizationDraft(invalid, { ...input, targetLocales: [...input.targetLocales] }));
    }
  }

  const current = cloneSettings();
  current.home.title.en = "Keep English";
  current.home.placeholder.en = "";
  const fillResult = applyEmailSubscriptionLocalizationDraft(current, "home", "zh", ["en"], normalized, "fill-empty");
  assert.equal(fillResult.settings.home.title.en, "Keep English");
  assert.equal(fillResult.settings.home.placeholder.en, "Email");
  assert.equal(fillResult.settings.home.title.zh, current.home.title.zh);
  assert.equal(fillResult.settings.home.title.es, current.home.title.es, "unselected locales must be protected");
  assert.equal(fillResult.settings.footer.title.en, current.footer.title.en, "other groups must be protected");
  const overwriteResult = applyEmailSubscriptionLocalizationDraft(current, "home", "zh", ["en"], normalized, "overwrite");
  assert.equal(overwriteResult.settings.home.title.en, "Subscribe");
  assert.equal(overwriteResult.settings.home.title.zh, current.home.title.zh);

  const partiallyBlank = cloneSettings();
  partiallyBlank.home.placeholder.es = "";
  const actualLocales = applyEmailSubscriptionLocalizationDraft(partiallyBlank, "home", "zh", ["en", "es"], normalized, "fill-empty");
  assert.deepEqual(actualLocales.appliedLocales, ["es"], "only locales with actual field changes may be marked as AI drafts");
  const noChanges = applyEmailSubscriptionLocalizationDraft(cloneSettings(), "home", "zh", ["en"], normalized, "fill-empty");
  assert.deepEqual(noChanges.appliedLocales, []);
  const noChangesGuard = form.indexOf("if (!applied.appliedLocales.length) return [];");
  assert.ok(noChangesGuard >= 0 && noChangesGuard < form.indexOf("setIsDirty(true)", noChangesGuard), "no-op AI drafts must not mark the form dirty");

  const sourceAware = cloneSettings();
  sourceAware.home.description.zh = "";
  sourceAware.home.privacyText.zh = "";
  sourceAware.home.description.en = "";
  sourceAware.home.privacyText.en = "";
  assert.equal(hasFillableEmailSubscriptionFields(sourceAware, "home", "zh", ["en"]), false, "empty optional source fields are not fillable");
  sourceAware.home.title.en = "";
  assert.equal(hasFillableEmailSubscriptionFields(sourceAware, "home", "zh", ["en"]), true, "a non-empty source with an empty target is fillable");

  const longTitle = "x".repeat(200);
  const longDraft = normalizeEmailSubscriptionLocalizationDraft({ translations: [{ ...validRaw.translations[0], title: longTitle }] }, { ...input, targetLocales: ["en"] });
  assert.equal(Array.from(longDraft.translations[0].values.title).length, 120);

  const messagesInput = { group: "messages" as const, sourceLocale: "zh" as const, targetLocales: ["en" as const], source: { successMessage: "成功", duplicateMessage: "重复", errorMessage: "失败", invalidEmailMessage: "无效" } };
  assert.doesNotThrow(() => normalizeEmailSubscriptionLocalizationDraft({ translations: [{ locale: "en", successMessage: "Success", duplicateMessage: "Already subscribed", errorMessage: "Try again", invalidEmailMessage: "Invalid email" }] }, messagesInput));
  assert.throws(() => normalizeEmailSubscriptionLocalizationDraft({ translations: [{ locale: "en", successMessage: "Success", duplicateMessage: "Already subscribed", errorMessage: "Try again" }] }, messagesInput));
  const validMessages = { locale: "en", successMessage: "Success", duplicateMessage: "Already subscribed", errorMessage: "Try again", invalidEmailMessage: "Invalid email" };
  for (const field of ["successMessage", "duplicateMessage", "errorMessage", "invalidEmailMessage"] as const) {
    expectInvalidSchema(() => normalizeEmailSubscriptionLocalizationDraft({ translations: [{ ...validMessages, [field]: "   " }] }, messagesInput));
  }

  await withFetch((async () => new Response(JSON.stringify({ choices: [{ message: { content: "not-json" } }] }), { status: 200 })) as typeof fetch, async () => {
    await assert.rejects(
      () => generateDeepSeekEmailSubscriptionLocalization(aiSettings, messagesInput),
      (error: unknown) => error instanceof ProductLocalizationError && error.code === "PROVIDER_INVALID_JSON"
    );
  });
  await withFetch((async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ translations: [{ locale: "en", successMessage: "Success", duplicateMessage: "Already subscribed", errorMessage: "Try again", invalidEmailMessage: "Invalid email" }] }) } }] }), { status: 200 })) as typeof fetch, async () => {
    const draft = await generateDeepSeekEmailSubscriptionLocalization(aiSettings, messagesInput);
    assert.equal(draft.translations.length, 1);
  });

  console.log("Admin email subscription workspace checks passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
