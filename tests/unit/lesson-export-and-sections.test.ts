/**
 * @jest-environment jsdom
 */
import {
  slugifyLessonHeading,
  parseLessonSections,
  type ParsedLessonSection,
} from "@/features/curriculum/utils/lesson-sections";
import {
  buildLessonMarkdownFilename,
  buildLessonMarkdownDownload,
  downloadLessonMarkdown,
} from "@/features/curriculum/utils/lesson-export";

describe("parseLessonSections & slugifyLessonHeading", () => {
  it("slugifies headings deterministically", () => {
    expect(slugifyLessonHeading("1. Learning Objectives & MELC Targets")).toBe(
      "1-learning-objectives-melc-targets"
    );
    expect(slugifyLessonHeading("  ***  ")).toBe("section");
  });

  it("extracts headings, semantic kinds, slug IDs, and bodyMarkdown", () => {
    const markdown = [
      "Intro paragraph before any heading.",
      "",
      "## 1. Learning Objectives & MELC Targets",
      "Targets body line 1.",
      "",
      "## 2. Core Concepts & Detailed Explanations",
      "Concept intro.",
      "### Key Formulas",
      "$E = mc^2$",
      "",
      "## 3. Philippine-Context Worked Examples",
      "Example 1: Jeepney fare calculation.",
      "",
      "## 4. Common Pitfalls & Study Tips",
      "Avoid division by zero.",
      "",
      "## 5. Key Takeaways",
      "- Summary bullet",
      "",
      "## 6. Self-Check Questions",
      "1. What is 2+2?",
      "",
      "## 2. Core Concepts & Detailed Explanations",
      "Duplicate heading check.",
    ].join("\n");

    const sections: ParsedLessonSection[] = parseLessonSections(markdown);

    expect(sections[0].heading).toBe("Introduction");
    expect(sections[0].id).toBe("introduction");
    expect(sections[0].bodyMarkdown).toContain("Intro paragraph");

    const objectives = sections.find((s) => s.kind === "objectives" && s.level === 2 && s.id !== "introduction");
    expect(objectives?.heading).toBe("1. Learning Objectives & MELC Targets");
    expect(objectives?.bodyMarkdown).toContain("Targets body line 1.");

    const sub = sections.find((s) => s.heading === "Key Formulas");
    expect(sub?.level).toBe(3);
    expect(sub?.kind).toBe("concepts");

    expect(sections.some((s) => s.kind === "examples")).toBe(true);
    expect(sections.some((s) => s.kind === "pitfalls")).toBe(true);
    expect(sections.some((s) => s.kind === "takeaways")).toBe(true);
    expect(sections.some((s) => s.kind === "self-check")).toBe(true);

    const dupes = sections.filter((s) => s.heading === "2. Core Concepts & Detailed Explanations");
    expect(dupes).toHaveLength(2);
    expect(dupes[0].id).not.toBe(dupes[1].id);
  });

  it("returns a single fallback section when markdown has no level-2/3 headings", () => {
    const sections = parseLessonSections("Plain paragraph content.\n\nSecond paragraph.");
    expect(sections).toHaveLength(1);
    expect(sections[0].id).toBe("lesson-content");
    expect(sections[0].level).toBe(2);
    expect(sections[0].kind).toBe("general");
    expect(sections[0].bodyMarkdown).toContain("Plain paragraph content.");
  });

  it("ignores headings inside fenced code blocks", () => {
    const markdown = [
      "## Real Heading",
      "```markdown",
      "## Not a Heading Inside Code",
      "```",
      "After code block.",
    ].join("\n");

    const sections = parseLessonSections(markdown);
    expect(sections).toHaveLength(1);
    expect(sections[0].heading).toBe("Real Heading");
    expect(sections[0].bodyMarkdown).toContain("## Not a Heading Inside Code");
  });
});

describe("lesson-export utilities", () => {
  const subject = {
    code: "G7-Q1-MATH",
    name: "Mathematics 7",
    grade: "Grade 7",
    term: "Quarter 1",
    level: "Junior High School" as const,
  };

  it("builds a clean kebab-case .md filename", () => {
    const filename = buildLessonMarkdownFilename({
      subjectSlug: "g7-q1-math",
      lessonNumber: 1,
      lessonTitle: "Sets and Subsets: Part I!",
    });
    expect(filename).toBe("g7-q1-math-lesson-1-sets-and-subsets-part-i.md");
  });

  it("builds structured Markdown with DepEd metadata and avoids duplicating existing Key Takeaways", () => {
    const withTakeawaysInBody = buildLessonMarkdownDownload({
      subject,
      material: {
        subjectSlug: "g7-q1-math",
        lessonNumber: 1,
        lessonTitle: "Sets and Subsets",
        melcCodes: ["M7NS-Ia-1"],
        melcCompetencies: ["Illustrates well-defined sets and subsets."],
        content: "## 1. Learning Objectives\nText\n\n## 5. Key Takeaways\n- Already here",
        keyTakeaways: ["Already here", "Duplicate candidate"],
      },
    });

    expect(withTakeawaysInBody).toContain("# Lesson 1: Sets and Subsets");
    expect(withTakeawaysInBody).toContain("G7-Q1-MATH");
    expect(withTakeawaysInBody).toContain("M7NS-Ia-1");
    expect(withTakeawaysInBody).toContain("Illustrates well-defined sets and subsets.");
    expect(withTakeawaysInBody).not.toContain("Duplicate candidate");

    const withoutTakeawaysInBody = buildLessonMarkdownDownload({
      subject,
      material: {
        subjectSlug: "g7-q1-math",
        lessonNumber: 2,
        lessonTitle: "Set Operations",
        content: "## 1. Overview\nDetailed content.",
        keyTakeaways: ["Union combines elements", "Intersection shares elements"],
      },
    });
    expect(withoutTakeawaysInBody).toContain("## Key Takeaways");
    expect(withoutTakeawaysInBody).toContain("- Union combines elements");
  });

  it("triggers a browser Blob download for Markdown export", () => {
    const createObjectURL = jest.fn(() => "blob:mock-url");
    const revokeObjectURL = jest.fn();
    Object.defineProperty(URL, "createObjectURL", {
      value: createObjectURL,
      writable: true,
      configurable: true,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      value: revokeObjectURL,
      writable: true,
      configurable: true,
    });

    const clickSpy = jest
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    downloadLessonMarkdown("lesson-1.md", "# Test");

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:mock-url");

    clickSpy.mockRestore();
  });
});
