export type GoogleOAuthEnvironment = {
  [key: string]: string | undefined;
  ENABLE_GOOGLE_LOGIN?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
};

export type GoogleOAuthCredentials = {
  clientId: string;
  clientSecret: string;
};

export type GoogleOAuthConfigurationStatus =
  | "ready"
  | "disabled"
  | "missing_variables"
  | "placeholder"
  | "invalid_client_id"
  | "invalid_client_secret";

export type PublicGoogleOAuthConfiguration = {
  enabled: boolean;
  clientIdConfigured: boolean;
  maskedClientId: string | null;
  clientSecretConfigured: boolean;
  status: GoogleOAuthConfigurationStatus;
};

const placeholderValues = new Set([
  "replace_google_client_id",
  "replace_google_client_secret",
  "your_google_client_id",
  "your_google_client_secret"
]);

export function isGoogleOAuthPlaceholder(value: string) {
  const normalized = value.trim().toLowerCase();
  return (
    placeholderValues.has(normalized) ||
    normalized.startsWith("replace_") ||
    normalized.startsWith("changeme") ||
    normalized.startsWith("your_")
  );
}

export function isValidGoogleClientId(value: string) {
  const normalized = value.trim();
  return (
    Boolean(normalized) &&
    !isGoogleOAuthPlaceholder(normalized) &&
    normalized.endsWith(".apps.googleusercontent.com") &&
    /^[A-Za-z0-9._-]+$/.test(normalized)
  );
}

export function isValidGoogleClientSecret(value: string) {
  const normalized = value.trim();
  const requiresDoubleQuotes =
    normalized.includes("'") && normalized.includes("`");
  const doubleQuotesWouldChangeValue =
    normalized.includes('"') ||
    normalized.includes(String.raw`\n`) ||
    normalized.includes(String.raw`\r`);

  return (
    normalized.length >= 16 &&
    normalized.length <= 512 &&
    !isGoogleOAuthPlaceholder(normalized) &&
    !/[\r\n]/.test(normalized) &&
    !(requiresDoubleQuotes && doubleQuotesWouldChangeValue)
  );
}

export function maskGoogleClientId(value: string) {
  const normalized = value.trim();
  const suffix = ".apps.googleusercontent.com";
  if (!normalized.endsWith(suffix)) {
    return null;
  }
  const prefix = normalized.slice(0, -suffix.length);
  if (!prefix) {
    return null;
  }
  const startLength = prefix.length <= 8 ? 3 : 6;
  const endLength = prefix.length <= 8 ? 2 : 4;
  return `${prefix.slice(0, startLength)}…${prefix.slice(-endLength)}${suffix}`;
}

function readCredential(
  environment: GoogleOAuthEnvironment,
  key: "GOOGLE_CLIENT_ID" | "GOOGLE_CLIENT_SECRET"
) {
  const value = environment[key]?.trim() ?? "";
  if (!value || isGoogleOAuthPlaceholder(value)) {
    throw new Error(`Google OAuth is enabled but ${key} is missing or still a placeholder.`);
  }
  if (key === "GOOGLE_CLIENT_ID" && !isValidGoogleClientId(value)) {
    throw new Error("Google OAuth is enabled but GOOGLE_CLIENT_ID is invalid.");
  }
  if (key === "GOOGLE_CLIENT_SECRET" && !isValidGoogleClientSecret(value)) {
    throw new Error("Google OAuth is enabled but GOOGLE_CLIENT_SECRET is invalid.");
  }

  return value;
}

export function getGoogleOAuthConfigurationStatus(
  environment: GoogleOAuthEnvironment
): PublicGoogleOAuthConfiguration {
  const enabled = isGoogleLoginEnabledValue(environment);
  const clientId = environment.GOOGLE_CLIENT_ID?.trim() ?? "";
  const clientSecret = environment.GOOGLE_CLIENT_SECRET?.trim() ?? "";
  const clientIdPlaceholder = Boolean(clientId) && isGoogleOAuthPlaceholder(clientId);
  const clientSecretPlaceholder = Boolean(clientSecret) && isGoogleOAuthPlaceholder(clientSecret);
  const clientIdConfigured = isValidGoogleClientId(clientId);
  const clientSecretConfigured = isValidGoogleClientSecret(clientSecret);

  let status: GoogleOAuthConfigurationStatus = "ready";
  if (clientIdPlaceholder || clientSecretPlaceholder) {
    status = "placeholder";
  } else if (enabled && (!clientId || !clientSecret)) {
    status = "missing_variables";
  } else if (clientId && !clientIdConfigured) {
    status = "invalid_client_id";
  } else if (clientSecret && !clientSecretConfigured) {
    status = "invalid_client_secret";
  } else if (!enabled) {
    status = "disabled";
  }

  return {
    enabled,
    clientIdConfigured,
    maskedClientId: clientIdConfigured ? maskGoogleClientId(clientId) : null,
    clientSecretConfigured,
    status
  };
}

export function isGoogleLoginEnabledValue(
  environment: GoogleOAuthEnvironment
) {
  return environment.ENABLE_GOOGLE_LOGIN?.trim() === "true";
}

export function readGoogleOAuthCredentials(
  environment: GoogleOAuthEnvironment
): GoogleOAuthCredentials | null {
  if (!isGoogleLoginEnabledValue(environment)) {
    return null;
  }

  return {
    clientId: readCredential(environment, "GOOGLE_CLIENT_ID"),
    clientSecret: readCredential(environment, "GOOGLE_CLIENT_SECRET")
  };
}
