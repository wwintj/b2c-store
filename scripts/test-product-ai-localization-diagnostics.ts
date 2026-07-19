import assert from "node:assert/strict";
import type { Locale } from "../src/i18n/routing";
import {
  generateDeepSeekProductLocalization,
  normalizeProductLocalizationDraft,
  testDeepSeekProductLocalizationConnection,
  type ProductLocalizationInput
} from "../src/lib/ai/deepseek-product-localization";
import {
  normalizeProductLocalizationRequestId,
  ProductLocalizationError,
  type ProductLocalizationErrorCode
} from "../src/lib/ai/product-localization-result";
import type { AiLocalizationSettings } from "../src/lib/settings/ai-localization-settings";

const locales: Locale[] = ["zh", "en", "es", "fr", "ru", "ar"];
const settings: AiLocalizationSettings = {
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
const input: ProductLocalizationInput = {
  sourceLocale: "en",
  productType: "PHYSICAL",
  source: {
    name: "Test product",
    shortDescription: "A useful test product.",
    description: "## Details\n\nUseful details."
  }
};

function validRawDraft() {
  return {
    translations: locales.map((locale) => ({
      locale,
      name: locale === "zh" ? "测试产品" : `${locale} test product`,
      shortDescription: `${locale} short description`,
      description: `## ${locale} details\n\nUseful details.`,
      slug: `${locale}-test-product`,
      seoTitle: `${locale} SEO title`,
      metaDescription: `${locale} SEO description`,
      focusKeyword: `${locale} product`,
      seoTags: [`${locale} product`]
    })),
    imageAltSuggestions: locales.map((locale) => ({ locale, alt: `${locale} product image` }))
  };
}

function providerResponse(raw: unknown) {
  return new Response(JSON.stringify({
    choices: [{ message: { content: JSON.stringify(raw) } }]
  }), { status: 200, headers: { "Content-Type": "application/json" } });
}

async function withFetch(mock: typeof fetch, run: () => Promise<void>) {
  const original = globalThis.fetch;
  globalThis.fetch = mock;
  try {
    await run();
  } finally {
    globalThis.fetch = original;
  }
}

async function expectCode(run: () => Promise<unknown>, code: ProductLocalizationErrorCode) {
  await assert.rejects(run, (error: unknown) => {
    assert.equal(error instanceof ProductLocalizationError, true);
    assert.equal((error as ProductLocalizationError).code, code);
    return true;
  });
}

async function main() {
assert.equal(normalizeProductLocalizationRequestId("request_12345678"), "request_12345678");
assert.equal(normalizeProductLocalizationRequestId("bad id"), null);

await expectCode(
  () => generateDeepSeekProductLocalization({ ...settings, deepseek: { ...settings.deepseek, enabled: false } }, input),
  "AI_DISABLED"
);
await expectCode(
  () => generateDeepSeekProductLocalization({ ...settings, deepseek: { ...settings.deepseek, apiKey: "" } }, input),
  "API_KEY_MISSING"
);
await expectCode(
  () => generateDeepSeekProductLocalization({ ...settings, deepseek: { ...settings.deepseek, baseUrl: "file:///tmp/provider" } }, input),
  "INVALID_SETTINGS"
);

await withFetch((async () => {
  throw new TypeError("network unavailable");
}) as typeof fetch, async () => {
  await expectCode(() => generateDeepSeekProductLocalization(settings, input), "PROVIDER_NETWORK_ERROR");
});

await withFetch(((...args: Parameters<typeof fetch>) => new Promise<Response>((_resolve, reject) => {
  const signal = args[1]?.signal;
  signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
})) as typeof fetch, async () => {
  await expectCode(() => generateDeepSeekProductLocalization(settings, input, { timeoutMs: 5 }), "PROVIDER_TIMEOUT");
});

for (const status of [401, 429, 503]) {
  await withFetch((async () => new Response(JSON.stringify({ error: { message: "provider detail" } }), {
    status,
    headers: { "Content-Type": "application/json" }
  })) as typeof fetch, async () => {
    await expectCode(() => generateDeepSeekProductLocalization(settings, input), "PROVIDER_HTTP_ERROR");
  });
}

await withFetch((async () => new Response("not-json", { status: 200 })) as typeof fetch, async () => {
  await expectCode(() => generateDeepSeekProductLocalization(settings, input), "PROVIDER_INVALID_JSON");
});

await withFetch((async () => new Response(JSON.stringify({ choices: [] }), { status: 200 })) as typeof fetch, async () => {
  await expectCode(() => generateDeepSeekProductLocalization(settings, input), "PROVIDER_EMPTY_RESPONSE");
});

await withFetch((async () => new Response(JSON.stringify({
  choices: [{ message: { content: "not-json" } }]
}), { status: 200 })) as typeof fetch, async () => {
  await expectCode(() => generateDeepSeekProductLocalization(settings, input), "PROVIDER_INVALID_JSON");
});

const missingFrench = validRawDraft();
missingFrench.translations = missingFrench.translations.filter((item) => item.locale !== "fr");
assert.throws(
  () => normalizeProductLocalizationDraft(missingFrench),
  (error: unknown) => error instanceof ProductLocalizationError && error.code === "PROVIDER_INVALID_SCHEMA" && /法语/.test(error.message)
);

const fallbackRaw = validRawDraft();
fallbackRaw.translations = fallbackRaw.translations.map((translation) => translation.locale === "zh" ? {
  ...translation,
  slug: "中文路径",
  seoTitle: "",
  metaDescription: "",
  focusKeyword: "",
  seoTags: []
} : translation);
fallbackRaw.imageAltSuggestions = [];
const fallbackDraft = normalizeProductLocalizationDraft(fallbackRaw);
const zhDraft = fallbackDraft.translations.find((translation) => translation.locale === "zh")!;
assert.equal(zhDraft.slug, "zh-product");
assert.equal(zhDraft.seoTitle, zhDraft.name);
assert.equal(Boolean(zhDraft.metaDescription), true);
assert.equal(zhDraft.focusKeyword, zhDraft.name);
assert.deepEqual(zhDraft.seoTags, [zhDraft.name]);
assert.equal(fallbackDraft.imageAltSuggestions.find((item) => item.locale === "zh")?.alt, zhDraft.name);

await withFetch((async () => providerResponse(validRawDraft())) as typeof fetch, async () => {
  const draft = await generateDeepSeekProductLocalization(settings, input);
  assert.equal(draft.translations.length, 6);
  assert.equal(draft.imageAltSuggestions.length, 6);
});

await withFetch((async () => new Response(JSON.stringify({
  choices: [{ message: { content: "{\"ok\":true}" } }]
}), { status: 200 })) as typeof fetch, async () => {
  await testDeepSeekProductLocalizationConnection(settings);
});

console.log("Product AI localization diagnostics tests passed.");
}

void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
