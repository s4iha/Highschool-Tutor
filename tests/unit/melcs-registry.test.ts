import { SUBJECTS } from "@/features/curriculum/utils/curriculum-data";
import {
  getMelcSubjectRecord,
  getMelcsForSubject,
  getSubjectLessonMelcBundles,
  getLessonMelcBundle,
  groupMelcsIntoLessons,
  normalizeMelcSubjectSlug,
} from "@/features/curriculum/utils/melcs-registry";

describe("DepEd MELCs Registry & Lesson Grouping (US1)", () => {
  const canonicalSubjects = SUBJECTS.filter(
    (s) => !/^g(7|8|9|10)-t(1|2|3)-/.test(s.slug)
  );

  it("provides non-empty MELCs and lesson bundles for 100% of canonical JHS and SHS subjects", () => {
    const missing: string[] = [];

    for (const subj of canonicalSubjects) {
      const entries = getMelcsForSubject(subj.slug);
      const bundles = getSubjectLessonMelcBundles(subj.slug, 8);
      if (entries.length === 0 || bundles.length === 0) {
        missing.push(subj.slug);
      }
    }

    expect(missing).toEqual([]);
  });

  it("normalizes legacy JHS trimester slugs (g7-t1-math) to quarter slugs (g7-q1-math)", () => {
    expect(normalizeMelcSubjectSlug("g7-t1-math")).toBe("g7-q1-math");
    const q1 = getMelcsForSubject("g7-q1-math");
    const t1 = getMelcsForSubject("g7-t1-math");
    expect(t1.length).toBe(q1.length);
    expect(t1[0]?.competency).toBe(q1[0]?.competency);
  });

  it("aggregates all 4 MAPEH components (Music, Arts, PE, Health) for JHS MAPEH quarters", () => {
    for (const slug of ["g7-q1-mapeh", "g9-q3-mapeh", "g10-q4-mapeh"]) {
      const entries = getMelcsForSubject(slug);
      const components = new Set(entries.map((e) => e.component));
      expect(components.has("Music")).toBe(true);
      expect(components.has("Arts")).toBe(true);
      expect(components.has("Physical Education")).toBe(true);
      expect(components.has("Health")).toBe(true);

      const bundles = getSubjectLessonMelcBundles(slug, 8);
      const bundleComponents = new Set(bundles.map((b) => b.component));
      expect(bundleComponents.size).toBe(4);
    }
  });

  it("maps composite GAS subjects to their parent strand MELCs", () => {
    const drrr = getMelcSubjectRecord("g11-s2-gasdrrr");
    expect(drrr?.source).toBe("parent-melcs-map");
    expect(drrr?.entries.some((e) => e.cgCode?.startsWith("DRR11/12"))).toBe(true);
  });

  it("assigns 100% of a subject-period's MELCs across grouped lessons with zero omissions", () => {
    for (const slug of [
      "g7-q1-math",
      "g8-q2-sci",
      "g10-q1-ap",
      "g11-s1-genmath",
      "g12-s2-abmeco",
      "g9-q3-mapeh",
    ]) {
      const entries = getMelcsForSubject(slug);
      const bundles = getSubjectLessonMelcBundles(slug, 8);
      const assignedIds = bundles.flatMap((b) => b.melcs.map((m) => m.id));
      expect(assignedIds.length).toBe(entries.length);
      expect(new Set(assignedIds).size).toBe(entries.length);
    }
  });

  it("does not fabricate filler lessons when official MELC count is smaller than targetLessons", () => {
    const entries = getMelcsForSubject("g12-s2-workimm");
    expect(entries.length).toBeLessThan(8);
    const bundles = groupMelcsIntoLessons(entries, "Work Immersion", 8);
    expect(bundles.length).toBe(entries.length);
  });

  it("resolves specific lesson bundles by lessonNumber cleanly", () => {
    const b1 = getLessonMelcBundle("g7-q1-math", 1, 8);
    expect(b1).not.toBeNull();
    expect(b1?.lessonNumber).toBe(1);
    expect(b1?.melcCompetencies.length).toBeGreaterThan(0);

    const b2 = getLessonMelcBundle("g7-q1-math", 2, 8);
    expect(b2).not.toBeNull();
    expect(b2?.melcCodes.length).toBeGreaterThan(0);
  });
});
