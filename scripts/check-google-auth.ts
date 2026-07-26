import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { AdapterAccount } from "next-auth/adapters";
import {
  evaluateGoogleAccountLink,
  toStoredGoogleAccountData
} from "../src/lib/auth/b2c-auth-adapter";
import {
  getGoogleOAuthConfigurationStatus,
  isGoogleLoginEnabledValue,
  maskGoogleClientId,
  readGoogleOAuthCredentials
} from "../src/lib/auth/google-config-values";
import { evaluateGoogleAuthPolicy } from "../src/lib/auth/google-auth-policy";
import { getSafeInternalCallbackUrl } from "../src/lib/auth/safe-callback-url";

function expectThrow(callback: () => unknown, pattern: RegExp) {
  assert.throws(callback, pattern);
}

function testGoogleConfiguration() {
  assert.equal(
    readGoogleOAuthCredentials({
      ENABLE_GOOGLE_LOGIN: "false",
      GOOGLE_CLIENT_ID: "replace_google_client_id",
      GOOGLE_CLIENT_SECRET: "replace_google_client_secret"
    }),
    null
  );
  assert.equal(
    isGoogleLoginEnabledValue({ ENABLE_GOOGLE_LOGIN: "TRUE" }),
    false
  );
  assert.equal(
    isGoogleLoginEnabledValue({ ENABLE_GOOGLE_LOGIN: " true " }),
    true
  );
  assert.deepEqual(
    readGoogleOAuthCredentials({
      ENABLE_GOOGLE_LOGIN: "true",
      GOOGLE_CLIENT_ID: "client-id.apps.googleusercontent.com",
      GOOGLE_CLIENT_SECRET: "safe-test-secret"
    }),
    {
      clientId: "client-id.apps.googleusercontent.com",
      clientSecret: "safe-test-secret"
    }
  );
  assert.equal(
    maskGoogleClientId("1234567890-abcd.apps.googleusercontent.com"),
    "123456…abcd.apps.googleusercontent.com"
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
      ENABLE_GOOGLE_LOGIN: "true",
      GOOGLE_CLIENT_ID: "client-id.apps.googleusercontent.com",
      GOOGLE_CLIENT_SECRET: "safe-test-secret"
    }).status,
    "ready"
  );
  assert.equal(
    getGoogleOAuthConfigurationStatus({
      ENABLE_GOOGLE_LOGIN: "true",
      GOOGLE_CLIENT_ID: "client-id.apps.googleusercontent.com",
      GOOGLE_CLIENT_SECRET: "safe #= \"quoted\" \\ $value"
    }).status,
    "ready"
  );
  assert.equal(
    getGoogleOAuthConfigurationStatus({
      ENABLE_GOOGLE_LOGIN: "true",
      GOOGLE_CLIENT_ID: "client-id.apps.googleusercontent.com",
      GOOGLE_CLIENT_SECRET: "safe 'single' `tick` $value"
    }).status,
    "ready"
  );
  assert.equal(
    getGoogleOAuthConfigurationStatus({
      ENABLE_GOOGLE_LOGIN: "true",
      GOOGLE_CLIENT_ID: "client-id.apps.googleusercontent.com",
      GOOGLE_CLIENT_SECRET: "unsafe 'single' \"double\" `tick`"
    }).status,
    "invalid_client_secret"
  );
  assert.equal(
    getGoogleOAuthConfigurationStatus({
      ENABLE_GOOGLE_LOGIN: "true",
      GOOGLE_CLIENT_ID: "client-id.apps.googleusercontent.com",
      GOOGLE_CLIENT_SECRET: String.raw`unsafe 'single' \n ` + "`tick` value"
    }).status,
    "invalid_client_secret"
  );

  expectThrow(
    () =>
      readGoogleOAuthCredentials({
        ENABLE_GOOGLE_LOGIN: "true",
        GOOGLE_CLIENT_SECRET: "safe-test-secret"
      }),
    /GOOGLE_CLIENT_ID/
  );
  expectThrow(
    () =>
      readGoogleOAuthCredentials({
        ENABLE_GOOGLE_LOGIN: "true",
        GOOGLE_CLIENT_ID: "not-a-google-client-id",
        GOOGLE_CLIENT_SECRET: "safe-test-secret"
      }),
    /GOOGLE_CLIENT_ID/
  );
  expectThrow(
    () =>
      readGoogleOAuthCredentials({
        ENABLE_GOOGLE_LOGIN: "true",
        GOOGLE_CLIENT_ID: "client-id.apps.googleusercontent.com"
      }),
    /GOOGLE_CLIENT_SECRET/
  );
  expectThrow(
    () =>
      readGoogleOAuthCredentials({
        ENABLE_GOOGLE_LOGIN: "true",
        GOOGLE_CLIENT_ID: "replace_google_client_id",
        GOOGLE_CLIENT_SECRET: "safe-test-secret"
      }),
    /GOOGLE_CLIENT_ID/
  );
}

function testSafeCallbacks() {
  const customerOptions = {
    allowAdmin: false,
    fallbackUrl: "/zh/account"
  };
  const adminOptions = {
    allowAdmin: true,
    fallbackUrl: "/account"
  };

  assert.equal(
    getSafeInternalCallbackUrl("/zh/account", customerOptions),
    "/zh/account"
  );
  assert.equal(
    getSafeInternalCallbackUrl("/en/orders?status=paid", customerOptions),
    "/en/orders?status=paid"
  );
  assert.equal(
    getSafeInternalCallbackUrl("/cart#checkout", customerOptions),
    "/cart#checkout"
  );

  [
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/admin",
    "/admin/users",
    "/zh/admin",
    "/en/admin/users",
    "/en/admin/orders",
    "/%2f%2fevil.example",
    "/%5cevil.example",
    "/%252f%252fevil.example",
    "",
    null
  ].forEach((candidate) => {
    assert.equal(
      getSafeInternalCallbackUrl(candidate, customerOptions),
      "/zh/account"
    );
  });

  assert.equal(
    getSafeInternalCallbackUrl("/admin", adminOptions),
    "/admin"
  );
  assert.equal(
    getSafeInternalCallbackUrl("/admin/products", adminOptions),
    "/admin/products"
  );
  assert.equal(
    getSafeInternalCallbackUrl("/zh/admin/users", adminOptions),
    "/zh/admin/users"
  );
}

const activeCustomer = {
  id: "customer-1",
  email: "customer@example.com",
  role: "customer",
  status: "active"
};

function policyInput(
  overrides: Partial<Parameters<typeof evaluateGoogleAuthPolicy>[0]> = {}
) {
  return {
    email: " Customer@Example.com ",
    emailVerified: true,
    providerAccountId: "google-sub-1",
    profileSubject: "google-sub-1",
    linkedUser: null,
    emailUser: null,
    ...overrides
  };
}

function testGooglePolicy() {
  assert.deepEqual(evaluateGoogleAuthPolicy(policyInput()), {
    allowed: true,
    mode: "new_user",
    normalizedEmail: "customer@example.com",
    providerAccountId: "google-sub-1"
  });
  assert.equal(
    evaluateGoogleAuthPolicy(
      policyInput({ linkedUser: activeCustomer })
    ).allowed,
    true
  );
  assert.equal(
    evaluateGoogleAuthPolicy(
      policyInput({
        emailUser: {
          ...activeCustomer,
          googleProviderAccountIds: []
        }
      })
    ).allowed,
    true
  );
  assert.deepEqual(
    evaluateGoogleAuthPolicy(
      policyInput({
        linkedUser: { ...activeCustomer, status: "disabled" }
      })
    ),
    { allowed: false, reason: "user_not_eligible" }
  );
  assert.deepEqual(
    evaluateGoogleAuthPolicy(
      policyInput({
        linkedUser: { ...activeCustomer, role: "super_admin" }
      })
    ),
    { allowed: false, reason: "user_not_eligible" }
  );
  assert.deepEqual(
    evaluateGoogleAuthPolicy(
      policyInput({
        emailUser: {
          ...activeCustomer,
          status: "disabled",
          googleProviderAccountIds: []
        }
      })
    ),
    { allowed: false, reason: "user_not_eligible" }
  );
  assert.deepEqual(
    evaluateGoogleAuthPolicy(
      policyInput({
        emailUser: {
          ...activeCustomer,
          role: "super_admin",
          googleProviderAccountIds: []
        }
      })
    ),
    { allowed: false, reason: "user_not_eligible" }
  );
  assert.deepEqual(
    evaluateGoogleAuthPolicy(policyInput({ emailVerified: false })),
    { allowed: false, reason: "unverified_email" }
  );
  assert.deepEqual(evaluateGoogleAuthPolicy(policyInput({ email: null })), {
    allowed: false,
    reason: "missing_email"
  });
  assert.deepEqual(
    evaluateGoogleAuthPolicy(
      policyInput({
        emailUser: {
          ...activeCustomer,
          googleProviderAccountIds: ["different-google-sub"]
        }
      })
    ),
    { allowed: false, reason: "different_google_account" }
  );
}

function testAccountLinkPolicyAndTokenMinimization() {
  assert.equal(
    evaluateGoogleAccountLink({
      targetUser: activeCustomer,
      targetUserId: activeCustomer.id,
      providerAccountOwnerUserId: activeCustomer.id,
      existingGoogleProviderAccountId: "google-sub-1",
      providerAccountId: "google-sub-1"
    }),
    "existing"
  );
  assert.equal(
    evaluateGoogleAccountLink({
      targetUser: activeCustomer,
      targetUserId: activeCustomer.id,
      providerAccountOwnerUserId: "another-user",
      existingGoogleProviderAccountId: null,
      providerAccountId: "google-sub-1"
    }),
    "provider_account_conflict"
  );
  assert.equal(
    evaluateGoogleAccountLink({
      targetUser: activeCustomer,
      targetUserId: activeCustomer.id,
      providerAccountOwnerUserId: null,
      existingGoogleProviderAccountId: "different-google-sub",
      providerAccountId: "google-sub-1"
    }),
    "different_google_account"
  );

  const stored = toStoredGoogleAccountData({
    userId: activeCustomer.id,
    type: "oidc",
    provider: "google",
    providerAccountId: "google-sub-1",
    access_token: "must-not-be-stored",
    refresh_token: "must-not-be-stored",
    id_token: "must-not-be-stored"
  } as AdapterAccount);

  assert.deepEqual(stored, {
    userId: activeCustomer.id,
    type: "oidc",
    provider: "google",
    providerAccountId: "google-sub-1"
  });
  [
    "accessToken",
    "refreshToken",
    "idToken",
    "access_token",
    "refresh_token",
    "id_token"
  ].forEach((key) => assert.equal(key in stored, false));
}

function testSourceBoundaries() {
  const authSource = readFileSync(resolve("src/auth.ts"), "utf8");
  const adapterSource = readFileSync(
    resolve("src/lib/auth/b2c-auth-adapter.ts"),
    "utf8"
  );
  const loginPageSource = readFileSync(
    resolve("src/app/[locale]/login/page.tsx"),
    "utf8"
  );
  const auditSource = readFileSync(
    resolve("src/lib/auth/google-auth-audit.ts"),
    "utf8"
  );
  const rateLimitSource = readFileSync(
    resolve("src/lib/auth/login-rate-limit.ts"),
    "utf8"
  );

  assert.match(authSource, /scope: "openid profile email"/);
  assert.doesNotMatch(authSource, /offline_access/);
  assert.match(authSource, /account\(\)\s*\{\s*return \{\};/);
  assert.doesNotMatch(
    adapterSource.match(/data:\s*\{[\s\S]*?\}\s*,\s*select:/)?.[0] ?? "",
    /accessToken|refreshToken|idToken/
  );
  assert.match(loginPageSource, /!isAdminCallback/);
  assert.doesNotMatch(auditSource, /loginAttempt|recordLoginSuccess|recordLoginFailure/);
  assert.doesNotMatch(auditSource, /ipAddress:\s*["']unknown["']/);
  assert.doesNotMatch(auditSource, /@\/lib\/admin\/audit-log/);
  assert.match(auditSource, /prisma\.auditLog\.create/);
  assert.match(auditSource, /catch \(error\)/);
  assert.match(auditSource, /ipAddress:\s*null/);
  assert.match(auditSource, /userAgent:\s*null/);
  assert.match(
    rateLimitSource,
    /in:\s*\["missing_credentials",\s*"invalid_credentials"\]/
  );
}

function testLocalizedMessages() {
  const locales = ["zh", "en", "es", "fr", "ru", "ar"];
  const requiredKeys = [
    "continueWithGoogle",
    "orContinueWithEmail",
    "googleSignInPending",
    "googleSignInFailed",
    "googleAccountNotLinked",
    "googleSignInUnavailable",
    "googleCartMergeWarning",
    "completingSignIn"
  ];

  const authKeySets = locales.map((locale) => {
    const messages = JSON.parse(
      readFileSync(resolve(`messages/${locale}.json`), "utf8")
    ) as { auth?: Record<string, unknown> };
    requiredKeys.forEach((key) => {
      assert.equal(typeof messages.auth?.[key], "string");
      assert.notEqual(messages.auth?.[key], "");
    });
    return Object.keys(messages.auth ?? {}).sort();
  });

  authKeySets.slice(1).forEach((keys) => {
    assert.deepEqual(keys, authKeySets[0]);
  });
}

function main() {
  testGoogleConfiguration();
  testSafeCallbacks();
  testGooglePolicy();
  testAccountLinkPolicyAndTokenMinimization();
  testSourceBoundaries();
  testLocalizedMessages();
  console.log("Google OAuth checks passed.");
}

main();
