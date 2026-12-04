import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/features/auth/lib/session";
import { isAdminRole } from "@/features/auth/lib/rbac";
import { retrievePayMongoCheckoutSession } from "@/lib/paymongo/client";
import { fulfillPayMongoCheckoutPayment } from "@/lib/services/paymentFulfillmentService";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user || !user.id) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const rawSessionId = searchParams.get("session_id")?.trim() || "";
    const ref = searchParams.get("ref")?.trim() || "";
    const isValidSessionId =
      Boolean(rawSessionId) && rawSessionId !== "{CHECKOUT_SESSION_ID}";

    if (!isValidSessionId && !ref) {
      return NextResponse.json(
        { success: false, error: "session_id or ref parameter is required" },
        { status: 400 }
      );
    }

    let transaction = isValidSessionId
      ? await prisma.paymentTransaction.findUnique({
          where: { paymongoSessionId: rawSessionId },
          include: { subscription: true },
        })
      : await prisma.paymentTransaction.findUnique({
          where: { referenceNumber: ref },
          include: { subscription: true },
        });

    if (!transaction) {
      return NextResponse.json(
        { success: false, error: "Payment transaction not found" },
        { status: 404 }
      );
    }

    // Verify ownership
    if (transaction.userId !== user.id && !isAdminRole(user.role)) {
      return NextResponse.json(
        { success: false, error: "Forbidden" },
        { status: 403 }
      );
    }

    const effectiveSessionId = transaction.paymongoSessionId;

    // Fallback status reconciliation if still PENDING (e.g. slight webhook latency or localhost)
    if (transaction.status === "PENDING") {
      try {
        const remoteSession = await retrievePayMongoCheckoutSession(effectiveSessionId);
        const payments =
          remoteSession?.attributes?.payments ||
          remoteSession?.attributes?.payment_intent?.attributes?.payments ||
          [];
        const latestPayment = payments[0];
        const isPaid =
          remoteSession?.attributes?.status === "paid" ||
          latestPayment?.attributes?.status === "paid" ||
          remoteSession?.attributes?.payment_intent?.attributes?.status === "succeeded";

        if (isPaid) {
          const fulfillment = await fulfillPayMongoCheckoutPayment({
            sessionId: effectiveSessionId,
            paymentId: latestPayment?.id,
            paymentMethod:
              latestPayment?.attributes?.source?.type ||
              remoteSession?.attributes?.payment_method_used,
            referenceNumber: transaction.referenceNumber,
            paidAtTimestamp:
              latestPayment?.attributes?.paid_at ||
              remoteSession?.attributes?.paid_at,
          });

          if (fulfillment.success) {
            transaction = await prisma.paymentTransaction.findUnique({
              where: { paymongoSessionId: effectiveSessionId },
              include: { subscription: true },
            });
          }
        }
      } catch (gatewayErr) {
        console.warn("PayMongo fallback query error:", gatewayErr);
      }
    }

    const isSubActive = transaction?.subscription?.status === "ACTIVE";

    return NextResponse.json({
      success: true,
      sessionId: transaction?.paymongoSessionId,
      status: transaction?.status,
      referenceNumber: transaction?.referenceNumber,
      plan: transaction?.plan,
      amountPhp: transaction ? transaction.amountCentavos / 100 : 0,
      paidAt: transaction?.paidAt?.toISOString() || null,
      subscriptionActive: isSubActive,
      subscriptionExpiresAt: transaction?.subscription?.expiresAt?.toISOString() || null,
    });
  } catch (error: unknown) {
    console.error("Verify checkout session error:", error);
    const message = error instanceof Error ? error.message : "Internal error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
