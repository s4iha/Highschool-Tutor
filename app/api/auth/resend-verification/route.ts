import { NextResponse } from "next/server";
import { getCurrentUser } from "@/features/auth/lib/session";
import {
  consumeRateLimit,
  RATE_LIMIT_POLICIES,
} from "@/features/auth/lib/rate-limit";
import {
  createVerificationToken,
  EMAIL_VERIFICATION_TTL_MS,
} from "@/features/auth/lib/tokens";
import { sendVerificationEmail } from "@/features/auth/services/auth-email.service";

export async function POST() {
  try {
    const user = await getCurrentUser();
    if (!user || !user.email) {
      return NextResponse.json(
        { error: "Unauthorized. Please sign in first." },
        { status: 401 }
      );
    }

    if (user.emailVerified) {
      return NextResponse.json({
        success: true,
        alreadyVerified: true,
        message: "Your email address is already verified.",
      });
    }

    const rate = await consumeRateLimit(
      `resend:email:${user.email.toLowerCase()}`,
      RATE_LIMIT_POLICIES.RESEND_VERIFICATION_EMAIL
    );
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Please wait ${Math.ceil(rate.retryAfterSeconds / 60)} minute(s) before requesting another verification email.`,
          retryAfterSeconds: rate.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    const token = await createVerificationToken(
      "verify-email",
      user.email,
      EMAIL_VERIFICATION_TTL_MS
    );

    const delivery = await sendVerificationEmail({
      to: user.email,
      name: user.name,
      token,
    });

    if (!delivery.success) {
      return NextResponse.json(
        { error: "Could not send verification email right now. Please try again later." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Verification email sent. Please check your inbox.",
    });
  } catch (error) {
    console.error("Resend verification error:", error);
    return NextResponse.json(
      { error: "Failed to resend verification email." },
      { status: 500 }
    );
  }
}
