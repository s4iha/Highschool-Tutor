/** @jest-environment jsdom */
import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LessonReaderView } from "@/features/curriculum/components/LessonReaderView";
import { QuizRunner } from "@/features/curriculum/components/QuizRunner";
import { LessonList } from "@/features/curriculum/components/LessonList";
import type { Subject } from "@/features/curriculum/types/curriculum.types";

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockOpenAiPrompts = jest.fn();
const mockOpenUpgradeModal = jest.fn();
const mockUseSubjectExamHistoryQuery = jest.fn();

const mockGetLessonMaterialAction = jest.fn();
const mockGetLessonsAction = jest.fn();
const mockGetSubjectProgressAction = jest.fn();
const mockGetQuizSessionAction = jest.fn();
const mockCreateQuizSessionAction = jest.fn();
const mockCreateTermExamSessionAction = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, refresh: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/curriculum/g7-q1-math/lesson/1",
}));

jest.mock("@/features/auth/hooks/useUser", () => ({
  useUser: () => ({
    user: {
      id: "student-toolbar-1",
      role: "STUDENT",
      createdAt: new Date().toISOString(),
      subscription: null,
    },
  }),
}));

jest.mock("@/features/settings", () => ({
  usePublicConfigQuery: () => ({
    data: {
      maxFreeLessons: 3,
      maxTrialSubjects: 3,
      trialDurationDays: 30,
      targetLessonsPerSubject: 8,
      examModeQuestionCount: 30,
      examModeTimeLimitMinutes: 60,
      availableQuestionCounts: "5, 10, 15, 20",
      allowFreeTierAllAccess: true,
    },
  }),
}));

jest.mock("@/shared/hooks/useAiPromptsModalStore", () => ({
  useAiPromptsModalStore: Object.assign(
    (selector?: (s: { openModal: typeof mockOpenAiPrompts }) => unknown) =>
      selector
        ? selector({ openModal: mockOpenAiPrompts })
        : { openModal: mockOpenAiPrompts },
    { getState: () => ({ openModal: mockOpenAiPrompts }) }
  ),
}));

jest.mock("@/shared/hooks/useUpgradeModalStore", () => ({
  useUpgradeModalStore: Object.assign(
    (selector?: (s: { openUpgradeModal: typeof mockOpenUpgradeModal }) => unknown) =>
      selector
        ? selector({ openUpgradeModal: mockOpenUpgradeModal })
        : { openUpgradeModal: mockOpenUpgradeModal },
    { getState: () => ({ openUpgradeModal: mockOpenUpgradeModal }) }
  ),
}));

jest.mock("@/features/curriculum/hooks/useExamHistory", () => ({
  useSubjectExamHistoryQuery: (...args: unknown[]) =>
    mockUseSubjectExamHistoryQuery(...args),
}));

jest.mock("@/features/curriculum/actions/lesson-material.actions", () => ({
  getLessonMaterialAction: (...args: unknown[]) => mockGetLessonMaterialAction(...args),
}));

jest.mock("@/features/curriculum/actions/curriculum.actions", () => ({
  getLessonsAction: (...args: unknown[]) => mockGetLessonsAction(...args),
  getSubjectProgressAction: (...args: unknown[]) => mockGetSubjectProgressAction(...args),
  getQuizAction: jest.fn(),
  recordQuizAttemptAction: jest.fn(),
  batchTranslateAction: jest.fn(),
}));

jest.mock("@/features/curriculum/actions/quiz-session.actions", () => ({
  createQuizSessionAction: (...args: unknown[]) => mockCreateQuizSessionAction(...args),
  createTermExamSessionAction: (...args: unknown[]) => mockCreateTermExamSessionAction(...args),
  getQuizSessionAction: (...args: unknown[]) => mockGetQuizSessionAction(...args),
  submitQuizSessionAction: jest.fn(),
  saveQuizProgressAction: jest.fn(),
}));

jest.mock("@/shared/components/ui/MarkdownRenderer", () => ({
  MarkdownRenderer: ({ content }: { content: string }) => <div>{content}</div>,
}));

jest.mock("@/features/curriculum/components/TranslationControls", () => ({
  TranslationControls: () => <div data-testid="mock-translation-controls" />,
}));

jest.mock("@/features/curriculum/components/AITutorDrawer", () => ({
  AITutorDrawer: () => null,
}));

jest.mock("@/features/curriculum/components/ExamReview", () => ({
  ExamReview: () => <div data-testid="mock-exam-review" />,
}));

jest.mock("@/features/curriculum/components/GradeTermPicker", () => ({
  GradeTermPicker: () => null,
}));

jest.mock("@/features/curriculum/components/ActiveQuizResumptionCard", () => ({
  ActiveQuizResumptionCard: () => null,
}));

jest.mock("@/features/curriculum/components/SubjectWeakPointsCard", () => ({
  SubjectWeakPointsCard: () => null,
}));

jest.mock("@/shared/components/ui/AiPromptsHelpModal", () => ({
  AiPromptsHelpModal: () => null,
}));

jest.mock("@/shared/components/ui/AiPromptsFab", () => ({
  AiPromptsFab: () => null,
}));

const sampleSubject: Subject = {
  code: "G7-Q1-MATH",
  slug: "g7-q1-math",
  name: "Mathematics 7",
  grade: "Grade 7",
  term: "Quarter 1",
  level: "Junior High School",
};

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("Consolidated 1 Primary + 1 Actions Dropdown Toolbars (US2)", () => {
  beforeAll(() => {
    if (typeof window.PointerEvent === "undefined") {
      window.PointerEvent = window.MouseEvent as unknown as typeof PointerEvent;
    }
    if (!HTMLElement.prototype.scrollIntoView) {
      HTMLElement.prototype.scrollIntoView = jest.fn();
    }
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetLessonsAction.mockResolvedValue({
      success: true,
      lessons: [{ number: 1, title: "Sets", summary: "Sets overview", keyConcepts: ["Sets"] }],
    });
    mockGetLessonMaterialAction.mockResolvedValue({
      success: true,
      material: {
        subjectSlug: "g7-q1-math",
        lessonNumber: 1,
        lessonTitle: "Sets",
        content: "## 1. Overview\nSets content.",
        summary: "Sets overview",
        keyTakeaways: ["Set notation"],
      },
    });
    mockGetSubjectProgressAction.mockResolvedValue({
      lessonScores: {},
      totalAttempted: 0,
      totalMastered: 0,
      totalLessons: 8,
    });
    mockUseSubjectExamHistoryQuery.mockReturnValue({
      isLoading: false,
      data: {
        bestAttempt: { transmutedGrade: 91 },
        latestAttempt: { transmutedGrade: 88 },
        attempts: [{ sessionId: "hist-1" }],
      },
    });
  });

  it("Toolbar 1 (LessonReaderView): renders 1 Primary 'Take Practice Quiz' + 1 'Actions' menu containing PDF/Markdown/AI Prompts", async () => {
    renderWithQuery(<LessonReaderView subject={sampleSubject} lessonNumber={1} />);

    const actionsTrigger = await screen.findByRole("button", { name: /lesson actions/i });
    expect(actionsTrigger).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /take practice quiz/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByRole("button", { name: /download pdf handout/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /download markdown/i })).not.toBeInTheDocument();

    fireEvent.click(actionsTrigger);

    await screen.findByRole("menu");
    expect(screen.getByRole("menuitem", { name: /download pdf handout/i })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /download markdown/i })).toBeInTheDocument();
    const promptsItem = screen.getByRole("menuitem", { name: /ai study prompts/i });
    expect(promptsItem).toBeInTheDocument();

    fireEvent.click(promptsItem);
    expect(mockOpenAiPrompts).toHaveBeenCalledTimes(1);
  });

  it("Toolbar 2 (QuizRunner Study Mode & Exam Mode): renders 'Ask AI Tutor' + 'Actions' in Study Mode, hides both in Exam Mode", async () => {
    mockGetQuizSessionAction.mockResolvedValue({
      success: true,
      session: {
        id: "study-1",
        mode: "study",
        scope: "lesson",
        lessonNumber: 1,
        lessonTitle: "Sets",
        questionCount: 1,
        completedAt: null,
        score: null,
        questions: [
          {
            question: "What is {1,2}?",
            options: { A: "Set", B: "Tuple", C: "Graph", D: "Ray" },
            answer: "A",
            explanation: "A collection of distinct objects.",
          },
        ],
        userAnswers: {},
      },
    });

    const { unmount } = renderWithQuery(
      <QuizRunner subject={sampleSubject} lessonNumber={1} scope="lesson" initialSessionId="study-1" />
    );

    const askTutorBtn = await screen.findByRole("button", { name: /ask ai tutor/i });
    expect(askTutorBtn).toBeInTheDocument();
    const actionsBtn = screen.getByRole("button", { name: /study actions/i });
    expect(actionsBtn).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /ai study prompts/i })).not.toBeInTheDocument();

    fireEvent.click(actionsBtn);
    await screen.findByRole("menu");
    expect(screen.getByRole("menuitem", { name: /ai study prompts/i })).toBeInTheDocument();

    unmount();

    mockGetQuizSessionAction.mockResolvedValue({
      success: true,
      session: {
        id: "exam-1",
        mode: "exam",
        scope: "term",
        lessonTitle: "Quarterly Exam",
        questionCount: 1,
        completedAt: null,
        score: null,
        questions: [
          {
            question: "Q1?",
            options: { A: "A", B: "B", C: "C", D: "D" },
            answer: "A",
            explanation: "Exp.",
          },
        ],
        userAnswers: {},
      },
    });

    renderWithQuery(
      <QuizRunner subject={sampleSubject} scope="term" initialSessionId="exam-1" />
    );

    await screen.findByText(/Q1\?/i);
    expect(screen.queryByRole("button", { name: /ask ai tutor/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /study actions/i })).not.toBeInTheDocument();
  });

  it("Toolbar 3 (QuizRunner Completion Footer): renders 'Back to Lessons' + 'Actions' (with Change Options omitted for Term Exams)", async () => {
    mockGetQuizSessionAction.mockResolvedValue({
      success: true,
      session: {
        id: "study-done",
        mode: "study",
        scope: "lesson",
        lessonNumber: 1,
        lessonTitle: "Sets",
        questionCount: 1,
        completedAt: new Date().toISOString(),
        score: 1,
        questions: [
          {
            question: "Q1",
            options: { A: "A", B: "B", C: "C", D: "D" },
            answer: "A",
            explanation: "Exp",
          },
        ],
        userAnswers: { "0": "A" },
      },
    });

    const { unmount } = renderWithQuery(
      <QuizRunner subject={sampleSubject} lessonNumber={1} scope="lesson" initialSessionId="study-done" />
    );

    await screen.findByText(/Practice Completed!/i);
    expect(screen.getByRole("button", { name: /back to lessons/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /retake quiz/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /completion actions/i }));
    await screen.findByRole("menu");
    expect(screen.getByRole("menuitem", { name: /retake quiz \(1 qs\)/i })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /change options/i })).toBeInTheDocument();

    unmount();

    mockGetQuizSessionAction.mockResolvedValue({
      success: true,
      session: {
        id: "exam-done",
        mode: "exam",
        scope: "term",
        lessonTitle: "Quarterly Exam",
        questionCount: 1,
        completedAt: new Date().toISOString(),
        score: 1,
        questions: [
          {
            question: "Q1",
            options: { A: "A", B: "B", C: "C", D: "D" },
            answer: "A",
            explanation: "Exp",
          },
        ],
        userAnswers: { "0": "A" },
      },
    });

    renderWithQuery(
      <QuizRunner subject={sampleSubject} scope="term" initialSessionId="exam-done" />
    );

    await screen.findByText(/Exam Completed!/i);
    fireEvent.click(screen.getByRole("button", { name: /completion actions/i }));
    await screen.findByRole("menu");
    expect(screen.getByRole("menuitem", { name: /retake exam/i })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: /change options/i })).not.toBeInTheDocument();
  });

  it("Toolbar 4 (LessonList Header): renders 'Take Quarterly Exam' + 'Actions' menu (omitting Upgrade Plan when subscribed)", async () => {
    const { rerender } = renderWithQuery(
      <LessonList subject={sampleSubject} isSubscribed={false} />
    );

    expect(
      screen.getByRole("link", { name: /take quarterly exam/i })
    ).toBeInTheDocument();
    const actionsBtn = screen.getByRole("button", { name: /subject actions/i });
    expect(screen.queryByRole("button", { name: /^sync$/i })).not.toBeInTheDocument();

    fireEvent.click(actionsBtn);
    await screen.findByRole("menu");
    const histItem = screen.getByRole("menuitem", { name: /exam history/i });
    expect(histItem).toHaveAttribute("href", "/curriculum/g7-q1-math/exam/history");
    expect(screen.getByRole("menuitem", { name: /upgrade plan/i })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /sync progress/i })).toBeInTheDocument();

    // Press Escape to close then rerender subscribed
    fireEvent.keyDown(document.activeElement || actionsBtn, { key: "Escape" });

    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <LessonList subject={sampleSubject} isSubscribed={true} />
      </QueryClientProvider>
    );

    await waitFor(() => {
      fireEvent.click(screen.getByRole("button", { name: /subject actions/i }));
    });
    await screen.findByRole("menu");
    expect(screen.queryByRole("menuitem", { name: /upgrade plan/i })).not.toBeInTheDocument();
  });
});
