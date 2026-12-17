/** @jest-environment jsdom */
import "@testing-library/jest-dom";
import React from "react";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { QuizRunner } from "@/features/curriculum/components/QuizRunner";
import type { Subject } from "@/features/curriculum/types/curriculum.types";

const mockGetQuizSessionAction = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), refresh: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

jest.mock("@/features/auth/hooks/useUser", () => ({
  useUser: () => ({
    user: {
      id: "student-center-1",
      role: "STUDENT",
      createdAt: new Date().toISOString(),
      subscription: null,
    },
  }),
}));

jest.mock("@/features/settings", () => ({
  usePublicConfigQuery: () => ({
    data: {
      trialDurationDays: 30,
      allowFreeTierAllAccess: true,
    },
  }),
}));

jest.mock("@/shared/hooks/useAiPromptsModalStore", () => ({
  useAiPromptsModalStore: () => jest.fn(),
}));

jest.mock("@/shared/hooks/useUpgradeModalStore", () => ({
  useUpgradeModalStore: Object.assign(() => ({ openUpgradeModal: jest.fn() }), {
    getState: () => ({ openUpgradeModal: jest.fn() }),
  }),
}));

jest.mock("@/features/curriculum/actions/curriculum.actions", () => ({
  getQuizAction: jest.fn(),
  recordQuizAttemptAction: jest.fn(),
  batchTranslateAction: jest.fn(),
}));

jest.mock("@/features/curriculum/actions/quiz-session.actions", () => ({
  createQuizSessionAction: jest.fn(),
  createTermExamSessionAction: jest.fn(),
  getQuizSessionAction: (...args: unknown[]) => mockGetQuizSessionAction(...args),
  submitQuizSessionAction: jest.fn(),
  saveQuizProgressAction: jest.fn(),
}));

jest.mock("@/features/curriculum/components/ExamReview", () => ({
  ExamReview: () => <div data-testid="mock-exam-review" />,
}));

jest.mock("@/shared/components/ui/AiPromptsHelpModal", () => ({
  AiPromptsHelpModal: () => null,
}));

jest.mock("@/shared/components/ui/MarkdownRenderer", () => ({
  MarkdownRenderer: ({ content }: { content: string }) => <div>{content}</div>,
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

describe("QuizRunner Loading & Completion Mobile Centering (US4)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders centered quiz-loading-container & quiz-loading-card without double px-4 wrapper padding", () => {
    mockGetQuizSessionAction.mockImplementation(() => new Promise(() => {}));

    renderWithQuery(
      <QuizRunner
        subject={sampleSubject}
        lessonNumber={1}
        scope="lesson"
        initialSessionId="loading-1"
      />
    );

    const loadingContainer = screen.getByTestId("quiz-loading-container");
    expect(loadingContainer.className).toContain("flex");
    expect(loadingContainer.className).toContain("items-center");
    expect(loadingContainer.className).toContain("justify-center");
    expect(loadingContainer.className).not.toContain("px-4");

    const loadingCard = screen.getByTestId("quiz-loading-card");
    expect(loadingCard).toBeInTheDocument();
  });

  it("renders practice-completion-container with flex vertical/horizontal centering & centered score-fraction for 1-digit score", async () => {
    mockGetQuizSessionAction.mockResolvedValue({
      success: true,
      session: {
        id: "practice-done",
        mode: "study",
        scope: "lesson",
        lessonNumber: 1,
        lessonTitle: "Sets",
        questionCount: 20,
        completedAt: new Date().toISOString(),
        score: 2,
        questions: Array.from({ length: 20 }, (_, i) => ({
          question: `Q${i + 1}`,
          options: { A: "A", B: "B", C: "C", D: "D" },
          answer: "A",
          explanation: "Exp",
        })),
        userAnswers: { "0": "A", "1": "A" },
      },
    });

    renderWithQuery(
      <QuizRunner
        subject={sampleSubject}
        lessonNumber={1}
        scope="lesson"
        initialSessionId="practice-done"
      />
    );

    const container = await screen.findByTestId("practice-completion-container");
    expect(container.className).toContain("flex");
    expect(container.className).toContain("items-center");
    expect(container.className).toContain("justify-center");

    const card = screen.getByTestId("quiz-completion-card");
    expect(card).toBeInTheDocument();

    const fraction = screen.getByTestId("score-fraction");
    expect(fraction.className).toContain("inline-flex");
    expect(fraction.className).toContain("items-baseline");
    expect(fraction.className).toContain("justify-center");
    expect(fraction.className).toContain("tabular-nums");
    expect(fraction.textContent).toContain("2");
    expect(fraction.textContent).toContain("20");
  });

  it("renders exam-completion-container cleanly above ExamReview & centered score-fraction for 2-digit score", async () => {
    mockGetQuizSessionAction.mockResolvedValue({
      success: true,
      session: {
        id: "exam-done",
        mode: "exam",
        scope: "term",
        lessonTitle: "Quarterly Exam",
        questionCount: 30,
        completedAt: new Date().toISOString(),
        score: 24,
        questions: Array.from({ length: 30 }, (_, i) => ({
          question: `Q${i + 1}`,
          options: { A: "A", B: "B", C: "C", D: "D" },
          answer: "A",
          explanation: "Exp",
        })),
        userAnswers: {},
      },
    });

    renderWithQuery(
      <QuizRunner subject={sampleSubject} scope="term" initialSessionId="exam-done" />
    );

    const container = await screen.findByTestId("exam-completion-container");
    expect(container.className).toContain("mx-auto");
    expect(container.className).toContain("max-w-3xl");
    expect(container.className).toContain("space-y-6");
    expect(screen.getByTestId("quiz-completion-card")).toBeInTheDocument();
    expect(screen.getByTestId("mock-exam-review")).toBeInTheDocument();

    const fraction = screen.getByTestId("score-fraction");
    expect(fraction.className).toContain("inline-flex");
    expect(fraction.className).toContain("tabular-nums");
    expect(fraction.textContent).toContain("24");
    expect(fraction.textContent).toContain("30");
  });
});
