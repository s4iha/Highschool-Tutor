import {
  saveLessonMaterialAction,
  generateLessonMaterialAiAction,
  regenerateSubjectLessonsMelcsAction,
} from "@/features/curriculum/actions/lesson-material.actions";
import {
  CURRENT_LESSON_MATERIAL_VERSION,
  CURRENT_MELC_VERSION,
} from "@/features/curriculum/types/melcs.types";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/features/auth/lib/session";
import { generateLessonContentWithGemini } from "@/features/curriculum/api/gemini-service";
import { getLessonsAction } from "@/features/curriculum/actions/curriculum.actions";

jest.mock("@/lib/prisma", () => {
  const p = {
    lessonMaterial: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      upsert: jest.fn(),
    },
    cachedLesson: {
      findUnique: jest.fn(),
      delete: jest.fn(),
    },
  };
  return {
    prisma: p,
    default: p,
    __esModule: true,
  };
});

jest.mock("@/features/auth/lib/session", () => ({
  getCurrentUser: jest.fn(),
}));

jest.mock("@/features/curriculum/api/gemini-service", () => ({
  generateLessonContentWithGemini: jest.fn(),
}));

jest.mock("@/features/curriculum/actions/curriculum.actions", () => ({
  getLessonsAction: jest.fn(),
  ensureSubjectEnrolledAction: jest.fn().mockResolvedValue({ success: true, enrolled: true }),
}));

describe("Manual Curation Protection & Bulk MELCs Refresh (US4)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getCurrentUser as jest.Mock).mockResolvedValue({
      id: "admin-1",
      role: "ADMIN",
    });
    (getLessonsAction as jest.Mock).mockResolvedValue({
      success: true,
      lessons: [
        { number: 1, title: "Sets and Subsets", summary: "Summary 1", keyConcepts: ["Sets"] },
        { number: 2, title: "Venn Diagrams", summary: "Summary 2", keyConcepts: ["Venn"] },
        { number: 3, title: "Real Numbers", summary: "Summary 3", keyConcepts: ["Real"] },
      ],
    });
  });

  it("marks manually saved lesson material with isAdminCurated = true and preserves MELCs attribution", async () => {
    (prisma.lessonMaterial.upsert as jest.Mock).mockImplementation(({ create }) => ({
      id: "mat-1",
      ...create,
    }));

    const res = await saveLessonMaterialAction({
      subjectSlug: "g7-q1-math",
      lessonNumber: 1,
      lessonTitle: "Custom Teacher Lesson 1",
      content: "# Teacher Curated Content\n\nDetailed notes prepared by teacher.",
      summary: "Custom summary",
    });

    expect(res.success).toBe(true);
    const upsertCall = (prisma.lessonMaterial.upsert as jest.Mock).mock.calls[0][0];
    expect(upsertCall.update.isAdminCurated).toBe(true);
    expect(upsertCall.create.isAdminCurated).toBe(true);
    expect(Array.isArray(upsertCall.create.melcCompetencies)).toBe(true);
    expect(upsertCall.create.melcCompetencies.length).toBeGreaterThan(0);
  });

  it("requires explicit confirmation before overwriting an admin-curated lesson via AI generation", async () => {
    (prisma.lessonMaterial.findUnique as jest.Mock).mockResolvedValue({
      isAdminCurated: true,
    });

    const blocked = await generateLessonMaterialAiAction("g7-q1-math", 1);
    expect(blocked.success).toBe(false);
    expect(blocked.requiresConfirmation).toBe(true);
    expect(blocked.error).toBe("CURATED_OVERWRITE_REQUIRED");
    expect(generateLessonContentWithGemini).not.toHaveBeenCalled();

    // Now confirm overwrite explicitly
    (generateLessonContentWithGemini as jest.Mock).mockResolvedValue({
      title: "Sets & Subsets",
      summary: "MELC-aligned summary",
      content: "# Sets & Subsets\n\nContent",
      keyTakeaways: ["Union", "Intersection"],
    });
    (prisma.lessonMaterial.upsert as jest.Mock).mockImplementation(({ create }) => ({
      id: "mat-1",
      ...create,
    }));

    const forced = await generateLessonMaterialAiAction("g7-q1-math", 1, undefined, true);
    expect(forced.success).toBe(true);
    expect(forced.material?.melcVersion).toBe(CURRENT_LESSON_MATERIAL_VERSION);
    expect(forced.material?.isAdminCurated).toBe(false);
  });

  it("skips admin-curated and already-aligned melcs-v2 lessons while upgrading uncurated melcs-v1 during bulk subject MELCs regeneration", async () => {
    (prisma.cachedLesson.findUnique as jest.Mock).mockResolvedValue({
      isAdminCurated: false,
      melcVersion: CURRENT_MELC_VERSION,
    });
    (prisma.lessonMaterial.findMany as jest.Mock).mockResolvedValue([
      { lessonNumber: 1, isAdminCurated: true, melcVersion: "melcs-v1" }, // curated legacy -> skip
      { lessonNumber: 2, isAdminCurated: false, melcVersion: CURRENT_LESSON_MATERIAL_VERSION }, // already melcs-v2 -> skip
      // lessonNumber 3 uncurated or missing -> generate!
    ]);
    (prisma.lessonMaterial.findUnique as jest.Mock).mockResolvedValue(null);
    (generateLessonContentWithGemini as jest.Mock).mockResolvedValue({
      title: "Real Numbers",
      summary: "MELC summary",
      content: "# Real Numbers\n\nContent",
      keyTakeaways: ["Real Numbers"],
    });
    (prisma.lessonMaterial.upsert as jest.Mock).mockImplementation(({ create }) => ({
      id: "mat-3",
      ...create,
    }));

    const res = await regenerateSubjectLessonsMelcsAction("g7-q1-math");
    expect(res.success).toBe(true);
    expect(res.skippedCuratedCount).toBe(1);
    expect(res.skippedAlreadyAlignedCount).toBe(1);
    expect(res.generatedCount).toBe(1);
    expect(res.failedLessons).toEqual([]);
  });

  it("upgrades uncurated melcs-v1 LessonMaterial rows during bulk regeneration", async () => {
    (prisma.cachedLesson.findUnique as jest.Mock).mockResolvedValue({
      isAdminCurated: false,
      melcVersion: CURRENT_MELC_VERSION,
    });
    (prisma.lessonMaterial.findMany as jest.Mock).mockResolvedValue([
      { lessonNumber: 1, isAdminCurated: false, melcVersion: "melcs-v1" },
      { lessonNumber: 2, isAdminCurated: false, melcVersion: CURRENT_LESSON_MATERIAL_VERSION },
      { lessonNumber: 3, isAdminCurated: false, melcVersion: CURRENT_LESSON_MATERIAL_VERSION },
    ]);
    (prisma.lessonMaterial.findUnique as jest.Mock).mockResolvedValue({
      isAdminCurated: false,
      melcVersion: "melcs-v1",
    });
    (generateLessonContentWithGemini as jest.Mock).mockResolvedValue({
      title: "Sets and Subsets",
      summary: "Comprehensive v2 summary",
      content: "# Sets and Subsets\n\nUpgraded v2",
      keyTakeaways: ["Sets"],
    });
    (prisma.lessonMaterial.upsert as jest.Mock).mockImplementation(({ create }) => ({
      id: "mat-1",
      ...create,
    }));

    const res = await regenerateSubjectLessonsMelcsAction("g7-q1-math");
    expect(res.success).toBe(true);
    expect(res.skippedAlreadyAlignedCount).toBe(2);
    expect(res.generatedCount).toBe(1);
    expect(generateLessonContentWithGemini).toHaveBeenCalledTimes(1);
  });
});
