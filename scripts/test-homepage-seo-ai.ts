import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { routing, type Locale } from "../src/i18n/routing";
import {
  buildHomepageSeoAiPrompt,
  generateDeepSeekHomepageSeoDraft,
  normalizeHomepageSeoAllLocalesDraft,
  normalizeHomepageSeoLocaleDraft,
  type HomepageSeoAiContext
} from "../src/lib/ai/deepseek-homepage-seo";
import { ProductLocalizationError } from "../src/lib/ai/product-localization-result";
import {
  applyHomepageSeoAiDraft,
  homepageSeoAiFields,
  homepageSeoAiSelectionKey,
  type HomepageSeoAiLocaleDraft
} from "../src/lib/seo/homepage-seo-ai";
import type { HomepageSeoLocaleSettings } from "../src/lib/seo/seo-settings";
import type { AiLocalizationSettings } from "../src/lib/settings/ai-localization-settings";

const aiSettings: AiLocalizationSettings = {
  deepseek: {
    enabled: true,
    apiKey: "test-key-not-a-real-secret",
    apiKeyPreview: "tes****cret",
    model: "deepseek-v4-flash",
    baseUrl: "https://provider.example",
    glossary: "B2C Store = B2C Store; 独立站 = independent storefront",
    updatedAt: ""
  }
};

function localeDraft(prefix: string): HomepageSeoAiLocaleDraft {
  return {
    title: `${prefix} title`,
    focusKeyword: `${prefix} keyword`,
    metaDescription: `${prefix} meta description`,
    ogTitle: `${prefix} OG title`,
    ogDescription: `${prefix} OG description`
  };
}

function allLocalesDraft() {
  return {
    locales: Object.fromEntries(
      routing.locales.map((locale) => [locale, localeDraft(locale)])
    ) as Record<Locale, HomepageSeoAiLocaleDraft>
  };
}

function currentLocales() {
  return Object.fromEntries(
    routing.locales.map((locale) => [locale, localeDraft(`current-${locale}`)])
  ) as Record<Locale, HomepageSeoAiLocaleDraft>;
}

const context: HomepageSeoAiContext = {
  siteName: "Example Export Store",
  defaultTitle: "Example default title",
  defaultDescription: "Example default description",
  currentLocales: currentLocales(),
  legacyHomepageSeo: {
    title: "Legacy title",
    focusKeyword: "Legacy keyword",
    description: "Legacy description",
    permalink: "/"
  },
  homeContent: {
    eyebrow: "Global commerce",
    title: "Grow across markets",
    description: "A multilingual storefront for international business.",
    browseProducts: "Browse products",
    contactButton: "Contact us",
    contactTitle: "Talk to our team",
    contactDescription: "Tell us about your requirements.",
    servicesEyebrow: "Services",
    servicesTitle: "Built for global growth",
    servicesDescription: "SEO, multilingual content, and global payments."
  },
  enabledLocales: [...routing.locales],
  sourceLocale: "en",
  additionalInstructions: "Use a professional, trustworthy tone."
};

function providerResponse(raw: unknown) {
  return new Response(JSON.stringify({
    choices: [{ message: { content: JSON.stringify(raw) } }]
  }), {
    status: 200,
    headers: { "Content-Type": "application/json" }
  });
}

async function withFetch(mock: typeof fetch, run: () => Promise<void>) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = mock;
  try {
    await run();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function expectCode(run: () => Promise<unknown>, code: string) {
  await assert.rejects(run, (error: unknown) => (
    error instanceof ProductLocalizationError && error.code === code
  ));
}

async function main() {
const normalized = normalizeHomepageSeoAllLocalesDraft({
  ...allLocalesDraft(),
  ignored: "unknown"
});
assert.deepEqual(Object.keys(normalized.locales), [...routing.locales]);
for (const locale of routing.locales) {
  assert.deepEqual(Object.keys(normalized.locales[locale]!), [...homepageSeoAiFields]);
  assert.equal("ogImageUrl" in normalized.locales[locale]!, false);
  assert.equal("canonical" in normalized.locales[locale]!, false);
  assert.equal("permalink" in normalized.locales[locale]!, false);
  assert.equal("robots" in normalized.locales[locale]!, false);
}

const single = normalizeHomepageSeoLocaleDraft({
  locale: "fr",
  ...localeDraft("fr"),
  ogImageUrl: "https://invalid.example/ai.jpg",
  canonical: "https://invalid.example/fr"
}, "fr");
assert.deepEqual(Object.keys(single.locales), ["fr"]);
assert.equal("ogImageUrl" in single.locales.fr!, false);

assert.throws(
  () => normalizeHomepageSeoAllLocalesDraft({
    locales: Object.fromEntries(routing.locales.filter((locale) => locale !== "ar").map((locale) => [locale, localeDraft(locale)]))
  }),
  (error: unknown) => error instanceof ProductLocalizationError && error.code === "PROVIDER_INVALID_SCHEMA"
);
assert.throws(
  () => normalizeHomepageSeoLocaleDraft({ locale: "zh", title: "only title" }, "zh"),
  (error: unknown) => error instanceof ProductLocalizationError && error.code === "PROVIDER_INVALID_SCHEMA"
);
assert.throws(
  () => normalizeHomepageSeoLocaleDraft({ locale: "en", ...localeDraft("en") }, "zh"),
  (error: unknown) => error instanceof ProductLocalizationError && error.code === "PROVIDER_INVALID_SCHEMA"
);

const longDraft = normalizeHomepageSeoLocaleDraft({
  locale: "en",
  title: "t".repeat(100),
  focusKeyword: "k".repeat(140),
  metaDescription: "m".repeat(240),
  ogTitle: "o".repeat(120),
  ogDescription: "d".repeat(280)
}, "en").locales.en!;
assert.equal(longDraft.title.length, 70);
assert.equal(longDraft.focusKeyword.length, 100);
assert.equal(longDraft.metaDescription.length, 180);
assert.equal(longDraft.ogTitle.length, 90);
assert.equal(longDraft.ogDescription.length, 220);

const currentWithImages = Object.fromEntries(
  routing.locales.map((locale) => [
    locale,
    {
      ...localeDraft(locale),
      title: locale === "zh" ? "人工标题" : "",
      ogImageUrl: `/uploads/${locale}.jpg`
    }
  ])
) as Record<Locale, HomepageSeoLocaleSettings>;
const selected = new Set([
  homepageSeoAiSelectionKey("zh", "focusKeyword"),
  homepageSeoAiSelectionKey("en", "title")
]);
const applied = applyHomepageSeoAiDraft(currentWithImages, allLocalesDraft(), selected);
assert.equal(applied.zh.title, "人工标题", "unselected manual content must remain unchanged");
assert.equal(applied.zh.focusKeyword, "zh keyword");
assert.equal(applied.en.title, "en title");
for (const locale of routing.locales) {
  assert.equal(applied[locale].ogImageUrl, `/uploads/${locale}.jpg`, "AI apply must preserve OG image URLs");
}

const prompt = buildHomepageSeoAiPrompt(context, "all_locales");
assert.ok(prompt.includes("Example Export Store"));
assert.ok(prompt.includes("Global commerce"));
assert.ok(prompt.includes("Use a professional, trustworthy tone."));
assert.ok(prompt.includes("Do not generate image URLs"));
assert.ok(prompt.includes('"locales"'));
assert.equal(prompt.includes("test-key-not-a-real-secret"), false);

await withFetch((async () => providerResponse(allLocalesDraft())) as typeof fetch, async () => {
  const draft = await generateDeepSeekHomepageSeoDraft(aiSettings, context, "all_locales", undefined);
  assert.deepEqual(Object.keys(draft.locales), [...routing.locales]);
});

await withFetch((async () => providerResponse({
  locale: "ar",
  ...localeDraft("ar")
})) as typeof fetch, async () => {
  const draft = await generateDeepSeekHomepageSeoDraft(aiSettings, context, "single_locale", "ar");
  assert.deepEqual(Object.keys(draft.locales), ["ar"]);
});

await expectCode(
  () => generateDeepSeekHomepageSeoDraft(
    { ...aiSettings, deepseek: { ...aiSettings.deepseek, enabled: false } },
    context,
    "all_locales",
    undefined
  ),
  "AI_DISABLED"
);
await expectCode(
  () => generateDeepSeekHomepageSeoDraft(
    { ...aiSettings, deepseek: { ...aiSettings.deepseek, apiKey: "" } },
    context,
    "all_locales",
    undefined
  ),
  "API_KEY_MISSING"
);
await expectCode(
  () => generateDeepSeekHomepageSeoDraft(
    aiSettings,
    {
      ...context,
      siteName: "",
      defaultTitle: "",
      defaultDescription: "",
      currentLocales: Object.fromEntries(
        routing.locales.map((locale) => [locale, {
          title: "",
          focusKeyword: "",
          metaDescription: "",
          ogTitle: "",
          ogDescription: ""
        }])
      ) as Record<Locale, HomepageSeoAiLocaleDraft>,
      legacyHomepageSeo: {
        title: "",
        focusKeyword: "",
        description: "",
        permalink: ""
      },
      homeContent: {
        eyebrow: "",
        title: "",
        description: "",
        browseProducts: "",
        contactButton: "",
        contactTitle: "",
        contactDescription: "",
        servicesEyebrow: "",
        servicesTitle: "",
        servicesDescription: ""
      },
      additionalInstructions: ""
    },
    "all_locales",
    undefined
  ),
  "SERVER_ACTION_FAILED"
);

for (const status of [401, 403, 429, 500]) {
  await withFetch((async () => new Response(JSON.stringify({ error: { message: "provider detail" } }), {
    status,
    headers: { "Content-Type": "application/json" }
  })) as typeof fetch, async () => {
    await expectCode(
      () => generateDeepSeekHomepageSeoDraft(aiSettings, context, "all_locales", undefined),
      "PROVIDER_HTTP_ERROR"
    );
  });
}

await withFetch((async () => providerResponse("not-json")) as typeof fetch, async () => {
  await expectCode(
    () => generateDeepSeekHomepageSeoDraft(aiSettings, context, "all_locales", undefined),
    "PROVIDER_INVALID_JSON"
  );
});

await withFetch((async (_input, init) => new Promise<Response>((_resolve, reject) => {
  init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
})) as typeof fetch, async () => {
  await expectCode(
    () => generateDeepSeekHomepageSeoDraft(aiSettings, context, "all_locales", undefined, { timeoutMs: 5 }),
    "PROVIDER_TIMEOUT"
  );
});

const [
  pageSource,
  formSource,
  assistantSource,
  actionSource,
  generatorSource,
  providerSource,
  saveActionSource,
  auditLabelsSource
] = await Promise.all([
  readFile("src/app/admin/seo/settings/page.tsx", "utf8"),
  readFile("src/components/admin/seo-settings-sections.tsx", "utf8"),
  readFile("src/components/admin/homepage-seo-ai-assistant.tsx", "utf8"),
  readFile("src/lib/seo/homepage-seo-ai-actions.ts", "utf8"),
  readFile("src/lib/ai/deepseek-homepage-seo.ts", "utf8"),
  readFile("src/lib/ai/deepseek-product-localization.ts", "utf8"),
  readFile("src/lib/seo/seo-settings-actions.ts", "utf8"),
  readFile("src/lib/admin/audit-log-labels.ts", "utf8")
]);

assert.ok(pageSource.includes("hasApiKey: Boolean(aiSettings.deepseek.apiKey)"));
assert.equal(pageSource.includes("apiKeyPreview"), false);
assert.equal(pageSource.includes("aiSettings.deepseek.baseUrl"), false);
assert.equal(pageSource.includes("aiSettings.deepseek.glossary"), false);
assert.ok(formSource.includes("HomepageSeoAiAssistant"));
assert.ok(formSource.includes("AI 草稿尚未保存"));
assert.ok(formSource.includes("applyHomepageSeoAiDraft"));
assert.ok(assistantSource.includes("AI 生成全部六语言"));
assert.ok(assistantSource.includes("AI 优化当前语言"));
assert.ok(assistantSource.includes("仅填充空白字段"));
assert.ok(assistantSource.includes("应用所选字段"));
assert.ok(assistantSource.includes("应用全部草稿"));
assert.ok(assistantSource.includes("确认替换已有人工内容"));
assert.ok(assistantSource.includes("crypto.randomUUID()"));
assert.ok(assistantSource.includes("/admin/settings/ai-content"));
assert.ok(assistantSource.includes("setPreview({"));
assert.ok(assistantSource.indexOf("setPreview({") < assistantSource.indexOf("onApply(preview.draft"));
assert.equal(assistantSource.includes("API Key"), true);
assert.equal(assistantSource.includes("deepseekApiKey"), false, "homepage SEO UI must not add an API key input");
assert.equal(assistantSource.includes('name="apiKey"'), false);

assert.ok(actionSource.includes("checkSuperAdminAccess"));
assert.ok(actionSource.includes("getAiLocalizationSettingsStrict"));
assert.ok(actionSource.includes("getSiteSettings"));
assert.ok(actionSource.includes("getSiteLanguageSettings"));
assert.ok(actionSource.includes("normalizeProductLocalizationRequestId"));
assert.ok(actionSource.includes("randomUUID"));
assert.ok(actionSource.includes("generate_homepage_seo_draft"));
assert.ok(actionSource.includes("requestId"));
assert.ok(actionSource.includes("success: true"));
assert.ok(actionSource.includes("success: false"));
assert.ok(actionSource.includes("additionalInstructions"));
assert.ok(actionSource.includes("> 2000"));
assert.equal(actionSource.includes('upsertSystemSetting("seo.settings"'), false);
assert.equal(actionSource.includes('upsertSystemSetting("home_seo_settings"'), false);
assert.equal(actionSource.includes("persistSeoSettings"), false);
assert.equal(actionSource.includes("apiKey:"), false, "audit/action payload must not expose the API key");
assert.ok(auditLabelsSource.includes('generate_homepage_seo_draft: "生成首页 SEO AI 草稿"'));

assert.ok(generatorSource.includes("requestDeepSeekContent"));
assert.equal(generatorSource.includes("fetch("), false, "homepage generator must reuse the existing provider transport");
assert.ok(generatorSource.includes("settings.deepseek.glossary"));
assert.ok(generatorSource.includes("currentHomepageSeo"));
assert.ok(generatorSource.includes("legacyHomepageSeo"));
assert.ok(generatorSource.includes("homepageContent"));
assert.ok(generatorSource.includes("Do not generate image URLs"));
assert.ok(generatorSource.includes("Return JSON only"));
assert.ok(providerSource.includes("export async function requestDeepSeekContent"));

assert.ok(saveActionSource.includes("mergeHomepageSeoSettings(current, locales)"));
assert.equal(saveActionSource.includes('upsertSystemSetting("home_seo_settings"'), false);
assert.ok(saveActionSource.includes("const current = await getSeoSettings()"));
assert.ok(saveActionSource.includes("update_homepage_seo_settings"));

console.log("Homepage SEO AI tests passed.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
