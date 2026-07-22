import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function run() {
  const [page, legacyPage, form, actions, navigation] = await Promise.all([
    readFile("src/app/admin/settings/ai-content/page.tsx", "utf8"),
    readFile("src/app/admin/seo/ai-localization/page.tsx", "utf8"),
    readFile("src/components/admin/ai-localization-settings-form.tsx", "utf8"),
    readFile("src/lib/settings/ai-localization-settings-actions.ts", "utf8"),
    readFile("src/lib/admin/admin-navigation.ts", "utf8")
  ]);

  for (const expected of [
    'title="AI 内容生成设置"',
    'callbackUrl="/admin/settings/ai-content"',
    "AiLocalizationSettingsForm",
    "getAiLocalizationSettings",
    "toPublicAiLocalizationSettings",
    "产品、博客、分类、媒体 SEO 和邮件订阅"
  ]) assert(page.includes(expected), `new AI settings page must include ${expected}`);

  assert(legacyPage.includes('redirect("/admin/settings/ai-content")'));
  for (const obsolete of ["AdminShell", "AiLocalizationSettingsForm", "getAiLocalizationSettings"]) {
    assert(!legacyPage.includes(obsolete), `legacy route must not render ${obsolete}`);
  }

  for (const expected of [
    "DeepSeek AI 内容生成",
    "启用 DeepSeek AI 内容生成",
    "DeepSeek API Key",
    "模型",
    "Base URL",
    "术语表 / 需保留的术语",
    "保存 AI 内容生成设置",
    "测试 DeepSeek 连接",
    "AI 内容生成设置已保存。",
    "AI 内容生成设置保存失败，请稍后再试。"
  ]) assert(form.includes(expected), `AI settings form must include ${expected}`);

  for (const obsolete of [
    "AI 多语言与 SEO 生成",
    "DeepSeek AI Localization",
    "Enable DeepSeek",
    "保存 AI Localization 设置"
  ]) {
    assert(!form.includes(obsolete), `AI settings form must not include ${obsolete}`);
    assert(!navigation.includes(obsolete), `navigation must not include ${obsolete}`);
  }

  assert(actions.includes('requireSuperAdmin("/admin/settings/ai-content")'));
  assert(actions.includes('revalidatePath("/admin/settings/ai-content")'));
  assert(actions.includes("getAiLocalizationSettings()"), "blank API key behavior must continue merging current settings");
  assert(actions.includes("finalSecret("), "explicit retain/clear API key behavior must remain intact");
  assert(actions.includes("testAiLocalizationConnection"));

  console.log("AI content settings route tests passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
