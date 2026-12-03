import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { forgotPasswordSchema } from "@/features/auth/schemas/auth.schema";
import {
  consumeRateLimit,
  getClientIp,
  RATE_LIMIT_POLICIES,
} from "@/features/auth/lib/rate-limit";
import {
  createVerificationToken,
  PASSWORD_RESET_TTL_MS,
} from "@/features/auth/lib/tokens";
import { sendPasswordResetEmail } from "@/features/auth/services/auth-email.service";

const GENERIC_SUCCESS_MESSAGE =
  "If an account exists for that email address, a password reset link has been sent.";

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const ipLimit = await consumeRateLimit(
      `forgot:ip:${ip}`,
      RATE_LIMIT_POLICIES.FORGOT_PASSWORD_IP
    );
    if (!ipLimit.allowed) {
      return NextResponse.json(
        {
          error: `Too many password reset requests. Please try again in ${Math.ceil(ipLimit.retryAfterSeconds / 60)} minute(s).`,
          retryAfterSeconds: ipLimit.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(ipLimit.retryAfterSeconds) },
        }
      );
    }

    const body = await req.json().catch(() => ({}));

    // Silent rejection for honeypot bot submissions
    if (typeof body?.website === "string" && body.website.trim().length > 0) {
      return NextResponse.json({ success: true, message: GENERIC_SUCCESS_MESSAGE });
    }

    const validated = forgotPasswordSchema.safeParse(body);
    if (!validated.success) {
      return NextResponse.json(
        { error: validated.error.issues[0]?.message || "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const { email } = validated.data;
    const emailLimit = await consumeRateLimit(
      `forgot:email:${email}`,
      RATE_LIMIT_POLICIES.FORGOT_PASSWORD_EMAIL
    );
    if (!emailLimit.allowed) {
      return NextResponse.json(
        {
          error: `Please wait ${Math.ceil(emailLimit.retryAfterSeconds / 60)} minute(s) before requesting another reset link.`,
          retryAfterSeconds: emailLimit.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(emailLimit.retryAfterSeconds) },
        }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, name: true },
    });

    if (user?.email) {
      try {
        const token = await createVerificationToken(
          "password-reset",
          user.email,
          PASSWORD_RESET_TTL_MS
        );
        await sendPasswordResetEmail({
          to: user.email,
          name: user.name,
          token,
        });
      } catch (emailErr) {
        console.error("[ForgotPassword] Email dispatch failed:", emailErr);
      }
    }

    return NextResponse.json({
      success: true,
      message: GENERIC_SUCCESS_MESSAGE,
    });
  } catch (error) {
    console.error("Forgot password error:", error);
    return NextResponse.json(
      { error: "Unable to process password reset request." },
      { status: 500 }
    );
  }
}
