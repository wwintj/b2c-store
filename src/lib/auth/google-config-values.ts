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

const placeholderValues = new Set([
  "replace_google_client_id",
  "replace_google_client_secret",
  "your_google_client_id",
  "your_google_client_secret"
]);

function isPlaceholder(value: string) {
  const normalized = value.trim().toLowerCase();
  return (
    placeholderValues.has(normalized) ||
    normalized.startsWith("replace_") ||
    normalized.startsWith("changeme")
  );
}

function readCredential(
  environment: GoogleOAuthEnvironment,
  key: "GOOGLE_CLIENT_ID" | "GOOGLE_CLIENT_SECRET"
) {
  const value = environment[key]?.trim() ?? "";
  if (!value || isPlaceholder(value)) {
    throw new Error(`Google OAuth is enabled but ${key} is missing or still a placeholder.`);
  }

  return value;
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
