import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { resetPasswordSchema } from "@/features/auth/schemas/auth.schema";
import {
  consumeRateLimit,
  getClientIp,
  RATE_LIMIT_POLICIES,
} from "@/features/auth/lib/rate-limit";
import { findValidVerificationToken } from "@/features/auth/lib/tokens";

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rate = await consumeRateLimit(
      `reset:ip:${ip}`,
      RATE_LIMIT_POLICIES.RESET_PASSWORD_IP
    );
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Too many reset attempts. Please try again in ${Math.ceil(rate.retryAfterSeconds / 60)} minute(s).`,
          retryAfterSeconds: rate.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    const body = await req.json().catch(() => ({}));
    const validated = resetPasswordSchema.safeParse(body);

    if (!validated.success) {
      return NextResponse.json(
        { error: validated.error.issues[0]?.message || "Invalid password reset submission." },
        { status: 400 }
      );
    }

    const { token, password } = validated.data;
    const record = await findValidVerificationToken("password-reset", token);

    if (!record) {
      return NextResponse.json(
        { error: "This password reset link is invalid or has expired. Please request a new one." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: record.email },
      select: { id: true },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Associated account could not be found." },
        { status: 404 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { passwordHash },
      }),
      prisma.verification.deleteMany({
        where: { id: record.id },
      }),
      prisma.authRateLimit.deleteMany({
        where: {
          key: { startsWith: `login:acct:${record.email}:` },
        },
      }),
    ]);

    return NextResponse.json({
      success: true,
      message: "Password updated successfully. You may now sign in.",
    });
  } catch (error) {
    console.error("Reset password error:", error);
    return NextResponse.json(
      { error: "Failed to reset password." },
      { status: 500 }
    );
  }
}
