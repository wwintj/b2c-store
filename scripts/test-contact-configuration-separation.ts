import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  defaultContactSettings,
  mergeContactChannelSettings,
  mergeContactPageSettings,
  mergeFloatingContactSettings
} from "../src/lib/settings/contact-settings";

async function run() {
  const current = structuredClone(defaultContactSettings);
  current.notificationEnabled = true;
  current.recipientEmail = "notifications@example.com";
  current.companyName = "Existing brand";
  current.page.locales.en.title = "Existing contact page";
  current.floating.whatsappEnabled = true;

  const pageNext = structuredClone(current.page);
  pageNext.locales.en.title = "Updated contact page";
  const pageMerged = mergeContactPageSettings(current, pageNext);
  assert.equal(pageMerged.companyName, "Existing brand");
  assert.equal(pageMerged.notificationEnabled, true);
  assert.equal(pageMerged.recipientEmail, "notifications@example.com");
  assert.equal(pageMerged.floating.whatsappEnabled, true);

  const channelsMerged = mergeContactChannelSettings(current, { companyName: "Updated brand", contactEmail: "hello@example.com" });
  assert.equal(channelsMerged.page.locales.en.title, "Existing contact page");
  assert.equal(channelsMerged.floating.whatsappEnabled, true);
  assert.equal(channelsMerged.notificationEnabled, true);

  const floatingNext = { ...current.floating, enabled: false, phoneEnabled: false };
  const floatingMerged = mergeFloatingContactSettings(current, floatingNext);
  assert.equal(floatingMerged.companyName, "Existing brand");
  assert.equal(floatingMerged.page.locales.en.title, "Existing contact page");
  assert.equal(floatingMerged.recipientEmail, "notifications@example.com");

  const [pageForm, channelForm, floatingForm, actions, contactPage, contactForm, shell, contactAction, pageRoute, channelRoute, floatingRoute, aboutPage, aboutAction, basicsForm, basicsAction] = await Promise.all([
    readFile("src/components/admin/contact-settings-form.tsx", "utf8"),
    readFile("src/components/admin/contact-channels-settings-form.tsx", "utf8"),
    readFile("src/components/admin/floating-contact-settings-form.tsx", "utf8"),
    readFile("src/lib/settings/contact-settings-actions.ts", "utf8"),
    readFile("src/components/storefront/page-content.tsx", "utf8"),
    readFile("src/components/contact/contact-form.tsx", "utf8"),
    readFile("src/components/storefront-shell.tsx", "utf8"),
    readFile("src/lib/contact-actions.ts", "utf8"),
    readFile("src/app/admin/content/contact-us/page.tsx", "utf8"),
    readFile("src/app/admin/settings/contact-channels/page.tsx", "utf8"),
    readFile("src/app/admin/settings/floating-contact/page.tsx", "utf8"),
    readFile("src/components/admin/about-map-settings-form.tsx", "utf8"),
    readFile("src/lib/settings/about-settings-actions.ts", "utf8"),
    readFile("src/components/admin/site-settings-form.tsx", "utf8"),
    readFile("src/lib/settings/site-settings-actions.ts", "utf8")
  ]);

  for (const forbidden of ["notificationEnabled", "recipientEmail", "smtp", "gmail", "telegram"]) {
    assert.equal(pageForm.includes(forbidden), false, `Contact page form must not edit ${forbidden}`);
  }
  assert(pageForm.includes("/admin/notifications"));
  assert(pageForm.includes("routing.locales.map"), "all six configured locales must be rendered");
  assert(pageForm.includes("AdminToast"));
  assert(channelForm.includes("HeaderBrandingMediaPicker"));
  assert(channelForm.includes("wechatQrUrl"));
  assert(floatingForm.includes("请先配置 WhatsApp 号码"));
  assert(actions.includes("mergeContactPageSettings"));
  assert(actions.includes("mergeContactChannelSettings"));
  assert(actions.includes("mergeFloatingContactSettings"));
  assert(actions.includes("requireSuperAdmin(\"/admin/settings/contact-channels\")"));
  assert(actions.includes("requireSuperAdmin(\"/admin/settings/floating-contact\")"));
  assert(actions.includes("update_contact_page_settings"));
  assert(actions.includes("update_contact_channels_settings"));
  assert(actions.includes("update_floating_contact_settings"));
  assert(pageRoute.includes("requireSuperAdmin"));
  assert(channelRoute.includes("requireSuperAdmin"));
  assert(floatingRoute.includes("requireSuperAdmin"));
  assert(contactPage.includes("getLocalizedContactPageSettings"));
  assert(contactForm.includes("successModalOpen"), "successful submissions must retain the confirmation modal");
  assert(contactPage.includes("settings.address || aboutMapSettings.address"));
  assert(shell.includes("resolveFooterContactInfo"));
  assert(shell.includes("footerContactInfo.companyName"));
  assert.equal(shell.includes("footer.companyName || settings.frontendSiteName"), false);
  assert(shell.includes("contactSettings.floating.enabled"));
  assert(shell.includes("Boolean(phoneHref)"));
  assert(shell.includes("Boolean(whatsappHref)"));
  assert(shell.includes("Boolean(contactSettings.wechatId || contactSettings.wechatQrUrl)"));
  assert(contactAction.includes("sendLeadNotificationIfEnabled(\"new_message\""), "notification delivery must remain intact");
  assert(contactAction.includes("settings.page.fields.requirePhone"), "server validation must follow page field settings");
  assert.equal(aboutPage.includes('name="address"'), false, "About map must not edit another address");
  assert(aboutAction.includes("const address = current.address"), "legacy About address must be preserved");
  for (const field of ["footerCompanyName", "footerContactEmail", "footerPhone", "footerAddress"]) {
    assert.equal(basicsForm.includes(`name=\"${field}\"`), false, `${field} duplicate editor must be removed`);
    const basicsMerge = basicsAction.slice(basicsAction.indexOf("function mergeFooterBasics"), basicsAction.indexOf("function upsertSystemSetting"));
    assert.equal(basicsMerge.includes(`formData.get(\"${field}\")`), false, `${field} must not be reset by basics save`);
  }
  console.log("Contact configuration separation tests passed.");
}

run().catch((error) => { console.error(error); process.exitCode = 1; });
