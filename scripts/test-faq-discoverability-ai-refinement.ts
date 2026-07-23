import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  defaultFooterSettings,
  defaultHeaderNavigationItems,
  ensureFaqFooterLink,
  ensureFaqHeaderNavigationItem,
  type FooterConfig,
  type HeaderNavigationItem
} from "../src/lib/settings/site-settings";
import { buildStorefrontNavigation } from "../src/lib/storefront-navigation";
import { localePathFor } from "../src/i18n/locale-detection";
import {
  normalizeFaqAiDraft,
  normalizeFaqCategoryAiDraft
} from "../src/lib/ai/deepseek-faq-localization";

async function run() {
  const defaultFaq = defaultHeaderNavigationItems.find((item) => item.href === "/faq");
  assert.ok(defaultFaq?.enabled, "FAQ must be enabled in default Header navigation");
  assert.equal(defaultFaq.sortOrder, 45);
  assert.deepEqual(
    defaultHeaderNavigationItems.map((item) => item.href),
    ["/products", "/about-us", "/blog", "/faq", "/contact-us"]
  );

  const oldHeader: HeaderNavigationItem[] = defaultHeaderNavigationItems.filter((item) => item.href !== "/faq");
  const normalizedHeader = ensureFaqHeaderNavigationItem(oldHeader);
  assert.equal(normalizedHeader.filter((item) => item.href === "/faq").length, 1);
  assert.equal(ensureFaqHeaderNavigationItem(normalizedHeader).filter((item) => item.href === "/faq").length, 1);
  const disabledFaq = normalizedHeader.map((item) => item.href === "/faq" ? { ...item, enabled: false } : item);
  assert.equal(ensureFaqHeaderNavigationItem(disabledFaq).find((item) => item.href === "/faq")?.enabled, false);
  assert.equal(ensureFaqHeaderNavigationItem([{ ...oldHeader[0], labelZh: "自定义产品" }])[0].labelZh, "自定义产品");
  const allDisabledNavigation = buildStorefrontNavigation({
    configuredItems: normalizedHeader.map((item) => ({ ...item, enabled: false })),
    locale: "en",
    labels: {
      home: "Home",
      products: "Products",
      about: "About Us",
      blog: "Blog",
      faq: "FAQ",
      contact: "Contact Us"
    }
  });
  assert.deepEqual(allDisabledNavigation.map((item) => item.href), [localePathFor("/", "en")]);

  const storefrontNavigation = buildStorefrontNavigation({
    configuredItems: normalizedHeader,
    locale: "zh",
    labels: {
      home: "首页",
      products: "产品",
      about: "关于我们",
      blog: "博客",
      faq: "常见问题",
      contact: "联系我们"
    }
  });
  assert.equal(storefrontNavigation.find((item) => item.href.endsWith("/faq"))?.label, "常见问题");
  assert.equal(
    storefrontNavigation.find((item) => item.href.endsWith("/faq"))?.href,
    localePathFor("/faq", "zh")
  );

  const customerService = defaultFooterSettings.footerConfig.columns.find((column) => column.id === "customer-service");
  assert.ok(customerService);
  assert.deepEqual(
    customerService.links.map((link) => link.href),
    ["/contact-us", "/faq", "/account", "/account/orders"]
  );
  const oldFooter: FooterConfig = {
    columns: defaultFooterSettings.footerConfig.columns.map((column) => (
      column.id === "customer-service"
        ? { ...column, links: column.links.filter((link) => link.href !== "/faq") }
        : column
    ))
  };
  const normalizedFooter = ensureFaqFooterLink(oldFooter);
  assert.equal(
    normalizedFooter.columns.find((column) => column.id === "customer-service")?.links.filter((link) => link.href === "/faq").length,
    1
  );
  assert.equal(
    ensureFaqFooterLink(normalizedFooter).columns.find((column) => column.id === "customer-service")?.links.filter((link) => link.href === "/faq").length,
    1
  );
  const disabledFooter: FooterConfig = {
    columns: normalizedFooter.columns.map((column) => ({
      ...column,
      links: column.links.map((link) => link.href === "/faq" ? { ...link, enabled: false } : link)
    }))
  };
  assert.equal(
    ensureFaqFooterLink(disabledFooter).columns.find((column) => column.id === "customer-service")?.links.find((link) => link.href === "/faq")?.enabled,
    false
  );
  const withoutCustomerService: FooterConfig = {
    columns: oldFooter.columns.filter((column) => column.id !== "customer-service")
  };
  assert.deepEqual(ensureFaqFooterLink(withoutCustomerService), withoutCustomerService);

  const messageLabels = {
    zh: "常见问题",
    en: "FAQ",
    es: "Preguntas frecuentes",
    fr: "FAQ",
    ru: "Частые вопросы",
    ar: "الأسئلة الشائعة"
  };
  for (const [locale, expected] of Object.entries(messageLabels)) {
    const messages = JSON.parse(await readFile(`messages/${locale}.json`, "utf8")) as { nav: { faq: string } };
    assert.equal(messages.nav.faq, expected);
  }

  const sameFaq = normalizeFaqAiDraft({
    locale: "zh",
    question: "如何付款？",
    answer: "第一行  \r\n第二行",
    changed: true,
    changeSummary: ["调整了表达"]
  }, "optimize_current", "zh", {
    question: "如何付款？ ",
    answer: "第一行\n第二行"
  });
  assert.equal(sameFaq.changed, false, "server must override an incorrect AI changed flag");
  assert.deepEqual(sameFaq.changedFields, []);

  const changedFaq = normalizeFaqAiDraft({
    locale: "fr",
    question: "Comment payer ?",
    answer: "Vous pouvez payer en ligne.",
    changed: true,
    changeSummary: ["Correction de la ponctuation"]
  }, "optimize_current", "fr", {
    question: "Comment payer",
    answer: "Vous pouvez payer en ligne."
  });
  assert.equal(changedFaq.changed, true);
  assert.deepEqual(changedFaq.changedFields, ["question"]);
  assert.throws(() => normalizeFaqAiDraft({
    locale: "en",
    question: "Question",
    answer: "Answer",
    changed: true
  }, "optimize_current", "en", { question: "Old", answer: "Answer" }), /changeSummary/);

  const sameCategory = normalizeFaqCategoryAiDraft({
    locale: "en",
    name: "Shipping",
    description: "Delivery questions",
    changed: true,
    changeSummary: []
  }, "optimize_current", "en", {
    name: "Shipping",
    description: "Delivery questions "
  });
  assert.equal(sameCategory.changed, false);

  const [
    shellSource,
    assistantSource,
    actionSource,
    providerSource,
    itemFormSource,
    categoryFormSource,
    homepageSource,
    homepageContentSource
  ] = await Promise.all([
    readFile("src/components/storefront-shell.tsx", "utf8"),
    readFile("src/components/admin/faq-ai-assistants.tsx", "utf8"),
    readFile("src/lib/admin/faq-ai-actions.ts", "utf8"),
    readFile("src/lib/ai/deepseek-faq-localization.ts", "utf8"),
    readFile("src/components/admin/faq-item-form.tsx", "utf8"),
    readFile("src/components/admin/faq-category-manager.tsx", "utf8"),
    readFile("src/app/[locale]/page.tsx", "utf8"),
    readFile("src/lib/homepage-content.ts", "utf8")
  ]);

  assert.ok(shellSource.includes("navigationItems={navigationItems}"), "mobile Header must receive shared navigation");
  assert.ok(shellSource.includes("navigationItems.map"), "desktop Header must use shared navigation");
  assert.ok(assistantSource.includes("生成全部语言的源语言"));
  assert.ok(assistantSource.includes("生成全部语言时仅填充空白字段"));
  assert.ok(assistantSource.includes('generate("optimize_current")'));
  assert.ok(assistantSource.includes("未检测到可见变化"));
  assert.ok(assistantSource.includes("本次优化点"));
  assert.ok(assistantSource.includes("优化前"));
  assert.ok(assistantSource.includes("优化后"));
  assert.ok(assistantSource.includes("AI 优化草稿已应用，尚未保存"));
  assert.ok(!assistantSource.includes("生成全部六语言"));
  assert.ok(actionSource.includes('mode === "optimize_current" ? targetLocale : selectedSourceLocale'));
  assert.ok(providerSource.includes("Do not mechanically replace synonyms"));
  assert.ok(providerSource.includes("Do not change facts, amounts, times"));
  assert.ok(providerSource.includes("return it unchanged with changed=false"));
  assert.ok(!itemFormSource.includes("●"));
  assert.ok(!itemFormSource.includes("○"));
  assert.ok(!categoryFormSource.includes("●"));
  assert.ok(!categoryFormSource.includes("○"));
  assert.ok(itemFormSource.includes("多语言 FAQ 内容"));
  assert.ok(homepageSource.includes("contactCtaEnabled"));
  assert.ok(!homepageContentSource.includes("faqEnabled"), "homepage configuration must not gain an FAQ section");

  console.log("FAQ discoverability and AI refinement tests passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
