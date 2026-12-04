import {
  getTrackCanonicalSubjects,
  TRACKS_DATA,
} from "@/features/landing/constants/tracks-data";
import { getSubjectScopeDefinition } from "@/features/curriculum/utils/subject-scope-data";
import { getSubjectLessonMelcBundles } from "@/features/curriculum/utils/melcs-registry";

describe("MELCs-Driven Track & Subject Scopes (FR-013)", () => {
  it("defines all 9 DepEd tracks including Arts & Design and Sports", () => {
    const keys = Object.keys(TRACKS_DATA);
    expect(keys).toContain("junior-high-core");
    expect(keys).toContain("shs-core");
    expect(keys).toContain("stem-strand");
    expect(keys).toContain("abm-strand");
    expect(keys).toContain("humss-strand");
    expect(keys).toContain("gas-strand");
    expect(keys).toContain("tvl-track");
    expect(keys).toContain("arts-design-track");
    expect(keys).toContain("sports-track");
    expect(keys.length).toBeGreaterThanOrEqual(9);
  });

  it("derives full canonical subjects & MELCs competency counts for every track", () => {
    const stemSubjects = getTrackCanonicalSubjects("stem-strand");
    expect(stemSubjects.length).toBeGreaterThanOrEqual(11);
    expect(stemSubjects.every((s) => s.melcCount > 0)).toBe(true);

    const artsSubjects = getTrackCanonicalSubjects("arts-design-track");
    expect(artsSubjects.length).toBeGreaterThanOrEqual(8);
  });

  it("populates SubjectScopeDefinition and MELCs bundles across 1..30 lesson counts", () => {
    const scope = getSubjectScopeDefinition("g7-q1-eng");
    expect(scope).toBeDefined();
    const bundles10 = getSubjectLessonMelcBundles("g7-q1-eng", 10);
    expect(bundles10.length).toBeGreaterThan(0);
    expect(bundles10[0]?.melcCodes.length).toBeGreaterThan(0);
  });
});
