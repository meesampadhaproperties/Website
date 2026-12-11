/**
 * Optional Redis client with safe in-memory fallback.
 * The fallback honours `ex` (seconds): an expired key reads as missing, so limits like
 * "5 enquiries per 10 minutes" really reset after 10 minutes.
 */

const memoryStore = new Map<string, { value: any; expiresAt: number | null }>();

function read(key: string): any {
  const entry = memoryStore.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
    memoryStore.delete(key);
    return undefined;
  }
  return entry.value;
}

export const redis = {
  async ping(): Promise<string> {
    return 'PONG';
  },
  async get<T = any>(key: string): Promise<T | null> {
    return (read(key) as T) ?? null;
  },
  async set(key: string, value: any, options?: { ex?: number }): Promise<string> {
    const ex = Number(options?.ex);
    memoryStore.set(key, { value, expiresAt: ex > 0 ? Date.now() + ex * 1000 : null });
    // Drop expired keys now and then so the map does not grow forever
    if (memoryStore.size > 5000) for (const k of memoryStore.keys()) read(k);
    return 'OK';
  },
  async del(key: string): Promise<number> {
    const existed = read(key) !== undefined;
    memoryStore.delete(key);
    return existed ? 1 : 0;
  },
};
