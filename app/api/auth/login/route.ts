import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { signToken } from "@/lib/jwt";
import { resolveEffectiveRole } from "@/features/auth/lib/rbac";
import { loginSchema } from "@/features/auth/schemas/auth.schema";
import {
  checkRateLimitStatus,
  consumeRateLimit,
  getClientIp,
  RATE_LIMIT_POLICIES,
  resetRateLimit,
} from "@/features/auth/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const validated = loginSchema.safeParse(body);

    if (!validated.success) {
      return NextResponse.json(
        { error: "Invalid email or password format." },
        { status: 400 }
      );
    }

    const { email, password, rememberMe } = validated.data;
    const ip = getClientIp(req);
    const lockoutKey = `login:acct:${email}:${ip}`;

    const status = await checkRateLimitStatus(
      lockoutKey,
      RATE_LIMIT_POLICIES.LOGIN_ACCOUNT
    );
    if (!status.allowed) {
      const waitMinutes = Math.max(1, Math.ceil(status.retryAfterSeconds / 60));
      return NextResponse.json(
        {
          error: `Too many failed sign-in attempts. Please try again in ${waitMinutes} minute(s) or reset your password.`,
          retryAfterSeconds: status.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(status.retryAfterSeconds) },
        }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
      include: { profile: true, roles: true },
    });

    if (!user || !user.passwordHash) {
      await consumeRateLimit(lockoutKey, RATE_LIMIT_POLICIES.LOGIN_ACCOUNT);
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      const failed = await consumeRateLimit(
        lockoutKey,
        RATE_LIMIT_POLICIES.LOGIN_ACCOUNT
      );
      if (!failed.allowed) {
        const waitMinutes = Math.max(1, Math.ceil(failed.retryAfterSeconds / 60));
        return NextResponse.json(
          {
            error: `Too many failed sign-in attempts. Account temporarily locked for ${waitMinutes} minute(s).`,
            retryAfterSeconds: failed.retryAfterSeconds,
          },
          {
            status: 429,
            headers: { "Retry-After": String(failed.retryAfterSeconds) },
          }
        );
      }
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    // Clear failed login counter on successful authentication
    await resetRateLimit(lockoutKey);

    const role = resolveEffectiveRole(user.roles);

    const expiresIn = rememberMe ? "30d" : "7d";
    const maxAgeSeconds = rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 24 * 7;

    const token = await signToken(
      {
        userId: user.id,
        email: user.email!,
        name: user.name || "",
        role,
      },
      expiresIn
    );

    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role,
        emailVerified: user.emailVerified,
        hasOnboarded: user.profile?.hasOnboarded || false,
      },
    });

    response.cookies.set("auth_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: maxAgeSeconds,
    });

    return response;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
