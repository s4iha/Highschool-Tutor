import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { findValidVerificationToken } from "@/features/auth/lib/tokens";

export async function GET(req: NextRequest) {
  try {
    const token = req.nextUrl.searchParams.get("token")?.trim() || "";
    if (!token) {
      return NextResponse.json(
        { success: false, error: "Verification token is missing." },
        { status: 400 }
      );
    }

    const record = await findValidVerificationToken("verify-email", token);
    if (!record) {
      return NextResponse.json(
        {
          success: false,
          error: "This verification link is invalid or has expired. Please request a new link from your dashboard.",
        },
        { status: 400 }
      );
    }

    await prisma.$transaction([
      prisma.user.updateMany({
        where: { email: record.email },
        data: { emailVerified: true },
      }),
      prisma.verification.deleteMany({
        where: { id: record.id },
      }),
    ]);

    return NextResponse.json({
      success: true,
      message: "Your email address has been verified.",
    });
  } catch (error) {
    console.error("Verify email error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to verify email address." },
      { status: 500 }
    );
  }
}
