import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  getGoogleOAuthConfigurationStatus,
  maskGoogleClientId
} from "../src/lib/auth/google-config-values";
import {
  adminNav,
  findActiveAdminItemHref,
  findActiveAdminSectionId
} from "../src/lib/admin/admin-navigation";

async function run() {
  assert.equal(
    maskGoogleClientId("1234567890-abcd.apps.googleusercontent.com"),
    "123456…abcd.apps.googleusercontent.com"
  );
  assert.deepEqual(
    getGoogleOAuthConfigurationStatus({
      ENABLE_GOOGLE_LOGIN: "true",
      GOOGLE_CLIENT_ID: "1234567890-abcd.apps.googleusercontent.com",
      GOOGLE_CLIENT_SECRET: "safe-google-secret-123456"
    }),
    {
      enabled: true,
      clientIdConfigured: true,
      maskedClientId: "123456…abcd.apps.googleusercontent.com",
      clientSecretConfigured: true,
      status: "ready"
    }
  );
  assert.equal(
    getGoogleOAuthConfigurationStatus({
      ENABLE_GOOGLE_LOGIN: "true",
      GOOGLE_CLIENT_ID: "replace_google_client_id",
      GOOGLE_CLIENT_SECRET: "replace_google_client_secret"
    }).status,
    "placeholder"
  );
  assert.equal(
    getGoogleOAuthConfigurationStatus({
      ENABLE_GOOGLE_LOGIN: "true"
    }).status,
    "missing_variables"
  );

  const [page, copyButton, serverConfig] = await Promise.all([
    readFile("src/app/admin/settings/authentication/page.tsx", "utf8"),
    readFile("src/components/admin/copy-google-callback-button.tsx", "utf8"),
    readFile("src/lib/auth/google-config.ts", "utf8")
  ]);

  assert(page.includes('requireSuperAdmin("/admin/settings/authentication")'));
  assert(page.includes('export const dynamic = "force-dynamic"'));
  assert(page.includes("Authorized JavaScript origin"));
  assert(page.includes("Authorized redirect URI"));
  assert(page.includes("CopyGoogleCallbackButton"));
  assert(page.includes('href="/login"'));
  assert(!page.includes("process.env"));
  assert(!page.includes("GOOGLE_CLIENT_SECRET"));
  assert(copyButton.includes("navigator.clipboard.writeText(callbackUri)"));
  assert(copyButton.includes("AdminToast"));
  assert(!copyButton.includes("Client Secret"));
  assert(serverConfig.includes('import "server-only"'));
  assert(serverConfig.includes("getGoogleOAuthConfigurationStatus(process.env)"));
  assert(serverConfig.includes('const authorizedOrigin = `https://${configuredUrl.host}`'));
  assert(!serverConfig.includes("clientSecret:"));

  const siteConfig = adminNav.find((section) => section.id === "site-config");
  assert(siteConfig?.items.some(
    (item) => item.href === "/admin/settings/authentication" && item.label === "登录与注册"
  ));
  assert.equal(findActiveAdminItemHref("/admin/settings/authentication"), "/admin/settings/authentication");
  assert.equal(findActiveAdminSectionId("/admin/settings/authentication"), "site-config");

  const serialized = JSON.stringify(getGoogleOAuthConfigurationStatus({
    ENABLE_GOOGLE_LOGIN: "true",
    GOOGLE_CLIENT_ID: "1234567890-abcd.apps.googleusercontent.com",
    GOOGLE_CLIENT_SECRET: "secret-must-never-be-serialized"
  }));
  assert(!serialized.includes("secret-must-never-be-serialized"));

  console.log("Admin Google authentication checks passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
