export interface RateLimitEntry {
  timestamps: number[];
}

export const RATE_LIMIT_WINDOW_MS = 60_000;
export const RATE_LIMIT_MAX_ENTRIES = 10_000;

/**
 * Bounded in-memory sliding-window rate limiter with genuine LRU eviction
 * and timer-free expired-entry pruning.
 */
export class SlidingWindowRateLimiter {
  private readonly store = new Map<string, RateLimitEntry>();
  private lastPrunedAt = 0;

  constructor(
    private readonly windowMs = RATE_LIMIT_WINDOW_MS,
    private readonly maxEntries = RATE_LIMIT_MAX_ENTRIES,
  ) {}

  pruneExpired(now = Date.now()): void {
    for (const [key, entry] of this.store.entries()) {
      const activeTimestamps = entry.timestamps.filter((ts) => now - ts < this.windowMs);
      if (activeTimestamps.length === 0) {
        this.store.delete(key);
      } else if (activeTimestamps.length !== entry.timestamps.length) {
        entry.timestamps = activeTimestamps;
      }
    }
    this.lastPrunedAt = now;
  }

  getStoreSize(): number {
    return this.store.size;
  }

  hasKey(key: string): boolean {
    return this.store.has(key);
  }

  consume(key: string, maxRequests: number, now = Date.now()): boolean {
    if (now - this.lastPrunedAt >= this.windowMs || this.store.size >= this.maxEntries) {
      this.pruneExpired(now);
    }

    const existing = this.store.get(key);
    const activeTimestamps = existing
      ? existing.timestamps.filter((ts) => now - ts < this.windowMs)
      : [];

    if (activeTimestamps.length >= maxRequests) {
      // Refresh LRU recency without altering active window timestamps
      this.store.delete(key);
      this.store.set(key, { timestamps: activeTimestamps });
      return false;
    }

    if (!existing && this.store.size >= this.maxEntries) {
      const leastRecentlyUsedKey = this.store.keys().next().value;
      if (leastRecentlyUsedKey !== undefined) {
        this.store.delete(leastRecentlyUsedKey);
      }
    }

    activeTimestamps.push(now);
    // Re-insert so the accessed key moves to the tail (most recently used)
    this.store.delete(key);
    this.store.set(key, { timestamps: activeTimestamps });
    return true;
  }
}
