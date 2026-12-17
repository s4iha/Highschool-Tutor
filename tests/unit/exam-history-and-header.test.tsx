/**
 * @jest-environment jsdom
 */
import "@testing-library/jest-dom";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ExamHistoryView } from "@/features/curriculum/components/ExamHistoryView";
import { LessonList } from "@/features/curriculum/components/LessonList";
import type { Subject } from "@/features/curriculum/types/curriculum.types";
import type { TermExamAttemptSummary } from "@/features/curriculum/types/quiz-session.types";

const pushMock = jest.fn();
const replaceMock = jest.fn();
const openUpgradeModalMock = jest.fn();
const mockUseSubjectExamHistoryQuery = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, replace: replaceMock, refresh: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

jest.mock("@/features/curriculum/hooks/useExamHistory", () => ({
  useSubjectExamHistoryQuery: (...args: unknown[]) =>
    mockUseSubjectExamHistoryQuery(...args),
}));

jest.mock("@/shared/hooks/useUpgradeModalStore", () => ({
  useUpgradeModalStore: Object.assign(
    (selector?: (s: { openUpgradeModal: typeof openUpgradeModalMock }) => unknown) =>
      selector
        ? selector({ openUpgradeModal: openUpgradeModalMock })
        : { openUpgradeModal: openUpgradeModalMock },
    {
      getState: () => ({ openUpgradeModal: openUpgradeModalMock }),
    }
  ),
}));

jest.mock("@/features/auth/hooks/useUser", () => ({
  useUser: () => ({
    user: {
      id: "user-1",
      role: "STUDENT",
      createdAt: new Date().toISOString(),
      subscription: { status: "ACTIVE" },
    },
  }),
}));

jest.mock("@/features/settings", () => ({
  usePublicConfigQuery: () => ({
    data: {
      maxFreeLessons: 3,
      trialDurationDays: 30,
      targetLessonsPerSubject: 8,
      examModeQuestionCount: 30,
      examModeTimeLimitMinutes: 60,
      availableQuestionCounts: "5, 10, 15, 20",
    },
  }),
}));

jest.mock("@/features/curriculum/actions/curriculum.actions", () => ({
  getLessonsAction: jest.fn().mockResolvedValue({ success: true, lessons: [] }),
  getSubjectProgressAction: jest.fn().mockResolvedValue({
    lessonScores: {},
    totalAttempted: 0,
    totalMastered: 0,
    totalLessons: 0,
  }),
}));

jest.mock("@/shared/components/ui/MarkdownRenderer", () => ({
  MarkdownRenderer: ({ content }: { content: string }) => <span>{content}</span>,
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

const jhsSubject: Subject = {
  code: "G7-Q1-MATH",
  slug: "g7-q1-math",
  name: "Mathematics 7",
  grade: "Grade 7",
  term: "Quarter 1",
  level: "Junior High School",
};

function makeAttempt(index: number): TermExamAttemptSummary {
  const score = 20 + (index % 10);
  const total = 30;
  return {
    sessionId: `sess-hist-${index + 1}`,
    subjectSlug: "g7-q1-math",
    subjectCode: "G7-Q1-MATH",
    subjectName: "Mathematics 7",
    scopeLabel: "Quarterly Exam",
    distributionStrategy: "even",
    timeLimitMinutes: 60,
    score,
    total,
    transmutedGrade: 80 + (index % 15),
    remarks: "Satisfactory",
    completedAt: new Date(Date.UTC(2026, 11, 16 - index, 10, 0)).toISOString(),
  };
}

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("ExamHistoryView & Subject Header Alignment (US2)", () => {
  beforeAll(() => {
    if (typeof window.PointerEvent === "undefined") {
      window.PointerEvent = window.MouseEvent as unknown as typeof PointerEvent;
    }
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders Best Score, Latest Score, DepEd transmuted grades, 10-per-page pagination, and Review Answers links", () => {
    const attempts = Array.from({ length: 12 }, (_, i) => makeAttempt(i));
    mockUseSubjectExamHistoryQuery.mockReturnValue({
      isLoading: false,
      data: {
        bestAttempt: attempts[9],
        latestAttempt: attempts[0],
        attempts,
      },
    });

    renderWithQuery(
      <ExamHistoryView subject={jhsSubject} isEntitledToExam={true} />
    );

    expect(screen.getByText(/Best Score/i)).toBeInTheDocument();
    expect(screen.getByText(/Latest Score/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Back to Mathematics 7/i })).toHaveAttribute(
      "href",
      "/curriculum/g7-q1-math"
    );

    // Page 1 shows 10 Review Answers links; Page 2 shows the remaining 2
    const reviewLinksPage1 = screen.getAllByRole("link", { name: /Review Answers/i });
    expect(reviewLinksPage1).toHaveLength(10);
    expect(reviewLinksPage1[0]).toHaveAttribute(
      "href",
      "/curriculum/g7-q1-math/exam?sessionId=sess-hist-1"
    );

    const nextBtn = screen.getByRole("button", { name: /^Next$/i });
    expect(nextBtn).toBeEnabled();
    fireEvent.click(nextBtn);

    const reviewLinksPage2 = screen.getAllByRole("link", { name: /Review Answers/i });
    expect(reviewLinksPage2).toHaveLength(2);
    expect(reviewLinksPage2[0]).toHaveAttribute(
      "href",
      "/curriculum/g7-q1-math/exam?sessionId=sess-hist-11"
    );
  });

  it("opens UpgradeModal when an unentitled student clicks Retake Exam", () => {
    const attempt = makeAttempt(0);
    mockUseSubjectExamHistoryQuery.mockReturnValue({
      isLoading: false,
      data: {
        bestAttempt: attempt,
        latestAttempt: attempt,
        attempts: [attempt],
      },
    });

    renderWithQuery(
      <ExamHistoryView subject={jhsSubject} isEntitledToExam={false} />
    );

    const retakeBtn = screen.getByRole("button", { name: /Retake Exam/i });
    fireEvent.click(retakeBtn);
    expect(openUpgradeModalMock).toHaveBeenCalledTimes(1);
  });

  it("renders encouraging empty state when attempts.length === 0", () => {
    mockUseSubjectExamHistoryQuery.mockReturnValue({
      isLoading: false,
      data: {
        bestAttempt: null,
        latestAttempt: null,
        attempts: [],
      },
    });

    renderWithQuery(
      <ExamHistoryView subject={jhsSubject} isEntitledToExam={true} />
    );

    expect(screen.getByText(/No Quarterly Exam attempts yet/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Take Quarterly Exam/i })).toHaveAttribute(
      "href",
      "/curriculum/g7-q1-math/exam"
    );
  });

  it("LessonList removes inline ExamHistoryCard, separates item/duration caption, and links Exam History button to /curriculum/[slug]/exam/history", () => {
    const attempt = makeAttempt(0);
    mockUseSubjectExamHistoryQuery.mockReturnValue({
      isLoading: false,
      data: {
        bestAttempt: attempt,
        latestAttempt: attempt,
        attempts: [attempt],
      },
    });

    renderWithQuery(<LessonList subject={jhsSubject} isSubscribed={true} />);

    const examCta = screen.getByRole("link", { name: /^Take Quarterly Exam$/i });
    expect(examCta).toHaveAttribute("href", "/curriculum/g7-q1-math/exam");
    expect(examCta.textContent).not.toContain("30 Items");

    const actionsBtn = screen.getByRole("button", { name: /subject actions/i });
    fireEvent.click(actionsBtn);
    const historyLink = screen.getByRole("menuitem", { name: /Exam History/i });
    expect(historyLink).toHaveAttribute("href", "/curriculum/g7-q1-math/exam/history");

    expect(screen.getByText(/30 Items • 60 mins/i)).toBeInTheDocument();

    // Inline ExamHistoryCard content must not exist on LessonList
    expect(screen.queryByText(/Best Score:/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Review Answers/i })).not.toBeInTheDocument();

    // Eyebrow badge "Full Access Pass" must not be rendered even for subscribed users
    expect(screen.queryByText(/Full Access Pass/i)).not.toBeInTheDocument();
  });

  it("GradeTermPicker omits the 'Active: Grade • Quarter' eyebrow badge", () => {
    const { GradeTermPicker: RealGradeTermPicker } = jest.requireActual<
      typeof import("@/features/curriculum/components/GradeTermPicker")
    >("@/features/curriculum/components/GradeTermPicker");

    renderWithQuery(<RealGradeTermPicker subject={jhsSubject} />);

    expect(screen.getByText(/Grade Level & Quarter Selector/i)).toBeInTheDocument();
    expect(screen.queryByText(/Active:\s*Grade 7/i)).not.toBeInTheDocument();
  });
});
