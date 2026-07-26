import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { adminNav } from "../src/lib/admin/admin-navigation";

async function run() {
  const [overview, languages] = await Promise.all([
    readFile("src/app/admin/settings/page.tsx", "utf8"),
    readFile("src/app/admin/settings/languages/page.tsx", "utf8")
  ]);
  const siteConfig = adminNav.find((section) => section.id === "site-config");

  assert.deepEqual(siteConfig?.items.map((item) => [item.href, item.label]), [
    ["/admin/settings", "站点配置概览"],
    ["/admin/settings/site", "基础设置"],
    ["/admin/settings/contact-channels", "联系方式"],
    ["/admin/settings/floating-contact", "浮动联系按钮"],
    ["/admin/settings/languages", "语言设置"],
    ["/admin/settings/authentication", "登录与注册"],
    ["/admin/settings/ai-content", "AI 内容生成"],
    ["/admin/settings/analytics", "数据统计与集成"],
    ["/admin/settings/header", "Header 导航"],
    ["/admin/settings/footer", "Footer 页脚"]
  ]);
  assert.equal(adminNav.flatMap((section) => section.items).filter((item) => item.label === "AI 内容生成").length, 1);
  assert.deepEqual(siteConfig?.items.find((item) => item.href === "/admin/settings/ai-content")?.activePrefixes, [
    "/admin/seo/ai-localization"
  ]);
  assert(overview.includes('href: "/admin/settings/ai-content"'));
  assert(overview.includes("getAiLocalizationSettings"));
  assert(overview.includes("toPublicAiLocalizationSettings"));
  assert(overview.includes('aiSettings.deepseek.enabled ? "已启用" : "已停用"'));
  assert(overview.includes('aiSettings.deepseek.hasApiKey ? "API Key 已配置" : "API Key 未配置"'));
  assert(overview.includes("aiSettings.deepseek.model"));
  assert(!overview.includes("aiSettings.deepseek.apiKey}"), "overview must not render the API key");
  assert(!overview.includes("testAiLocalizationConnection"), "overview must not run a connection test");
  assert(languages.includes("AI 多语言草稿由“AI 内容生成”统一配置。"));
  assert(languages.includes('href="/admin/settings/ai-content"'));

  console.log("Site configuration workspace tests passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
