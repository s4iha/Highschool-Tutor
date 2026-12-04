import prisma from "@/lib/prisma";

export interface RateLimitPolicy {
  maxAttempts: number;
  windowMs: number;
  lockoutMs?: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  lockedUntil: Date | null;
}

export const RATE_LIMIT_POLICIES = {
  LOGIN_ACCOUNT: {
    maxAttempts: 5,
    windowMs: 15 * 60 * 1000, // 15 minutes
    lockoutMs: 15 * 60 * 1000, // 15 minutes lockout
  },
  REGISTER_IP: {
    maxAttempts: 5,
    windowMs: 60 * 60 * 1000, // 1 hour
  },
  FORGOT_PASSWORD_EMAIL: {
    maxAttempts: 3,
    windowMs: 15 * 60 * 1000, // 15 minutes
  },
  FORGOT_PASSWORD_IP: {
    maxAttempts: 10,
    windowMs: 60 * 60 * 1000, // 1 hour
  },
  RESET_PASSWORD_IP: {
    maxAttempts: 5,
    windowMs: 15 * 60 * 1000, // 15 minutes
  },
  RESEND_VERIFICATION_EMAIL: {
    maxAttempts: 3,
    windowMs: 15 * 60 * 1000, // 15 minutes
  },
} as const satisfies Record<string, RateLimitPolicy>;

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

/**
 * Checks whether a rate-limit key is currently blocked or locked out, without incrementing.
 */
export async function checkRateLimitStatus(
  key: string,
  policy: RateLimitPolicy,
  now: Date = new Date()
): Promise<RateLimitResult> {
  const record = await prisma.authRateLimit.findUnique({ where: { key } });
  if (!record) {
    return {
      allowed: true,
      remaining: policy.maxAttempts,
      retryAfterSeconds: 0,
      lockedUntil: null,
    };
  }

  if (record.lockedUntil && record.lockedUntil > now) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((record.lockedUntil.getTime() - now.getTime()) / 1000)
    );
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
      lockedUntil: record.lockedUntil,
    };
  }

  const windowAge = now.getTime() - record.windowStart.getTime();
  if (windowAge >= policy.windowMs) {
    return {
      allowed: true,
      remaining: policy.maxAttempts,
      retryAfterSeconds: 0,
      lockedUntil: null,
    };
  }

  if (record.count >= policy.maxAttempts) {
    const resetAt = new Date(record.windowStart.getTime() + policy.windowMs);
    const retryAfterSeconds = Math.max(1, Math.ceil((resetAt.getTime() - now.getTime()) / 1000));
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
      lockedUntil: null,
    };
  }

  return {
    allowed: true,
    remaining: Math.max(0, policy.maxAttempts - record.count),
    retryAfterSeconds: 0,
    lockedUntil: null,
  };
}

/**
 * Increments attempt count for a key and enforces window/lockout limits.
 * Used both for fixed-window request limits and failed-login tracking.
 */
export async function consumeRateLimit(
  key: string,
  policy: RateLimitPolicy,
  now: Date = new Date()
): Promise<RateLimitResult> {
  const existing = await prisma.authRateLimit.findUnique({ where: { key } });

  if (existing?.lockedUntil && existing.lockedUntil > now) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((existing.lockedUntil.getTime() - now.getTime()) / 1000)
    );
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
      lockedUntil: existing.lockedUntil,
    };
  }

  const windowExpired =
    !existing || now.getTime() - existing.windowStart.getTime() >= policy.windowMs;

  if (windowExpired) {
    await prisma.authRateLimit.upsert({
      where: { key },
      update: {
        count: 1,
        windowStart: now,
        lockedUntil: null,
      },
      create: {
        key,
        count: 1,
        windowStart: now,
        lockedUntil: null,
      },
    });
    return {
      allowed: true,
      remaining: Math.max(0, policy.maxAttempts - 1),
      retryAfterSeconds: 0,
      lockedUntil: null,
    };
  }

  const nextCount = existing.count + 1;

  if (nextCount > policy.maxAttempts) {
    const lockedUntil = policy.lockoutMs ? new Date(now.getTime() + policy.lockoutMs) : null;
    if (lockedUntil) {
      await prisma.authRateLimit.update({
        where: { key },
        data: { lockedUntil },
      });
    }
    const blockEnd = lockedUntil ?? new Date(existing.windowStart.getTime() + policy.windowMs);
    const retryAfterSeconds = Math.max(1, Math.ceil((blockEnd.getTime() - now.getTime()) / 1000));
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
      lockedUntil,
    };
  }

  const lockedUntil =
    policy.lockoutMs && nextCount >= policy.maxAttempts
      ? new Date(now.getTime() + policy.lockoutMs)
      : null;

  await prisma.authRateLimit.update({
    where: { key },
    data: {
      count: nextCount,
      lockedUntil,
    },
  });

  if (lockedUntil) {
    const retryAfterSeconds = Math.max(1, Math.ceil((lockedUntil.getTime() - now.getTime()) / 1000));
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
      lockedUntil,
    };
  }

  return {
    allowed: true,
    remaining: Math.max(0, policy.maxAttempts - nextCount),
    retryAfterSeconds: 0,
    lockedUntil: null,
  };
}

export async function resetRateLimit(key: string): Promise<void> {
  await prisma.authRateLimit.deleteMany({ where: { key } });
}
