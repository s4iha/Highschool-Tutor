import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/features/auth/lib/session";
import { quizSessionProgressBodySchema } from "@/features/curriculum/schemas/curriculum.schema";

export async function POST(
  req: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  const sessionUser = await getCurrentUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let parsedRawBody: unknown;
  try {
    const rawText = await req.text();
    if (!rawText || rawText.trim().length === 0) {
      return NextResponse.json({ error: "Empty request body" }, { status: 400 });
    }
    parsedRawBody = JSON.parse(rawText);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const validation = quizSessionProgressBodySchema.safeParse(parsedRawBody);
  if (!validation.success) {
    return NextResponse.json(
      { error: "Invalid progress payload", details: validation.error.flatten() },
      { status: 400 }
    );
  }

  const { sessionId } = await context.params;
  if (!sessionId) {
    return NextResponse.json({ error: "Session ID is required" }, { status: 400 });
  }

  const quizSession = await prisma.quizSession.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      userId: true,
      questionCount: true,
      completedAt: true,
    },
  });

  if (!quizSession) {
    return NextResponse.json({ error: "Quiz session not found" }, { status: 404 });
  }

  if (quizSession.userId !== sessionUser.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (quizSession.completedAt !== null) {
    return NextResponse.json({
      success: true,
      ignored: true,
      reason: "already_completed",
    });
  }

  const maxIndex = Math.max(0, quizSession.questionCount - 1);
  const clampedActiveIndex = Math.min(
    maxIndex,
    Math.max(0, validation.data.activeQuestionIndex)
  );

  const sanitizedAnswers: Record<string, "A" | "B" | "C" | "D"> = {};
  for (const [key, choice] of Object.entries(validation.data.userAnswers)) {
    const numericKey = Number(key);
    if (
      Number.isInteger(numericKey) &&
      numericKey >= 0 &&
      numericKey < quizSession.questionCount
    ) {
      sanitizedAnswers[String(numericKey)] = choice;
    }
  }

  await prisma.quizSession.update({
    where: { id: sessionId },
    data: {
      activeQuestionIndex: clampedActiveIndex,
      userAnswers: sanitizedAnswers,
    },
  });

  return NextResponse.json({ success: true });
}
