import "server-only";

import {
  isGoogleLoginEnabledValue,
  readGoogleOAuthCredentials
} from "@/lib/auth/google-config-values";

export function isGoogleLoginEnabled() {
  return isGoogleLoginEnabledValue(process.env);
}

export function getGoogleOAuthCredentials() {
  return readGoogleOAuthCredentials(process.env);
}

export function assertGoogleOAuthConfiguration() {
  return getGoogleOAuthCredentials();
}
