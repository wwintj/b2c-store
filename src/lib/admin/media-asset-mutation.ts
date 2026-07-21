export const MEDIA_ASSET_MUTATION_MAX_ATTEMPTS = 3;

export function addMediaAssetToCollection<T extends { id: string }>(assets: T[], asset: T) {
  return [asset, ...assets.filter((item) => item.id !== asset.id)];
}

export function updateMediaAssetInCollection<T extends { id: string }>(
  assets: T[],
  id: string,
  update: Partial<T>
) {
  const current = assets.find((item) => item.id === id);
  if (!current) return { assets, item: null };
  const item = { ...current, ...update, id: current.id };
  return {
    assets: assets.map((candidate) => candidate.id === id ? item : candidate),
    item
  };
}

export function removeMediaAssetFromCollection<T extends { id: string }>(assets: T[], id: string) {
  return {
    assets: assets.filter((item) => item.id !== id),
    item: assets.find((item) => item.id === id) ?? null
  };
}

export function isRetryableMediaAssetMutationError(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const code = "code" in error && typeof error.code === "string" ? error.code : "";
  if (code === "P2034" || code === "P2002") return true;
  const message = "message" in error && typeof error.message === "string" ? error.message.toLowerCase() : "";
  return message.includes("deadlock") || message.includes("serialization") || message.includes("write conflict");
}

export async function runMediaAssetMutationWithRetry<T>(
  runTransaction: (attempt: number) => Promise<T>,
  maxAttempts = MEDIA_ASSET_MUTATION_MAX_ATTEMPTS
) {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await runTransaction(attempt);
    } catch (error) {
      lastError = error;
      if (!isRetryableMediaAssetMutationError(error) || attempt === maxAttempts) throw error;
    }
  }
  throw lastError;
}
