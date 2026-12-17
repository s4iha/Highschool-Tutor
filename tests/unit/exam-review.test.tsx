/**
 * @jest-environment jsdom
 */
import "@testing-library/jest-dom";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { ExamReview } from "@/features/curriculum/components/ExamReview";
import {
  useExamReviewStore,
  EXAM_REVIEW_PAGE_SIZE,
} from "@/features/curriculum/hooks/useExamReviewStore";
import type { QuizQuestion } from "@/features/curriculum/types/curriculum.types";

jest.mock("@/shared/components/ui/MarkdownRenderer", () => ({
  MarkdownRenderer: ({ content }: { content: string }) => <span>{content}</span>,
}));

const sampleQuestions: QuizQuestion[] = [
  {
    question: "What is 2 + 2?",
    options: { A: "3", B: "4", C: "5", D: "6" },
    answer: "B",
    explanation: "Two plus two equals four.",
    sourceLessonNumber: 1,
    sourceLessonTitle: "Arithmetic",
  },
  {
    question: "What is the capital of the Philippines?",
    options: { A: "Cebu", B: "Davao", C: "Manila", D: "Iloilo" },
    answer: "C",
    explanation: "Manila is the capital of the Philippines.",
    sourceLessonNumber: 2,
    sourceLessonTitle: "Geography",
  },
  {
    question: "Which planet is closest to the Sun?",
    options: { A: "Mercury", B: "Venus", C: "Earth", D: "Mars" },
    answer: "A",
    explanation: "Mercury orbits closest to the Sun.",
    sourceLessonNumber: 3,
    sourceLessonTitle: "Solar System",
  },
];

describe("useExamReviewStore & ExamReview (US2)", () => {
  beforeEach(() => {
    useExamReviewStore.setState({ activeSessionId: null, wrongOnly: false });
  });

  it("toggles wrongOnly and resets only when sessionId changes", () => {
    const store = useExamReviewStore.getState();
    expect(store.wrongOnly).toBe(false);

    store.resetForSession("sess-1");
    store.setWrongOnly(true);
    expect(useExamReviewStore.getState().wrongOnly).toBe(true);

    // Same session preserves filter
    useExamReviewStore.getState().resetForSession("sess-1");
    expect(useExamReviewStore.getState().wrongOnly).toBe(true);

    // Switching sessions resets wrongOnly to false
    useExamReviewStore.getState().resetForSession("sess-2");
    expect(useExamReviewStore.getState().wrongOnly).toBe(false);
    expect(useExamReviewStore.getState().activeSessionId).toBe("sess-2");
  });

  it("renders itemized review with breakdown counts, source lessons, No answer badge, and Wrong only filter preserving item numbers", () => {
    render(
      <ExamReview
        sessionId="sess-review-1"
        questions={sampleQuestions}
        userAnswers={{ 0: "B", 1: "A" }} // #1 correct, #2 incorrect, #3 unanswered
        examLabel="Quarterly Exam"
      />
    );

    expect(screen.getByText(/1 Correct/i)).toBeInTheDocument();
    expect(screen.getByText(/1 Incorrect/i)).toBeInTheDocument();
    expect(screen.getByText(/1 Unanswered/i)).toBeInTheDocument();

    expect(screen.getByText("Item #1")).toBeInTheDocument();
    expect(screen.getByText("Item #2")).toBeInTheDocument();
    expect(screen.getByText("Item #3")).toBeInTheDocument();

    expect(screen.getByText("Lesson 1: Arithmetic")).toBeInTheDocument();
    expect(screen.getByText("Lesson 2: Geography")).toBeInTheDocument();
    expect(screen.getByText("Lesson 3: Solar System")).toBeInTheDocument();

    expect(screen.getByText("Correct")).toBeInTheDocument();
    expect(screen.getByText("Incorrect")).toBeInTheDocument();
    expect(screen.getByText("No answer")).toBeInTheDocument();

    expect(screen.getByText("Two plus two equals four.")).toBeInTheDocument();
    expect(screen.getByText("Manila is the capital of the Philippines.")).toBeInTheDocument();
    expect(screen.getByText("Mercury orbits closest to the Sun.")).toBeInTheDocument();

    // Toggle Wrong only
    const toggle = screen.getByRole("button", { name: /Wrong only/i });
    fireEvent.click(toggle);

    expect(screen.queryByText("Item #1")).not.toBeInTheDocument();
    expect(screen.getByText("Item #2")).toBeInTheDocument();
    expect(screen.getByText("Item #3")).toBeInTheDocument();
  });

  it("shows Perfect score empty-filter state and Show all items reset button on 100% score", () => {
    render(
      <ExamReview
        sessionId="sess-perfect"
        questions={sampleQuestions}
        userAnswers={{ 0: "B", 1: "C", 2: "A" }}
        examLabel="Semester Exam"
      />
    );

    const toggle = screen.getByRole("button", { name: /Wrong only/i });
    fireEvent.click(toggle);

    expect(
      screen.getByText(/Perfect score! All items answered correctly\./i)
    ).toBeInTheDocument();

    const showAllBtn = screen.getByRole("button", { name: /Show all items/i });
    fireEvent.click(showAllBtn);
    expect(screen.getByText("Item #1")).toBeInTheDocument();
  });

  describe("Paginated ExamReview & Quick Jump (Feature 015 US1)", () => {
    const fifteenQuestions: QuizQuestion[] = Array.from({ length: 15 }, (_, idx) => ({
      question: `Question text ${idx + 1}`,
      options: { A: "Opt A", B: "Opt B", C: "Opt C", D: "Opt D" },
      answer: "B" as const,
      explanation: `Explanation ${idx + 1}`,
      sourceLessonNumber: (idx % 5) + 1,
      sourceLessonTitle: `Lesson Title ${(idx % 5) + 1}`,
    }));

    it("exports EXAM_REVIEW_PAGE_SIZE = 5 and manages currentPage resets cleanly in useExamReviewStore", () => {
      expect(EXAM_REVIEW_PAGE_SIZE).toBe(5);
      expect(useExamReviewStore.getState().currentPage).toBe(1);

      useExamReviewStore.getState().resetForSession("sess-pag-1");
      useExamReviewStore.getState().setCurrentPage(3);
      expect(useExamReviewStore.getState().currentPage).toBe(3);

      // Clamping < 1 to 1
      useExamReviewStore.getState().setCurrentPage(-2);
      expect(useExamReviewStore.getState().currentPage).toBe(1);

      useExamReviewStore.getState().setCurrentPage(3);
      // Toggling wrongOnly resets currentPage to 1
      useExamReviewStore.getState().setWrongOnly(true);
      expect(useExamReviewStore.getState().currentPage).toBe(1);
      expect(useExamReviewStore.getState().wrongOnly).toBe(true);

      // Switching session resets both wrongOnly and currentPage
      useExamReviewStore.getState().setCurrentPage(2);
      useExamReviewStore.getState().resetForSession("sess-pag-2");
      expect(useExamReviewStore.getState().wrongOnly).toBe(false);
      expect(useExamReviewStore.getState().currentPage).toBe(1);
    });

    it("renders 5 items per page with Previous/Next, windowed numbered pages, quick item-jump, and Wrong only reset from Page 3 to Page 1", () => {
      // Make items #2, #7, #12 incorrect; #14 unanswered; others correct
      const answers: Record<number, "A" | "B" | "C" | "D"> = {};
      for (let i = 0; i < 15; i++) {
        if (i === 13) continue; // #14 unanswered
        answers[i] = i === 1 || i === 6 || i === 11 ? "A" : "B";
      }

      render(
        <ExamReview
          sessionId="sess-15"
          questions={fifteenQuestions}
          userAnswers={answers}
          examLabel="Quarterly Exam"
        />
      );

      // Page 1 shows items #1..#5 and hides #6
      expect(screen.getByText(/Showing 1.*5 of 15 items/i)).toBeInTheDocument();
      expect(screen.getByText("Item #1")).toBeInTheDocument();
      expect(screen.getByText("Item #5")).toBeInTheDocument();
      expect(screen.queryByText("Item #6")).not.toBeInTheDocument();

      const prevBtn = screen.getByRole("button", { name: /^Previous$/i });
      const nextBtn = screen.getByRole("button", { name: /^Next$/i });
      expect(prevBtn).toBeDisabled();
      expect(nextBtn).toBeEnabled();

      // Page 1 is current
      const page1Btn = screen.getByRole("button", { name: "Page 1" });
      expect(page1Btn).toHaveAttribute("aria-current", "page");

      // Navigate via Next -> Page 2 (#6..#10)
      fireEvent.click(nextBtn);
      expect(screen.getByText(/Showing 6.*10 of 15 items/i)).toBeInTheDocument();
      expect(screen.getByText("Item #6")).toBeInTheDocument();
      expect(screen.queryByText("Item #5")).not.toBeInTheDocument();

      // Navigate to Page 3 via numbered button
      const page3Btn = screen.getByRole("button", { name: "Page 3" });
      fireEvent.click(page3Btn);
      expect(page3Btn).toHaveAttribute("aria-current", "page");
      expect(nextBtn).toBeDisabled();
      expect(screen.getByText("Item #11")).toBeInTheDocument();
      expect(screen.getByText("Item #15")).toBeInTheDocument();

      // Quick jump back to Item #7 (lands on Page 2)
      const jumpSelect = screen.getByLabelText("Jump to item");
      fireEvent.change(jumpSelect, { target: { value: "7" } });
      expect(screen.getByText("Item #7")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Page 2" })).toHaveAttribute(
        "aria-current",
        "page"
      );

      // Go back to Page 3, then toggle Wrong only -> resets to Page 1 and keeps original #2, #7, #12, #14
      fireEvent.click(screen.getByRole("button", { name: "Page 3" }));
      fireEvent.click(screen.getByRole("button", { name: /Wrong only/i }));

      expect(useExamReviewStore.getState().currentPage).toBe(1);
      expect(screen.getByText("Item #2")).toBeInTheDocument();
      expect(screen.getByText("Item #7")).toBeInTheDocument();
      expect(screen.getByText("Item #12")).toBeInTheDocument();
      expect(screen.getByText("Item #14")).toBeInTheDocument();
      // Only 4 wrong/unanswered items -> pagination hidden cleanly
      expect(screen.queryByRole("button", { name: /^Next$/i })).not.toBeInTheDocument();
    });

    it("hides pagination controls when total items <= 5", () => {
      render(
        <ExamReview
          sessionId="sess-small"
          questions={sampleQuestions}
          userAnswers={{ 0: "B", 1: "A", 2: "A" }}
          examLabel="Quarterly Exam"
        />
      );
      expect(screen.queryByRole("button", { name: /^Next$/i })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /^Previous$/i })).not.toBeInTheDocument();
    });
  });
});
