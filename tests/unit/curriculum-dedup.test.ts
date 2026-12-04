import {
  CANONICAL_SUBJECTS,
  CANONICAL_SUBJECT_COUNT,
  SUBJECTS,
  UNIQUE_SUBJECT_COUNT,
  getSubjectBySlug,
} from "@/features/curriculum/utils/curriculum-data";

describe("Canonical Curriculum Subject Deduplication (FR-017)", () => {
  it("exports exactly 228 canonical curriculum offerings and 107 unique subjects", () => {
    expect(CANONICAL_SUBJECTS.length).toBe(228);
    expect(CANONICAL_SUBJECT_COUNT).toBe(228);
    expect(UNIQUE_SUBJECT_COUNT).toBe(107);
    expect(SUBJECTS.length).toBe(324);
  });

  it("contains zero legacy -t1-/-t2-/-t3- trimester duplicates in CANONICAL_SUBJECTS", () => {
    const legacyInCanonical = CANONICAL_SUBJECTS.filter((s) =>
      /-t[1-3]-/.test(s.slug)
    );
    expect(legacyInCanonical).toHaveLength(0);

    const g7Q1Math = CANONICAL_SUBJECTS.filter(
      (s) => s.grade === "Grade 7" && s.term === "Quarter 1" && s.name === "Mathematics"
    );
    expect(g7Q1Math).toHaveLength(1);
    expect(g7Q1Math[0]?.slug).toBe("g7-q1-math");
  });

  it("preserves backward-compatible lookup for legacy trimester slugs", () => {
    const legacy = getSubjectBySlug("g7-t1-math");
    expect(legacy).toBeDefined();
    expect(legacy?.name).toBe("Mathematics");
  });
});
