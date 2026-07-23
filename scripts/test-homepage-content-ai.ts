import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { routing, type Locale } from "../src/i18n/routing";
import {
  buildHomepageContentAiPrompt,
  generateDeepSeekHomepageContentDraft,
  normalizeHomepageContentAllLocalesDraft,
  normalizeHomepageContentLocaleDraft,
  type HomepageContentAiContext
} from "../src/lib/ai/deepseek-homepage-content";
import { ProductLocalizationError } from "../src/lib/ai/product-localization-result";
import {
  createEmptyHomepageContentLocale,
  defaultHomepageContentSettings,
  homepageContentFieldLimits,
  homepageContentFields,
  type HomepageContentLocale
} from "../src/lib/homepage-content";
import type { HomepageSeoLocaleSettings } from "../src/lib/seo/seo-settings";
import type { AiLocalizationSettings } from "../src/lib/settings/ai-localization-settings";

const aiSettings: AiLocalizationSettings = {
  deepseek: {
    enabled: true,
    apiKey: "test-key-not-a-real-secret",
    apiKeyPreview: "tes****cret",
    model: "deepseek-v4-flash",
    baseUrl: "https://provider.example",
    glossary: "Example Brand = Example Brand",
    updatedAt: ""
  }
};

function localeDraft(prefix: string): HomepageContentLocale {
  return Object.fromEntries(
    homepageContentFields.map((field) => [field, `${prefix} ${field}`])
  ) as HomepageContentLocale;
}

function seoLocale(prefix: string): HomepageSeoLocaleSettings {
  return {
    title: `${prefix} title`,
    focusKeyword: `${prefix} keyword`,
    metaDescription: `${prefix} description`,
    ogTitle: "",
    ogDescription: "",
    ogImageUrl: ""
  };
}

function allLocalesDraft() {
  return {
    locales: Object.fromEntries(
      routing.locales.map((locale) => [locale, localeDraft(locale)])
    ) as Record<Locale, HomepageContentLocale>
  };
}

const context: HomepageContentAiContext = {
  siteName: "Example Brand",
  defaultSeoTitle: "Example title",
  defaultSeoDescription: "Example description",
  homepageSeo: Object.fromEntries(
    routing.locales.map((locale) => [locale, seoLocale(locale)])
  ) as Record<Locale, HomepageSeoLocaleSettings>,
  currentLocales: Object.fromEntries(
    routing.locales.map((locale) => [locale, localeDraft(`current-${locale}`)])
  ) as Record<Locale, HomepageContentLocale>,
  storedSettings: {
    ...defaultHomepageContentSettings,
    legacy: {
      ...defaultHomepageContentSettings.legacy,
      title: "Legacy homepage title"
    }
  },
  enabledLocales: [...routing.locales],
  sourceLocale: "en",
  additionalInstructions: "Professional export audience."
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
  const normalized = normalizeHomepageContentAllLocalesDraft({
    ...allLocalesDraft(),
    sections: { blogEnabled: false },
    href: "https://invalid.example"
  });
  assert.deepEqual(Object.keys(normalized.locales), [...routing.locales]);
  for (const locale of routing.locales) {
    assert.deepEqual(Object.keys(normalized.locales[locale]!), [...homepageContentFields]);
    assert.equal("href" in normalized.locales[locale]!, false);
    assert.equal("seoTitle" in normalized.locales[locale]!, false);
  }

  const single = normalizeHomepageContentLocaleDraft({
    locale: "ar",
    ...localeDraft("ar"),
    link: "https://invalid.example"
  }, "ar");
  assert.deepEqual(Object.keys(single.locales), ["ar"]);

  assert.throws(
    () => normalizeHomepageContentAllLocalesDraft({
      locales: Object.fromEntries(
        routing.locales.filter((locale) => locale !== "ru").map((locale) => [locale, localeDraft(locale)])
      )
    }),
    (error: unknown) => error instanceof ProductLocalizationError && error.code === "PROVIDER_INVALID_SCHEMA"
  );
  assert.throws(
    () => normalizeHomepageContentLocaleDraft({ locale: "zh", heroTitle: "Only title" }, "zh"),
    (error: unknown) => error instanceof ProductLocalizationError && error.code === "PROVIDER_INVALID_SCHEMA"
  );
  assert.throws(
    () => normalizeHomepageContentLocaleDraft({ locale: "en", ...localeDraft("en") }, "fr"),
    (error: unknown) => error instanceof ProductLocalizationError && error.code === "PROVIDER_INVALID_SCHEMA"
  );

  const long = localeDraft("long");
  long.heroTitle = "t".repeat(400);
  long.heroDescription = "d".repeat(1600);
  long.contactButton = "b".repeat(150);
  const limited = normalizeHomepageContentLocaleDraft({ locale: "en", ...long }, "en").locales.en!;
  assert.equal(limited.heroTitle.length, homepageContentFieldLimits.heroTitle);
  assert.equal(limited.heroDescription.length, homepageContentFieldLimits.heroDescription);
  assert.equal(limited.contactButton.length, homepageContentFieldLimits.contactButton);

  const prompt = buildHomepageContentAiPrompt(context, "all_locales");
  assert.ok(prompt.includes("Example Brand"));
  assert.ok(prompt.includes("Legacy homepage title"));
  assert.ok(prompt.includes("Professional export audience."));
  assert.ok(prompt.includes("homepageSeo"));
  assert.ok(prompt.includes("homepageSections"));
  assert.ok(prompt.includes("Do not output Markdown"));
  assert.ok(prompt.includes("Do not output Markdown") && prompt.includes("links"));
  assert.equal(prompt.includes("test-key-not-a-real-secret"), false);

  await withFetch((async () => providerResponse(allLocalesDraft())) as typeof fetch, async () => {
    const draft = await generateDeepSeekHomepageContentDraft(aiSettings, context, "all_locales", undefined);
    assert.deepEqual(Object.keys(draft.locales), [...routing.locales]);
  });
  await withFetch((async () => providerResponse({
    locale: "fr",
    ...localeDraft("fr")
  })) as typeof fetch, async () => {
    const draft = await generateDeepSeekHomepageContentDraft(aiSettings, context, "single_locale", "fr");
    assert.deepEqual(Object.keys(draft.locales), ["fr"]);
  });
  await expectCode(
    () => generateDeepSeekHomepageContentDraft(
      { ...aiSettings, deepseek: { ...aiSettings.deepseek, enabled: false } },
      context,
      "all_locales",
      undefined
    ),
    "AI_DISABLED"
  );
  await expectCode(
    () => generateDeepSeekHomepageContentDraft(
      aiSettings,
      {
        ...context,
        siteName: "",
        defaultSeoTitle: "",
        defaultSeoDescription: "",
        currentLocales: Object.fromEntries(
          routing.locales.map((locale) => [locale, createEmptyHomepageContentLocale()])
        ) as Record<Locale, HomepageContentLocale>,
        storedSettings: defaultHomepageContentSettings,
        additionalInstructions: ""
      },
      "all_locales",
      undefined
    ),
    "SERVER_ACTION_FAILED"
  );

  const [assistant, action, generator, provider, form, page, auditLabels] = await Promise.all([
    readFile("src/components/admin/homepage-content-ai-assistant.tsx", "utf8"),
    readFile("src/lib/settings/homepage-content-ai-actions.ts", "utf8"),
    readFile("src/lib/ai/deepseek-homepage-content.ts", "utf8"),
    readFile("src/lib/ai/deepseek-product-localization.ts", "utf8"),
    readFile("src/components/admin/homepage-content-form.tsx", "utf8"),
    readFile("src/app/admin/content/home/page.tsx", "utf8"),
    readFile("src/lib/admin/audit-log-labels.ts", "utf8")
  ]);
  for (const text of [
    "AI 生成全部六语言",
    "AI 优化当前语言",
    "仅填充空白字段",
    "应用所选字段",
    "应用全部草稿",
    "确认替换已有人工内容",
    "重新生成"
  ]) {
    assert.ok(assistant.includes(text));
  }
  assert.ok(assistant.includes("crypto.randomUUID()"));
  assert.ok(assistant.includes("/admin/settings/ai-content"));
  assert.equal(assistant.includes('name="apiKey"'), false);
  assert.equal(assistant.includes("baseUrl"), false);
  assert.equal(assistant.includes("glossary"), false);
  assert.ok(form.includes("AI 草稿尚未保存"));
  assert.ok(form.includes("applyHomepageContentDraft"));

  assert.ok(action.includes("checkSuperAdminAccess"));
  assert.ok(action.includes("getAiLocalizationSettingsStrict"));
  assert.ok(action.includes("getHomepageContentSettings"));
  assert.ok(action.includes("getSeoSettings"));
  assert.ok(action.includes("getSiteLanguageSettings"));
  assert.ok(action.includes("normalizeProductLocalizationRequestId"));
  assert.ok(action.includes("generate_homepage_content_draft"));
  assert.ok(action.includes("> 2000"));
  assert.equal(action.includes("prisma.systemSetting"), false, "AI action must not write settings");
  assert.equal(action.includes("upsert"), false, "AI action must not persist drafts");
  assert.equal(action.includes("apiKey:"), false);
  assert.ok(auditLabels.includes('generate_homepage_content_draft: "生成首页内容 AI 草稿"'));

  assert.ok(generator.includes("requestDeepSeekContent"));
  assert.equal(generator.includes("fetch("), false);
  assert.ok(generator.includes("settings.deepseek.glossary"));
  assert.ok(generator.includes("homepageSeo"));
  assert.ok(generator.includes("legacyHomepageContent"));
  assert.ok(generator.includes("homepageSections"));
  assert.ok(provider.includes("export async function requestDeepSeekContent"));
  assert.ok(page.includes("hasApiKey: Boolean(aiSettings.deepseek.apiKey)"));
  assert.equal(page.includes("apiKeyPreview"), false);

  console.log("Homepage content AI tests passed.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
