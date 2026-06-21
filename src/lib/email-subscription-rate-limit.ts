const attempts = new Map<string, number[]>();

export function allowEmailSubscriptionAttempt(key: string) {
  const now = Date.now();
  const recent = (attempts.get(key) ?? []).filter((time) => now - time < 60_000);
  if (recent.length >= 5) return false;
  recent.push(now);
  attempts.set(key, recent);
  if (attempts.size > 2000) {
    for (const [storedKey, times] of attempts) if (!times.some((time) => now - time < 60_000)) attempts.delete(storedKey);
  }
  return true;
}
