import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { signToken } from "@/lib/jwt";
import {
  isConfiguredSuperAdminEmail,
  resolveEffectiveRole,
} from "@/features/auth/lib/rbac";
import { registerSchema } from "@/features/auth/schemas/auth.schema";
import { isDisposableEmail } from "@/features/auth/utils/disposable-domains";
import {
  consumeRateLimit,
  getClientIp,
  RATE_LIMIT_POLICIES,
} from "@/features/auth/lib/rate-limit";
import {
  createVerificationToken,
  EMAIL_VERIFICATION_TTL_MS,
} from "@/features/auth/lib/tokens";
import { sendVerificationEmail } from "@/features/auth/services/auth-email.service";

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rate = await consumeRateLimit(
      `register:ip:${ip}`,
      RATE_LIMIT_POLICIES.REGISTER_IP
    );
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Too many registration attempts. Please try again in ${Math.ceil(rate.retryAfterSeconds / 60)} minute(s).`,
          retryAfterSeconds: rate.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    const body = await req.json().catch(() => ({}));

    // Honeypot anti-bot trap
    if (typeof body?.website === "string" && body.website.trim().length > 0) {
      return NextResponse.json(
        { error: "Unable to process registration request." },
        { status: 400 }
      );
    }

    const validated = registerSchema.safeParse(body);
    if (!validated.success) {
      const firstError =
        validated.error.issues[0]?.message ||
        "Invalid registration details. Please check all required fields.";
      return NextResponse.json({ error: firstError }, { status: 400 });
    }

    const { fullName, email, password } = validated.data;

    if (isDisposableEmail(email)) {
      return NextResponse.json(
        {
          error:
            "Disposable or temporary email addresses are not allowed. Please use your personal or school email.",
        },
        { status: 422 }
      );
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const isSuperAdmin = isConfiguredSuperAdminEmail(email);

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        name: fullName,
        emailVerified: isSuperAdmin,
        termsAcceptedAt: new Date(),
        roles: {
          create: {
            role: isSuperAdmin ? "SUPER_ADMIN" : "STUDENT",
          },
        },
        profile: {
          create: {
            email,
            fullName,
            hasOnboarded: isSuperAdmin,
          },
        },
      },
      include: { profile: true, roles: true },
    });

    // Non-blocking soft email verification dispatch (skip if already verified as Super Admin)
    if (!isSuperAdmin) {
      try {
        const verifyToken = await createVerificationToken(
          "verify-email",
          email,
          EMAIL_VERIFICATION_TTL_MS
        );
        await sendVerificationEmail({
          to: email,
          name: fullName,
          token: verifyToken,
        });
      } catch (emailErr) {
        console.error("[Register] Soft verification email error:", emailErr);
      }
    }

    const role = resolveEffectiveRole(user.roles);

    const token = await signToken(
      {
        userId: user.id,
        email: user.email!,
        name: user.name || "",
        role,
      },
      "7d"
    );

    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role,
        emailVerified: user.emailVerified,
        hasOnboarded: false,
      },
    });

    response.cookies.set("auth_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    return response;
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
