/**
 * In-process per-student AI Tutor concurrency & sliding-window burst limiter.
 * Prevents double-clicks and rapid spamming from exhausting shared AI throughput
 * or consuming student daily AI credits on rejected requests.
 */

export type TutorLimitReason = "CONCURRENT_IN_FLIGHT" | "RATE_LIMIT_EXCEEDED";

export interface TutorSlotRequest {
  key: string;
  isAdmin?: boolean;
  nowMs?: number;
  maxPerMinute?: number;
}

export interface TutorSlotDecision {
  allowed: boolean;
  reason?: TutorLimitReason;
  retryAfterSeconds?: number;
  release: () => void;
}

interface StudentRateEntry {
  inFlight: boolean;
  timestamps: number[];
}

const WINDOW_MS = 60_000;
const DEFAULT_STUDENT_RPM = 10;
const ADMIN_RPM = 30;
const MAX_ENTRIES_BEFORE_SWEEP = 500;

const globalForRateLimiter = globalThis as typeof globalThis & {
  __hstTutorRateLimiter?: Map<string, StudentRateEntry>;
};

function getStore(): Map<string, StudentRateEntry> {
  if (!globalForRateLimiter.__hstTutorRateLimiter) {
    globalForRateLimiter.__hstTutorRateLimiter = new Map<string, StudentRateEntry>();
  }
  return globalForRateLimiter.__hstTutorRateLimiter;
}

function resolveLimitPerMinute(req: TutorSlotRequest): number {
  if (typeof req.maxPerMinute === "number" && Number.isFinite(req.maxPerMinute)) {
    return Math.min(120, Math.max(1, Math.floor(req.maxPerMinute)));
  }

  if (req.isAdmin) {
    return ADMIN_RPM;
  }

  const rawEnv = process.env.TUTOR_RATE_LIMIT_PER_MIN;
  if (rawEnv !== undefined && rawEnv.trim() !== "") {
    const parsed = Number(rawEnv);
    if (Number.isFinite(parsed)) {
      return Math.min(120, Math.max(1, Math.floor(parsed)));
    }
  }

  return DEFAULT_STUDENT_RPM;
}

function sweepStaleEntries(store: Map<string, StudentRateEntry>, cutoff: number): void {
  for (const [k, entry] of store.entries()) {
    entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);
    if (!entry.inFlight && entry.timestamps.length === 0) {
      store.delete(k);
    }
  }
}

/**
 * Attempts to acquire both an in-flight lock (max 1 concurrent turn) and a
 * 60-second sliding-window burst slot for the caller.
 */
export function acquireTutorSlot(req: TutorSlotRequest): TutorSlotDecision {
  const store = getStore();
  const now = req.nowMs ?? Date.now();
  const cutoff = now - WINDOW_MS;

  if (store.size > MAX_ENTRIES_BEFORE_SWEEP) {
    sweepStaleEntries(store, cutoff);
  }

  let entry = store.get(req.key);
  if (!entry) {
    entry = { inFlight: false, timestamps: [] };
    store.set(req.key, entry);
  } else {
    entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);
  }

  if (entry.inFlight) {
    return {
      allowed: false,
      reason: "CONCURRENT_IN_FLIGHT",
      retryAfterSeconds: 2,
      release: () => {},
    };
  }

  const limitPerMin = resolveLimitPerMinute(req);
  if (entry.timestamps.length >= limitPerMin) {
    const oldest = entry.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + WINDOW_MS - now) / 1000));
    return {
      allowed: false,
      reason: "RATE_LIMIT_EXCEEDED",
      retryAfterSeconds,
      release: () => {},
    };
  }

  entry.inFlight = true;
  entry.timestamps.push(now);

  let released = false;
  return {
    allowed: true,
    release: () => {
      if (released) return;
      released = true;
      entry.inFlight = false;
    },
  };
}

export function resetTutorRateLimiterForTests(): void {
  getStore().clear();
}
