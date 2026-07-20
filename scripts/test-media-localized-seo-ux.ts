import assert from "node:assert/strict";
import {
  getDirtyMediaSeoLocales,
  mediaSeoEntryForLocale,
  mergeMediaLocalizedSeoEntries,
  mergeMediaSeoAiDrafts,
  validateMediaSeoEntries,
  type MediaLocalizedSeo
} from "../src/lib/media-localized-seo";

const saved: MediaLocalizedSeo = {
  en: { alt: "English alt", title: "English title", caption: "", description: "English description" },
  zh: { alt: "中文 ALT", title: "中文标题", caption: "中文图注", description: "中文描述" },
  es: { alt: "Alt español", title: "", caption: "", description: "" }
};

const merged = mergeMediaLocalizedSeoEntries(saved, {
  en: { alt: "Updated alt", title: "Updated title", caption: "Updated caption", description: "Updated description" },
  fr: { alt: "Alt français", title: "Titre français", caption: "", description: "Description française" }
});
assert.equal(mediaSeoEntryForLocale(merged, "en").alt, "Updated alt", "submitted locale should update");
assert.equal(mediaSeoEntryForLocale(merged, "zh").alt, "中文 ALT", "unsubmitted locale must remain unchanged");
assert.equal(mediaSeoEntryForLocale(merged, "fr").title, "Titre français", "new locale should merge");

const invalid = validateMediaSeoEntries({
  en: { alt: "Valid", title: "", caption: "", description: "" },
  fr: { alt: "Valid", title: "", caption: "x".repeat(5001), description: "" }
});
assert.equal(invalid.valid, false, "one invalid locale must fail the whole batch");
assert.ok(invalid.localeErrors.fr?.caption, "validation should map errors to the failing locale and field");

const unknownLocale = validateMediaSeoEntries({ de: { alt: "Nicht erlaubt" } });
assert.equal(unknownLocale.valid, false, "unsupported locales must be rejected");
assert.deepEqual(unknownLocale.invalidLocales, ["de"]);

const drafts = mergeMediaLocalizedSeoEntries(saved, {
  en: { ...mediaSeoEntryForLocale(saved, "en"), alt: "Unsaved English alt" },
  fr: { alt: "Nouveau", title: "", caption: "", description: "" }
});
assert.deepEqual(getDirtyMediaSeoLocales(drafts, saved, ["en", "zh", "es", "fr"]), ["en", "fr"], "dirty state should be calculated per locale");

const aiTranslations = [
  { locale: "es" as const, seo: { alt: "AI alt", title: "AI title", caption: "AI caption", description: "AI description" } },
  { locale: "fr" as const, seo: { alt: "ALT IA", title: "Titre IA", caption: "Légende IA", description: "Description IA" } }
];
const fillOnly = mergeMediaSeoAiDrafts({ current: saved, translations: aiTranslations, selectedLocales: ["es", "fr"], overwrite: false });
assert.equal(mediaSeoEntryForLocale(fillOnly, "es").alt, "Alt español", "fill mode must preserve existing target content");
assert.equal(mediaSeoEntryForLocale(fillOnly, "es").title, "AI title", "fill mode should populate empty fields");
assert.equal(mediaSeoEntryForLocale(fillOnly, "fr").alt, "ALT IA", "fill mode should populate an empty locale");

const overwrite = mergeMediaSeoAiDrafts({ current: saved, translations: aiTranslations, selectedLocales: ["es"], overwrite: true });
assert.equal(mediaSeoEntryForLocale(overwrite, "es").alt, "AI alt", "overwrite mode should replace existing content");
assert.equal(mediaSeoEntryForLocale(overwrite, "fr").alt, "", "unselected AI targets must not be applied");
assert.equal(mediaSeoEntryForLocale(overwrite, "zh").alt, "中文 ALT", "AI merge must preserve unrelated manual content");

console.log("Media localized SEO UX tests passed.");
