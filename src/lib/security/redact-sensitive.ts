const sensitiveKeyPatterns = [
  /password/i,
  /passwordHash/i,
  /token/i,
  /botToken/i,
  /secret/i,
  /clientSecret/i,
  /refreshToken/i,
  /accessToken/i,
  /apiKey/i,
  /apiV3Key/i,
  /privateKey/i,
  /webhookSecret/i,
  /smtpPassword/i,
  /telegramBotToken/i,
  /stripeSecretKey/i,
  /paypalClientSecret/i,
  /alipayPrivateKey/i,
  /wechatPrivateKey/i,
  /platformCertificate/i,
  /merchantPrivateKey/i,
  /DATABASE_URL/i,
  /AUTH_SECRET/i,
  /NEXTAUTH_SECRET/i,
  /APP_ENCRYPTION_KEY/i
];

function isSensitiveKey(key: string) {
  return sensitiveKeyPatterns.some((pattern) => pattern.test(key));
}

export function redactSensitive(value: unknown): unknown {
  if (value === null || value === undefined) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => redactSensitive(item));
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (typeof value === "bigint") {
    return value.toString();
  }

  if (typeof value === "string" && value.trim().startsWith("enc:v1:")) {
    return "[REDACTED_ENCRYPTED]";
  }

  if (typeof value !== "object") {
    return value;
  }

  const output: Record<string, unknown> = {};

  for (const [key, nestedValue] of Object.entries(value)) {
    output[key] = isSensitiveKey(key) ? "[REDACTED]" : redactSensitive(nestedValue);
  }

  return output;
}
