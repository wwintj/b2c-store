import "server-only";

import {
  getGoogleOAuthConfigurationStatus,
  isGoogleLoginEnabledValue,
  readGoogleOAuthCredentials
} from "@/lib/auth/google-config-values";
import { getPublicSiteUrl } from "@/lib/site-url";

export function isGoogleLoginEnabled() {
  return isGoogleLoginEnabledValue(process.env);
}

export function getGoogleOAuthCredentials() {
  return readGoogleOAuthCredentials(process.env);
}

export function assertGoogleOAuthConfiguration() {
  return getGoogleOAuthCredentials();
}

export function getGoogleOAuthAdminStatus() {
  const siteUrl = getPublicSiteUrl();
  const configuration = getGoogleOAuthConfigurationStatus(process.env);
  const configuredUrl = new URL(siteUrl);
  const authorizedOrigin = `https://${configuredUrl.host}`;

  return {
    ...configuration,
    siteUrl,
    domain: configuredUrl.host,
    authorizedOrigin,
    callbackUri: `${authorizedOrigin}/api/auth/callback/google`
  };
}
