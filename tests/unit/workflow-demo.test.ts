import fs from "fs";
import path from "path";

describe("AcademicWorkflowDemo Consolidated 5-Step Learning Pipeline (FR-006)", () => {
  const demoPath = path.join(
    process.cwd(),
    "features/landing/components/AcademicWorkflowDemo.tsx"
  );
  const demoSource = fs.readFileSync(demoPath, "utf-8");

  it("should render a clean 5-step workflow starting with Select Subject (without MELCs jargon)", () => {
    expect(demoSource).toContain("INTERACTIVE LEARNING PIPELINE");
    expect(demoSource).toContain("How Your Study Flow Works, Step by Step");
    expect(demoSource).toContain('"Select Subject"');
    expect(demoSource).toContain('"01"');
    expect(demoSource).toContain('"05"');
  });

  it("should remove the embedded interactive quiz widget and stale Sparkles icon", () => {
    expect(demoSource).not.toContain("DEMO_SUBJECT_DATA");
    expect(demoSource).not.toContain("Sparkles");
  });

  it("should sync the bottom CTA trial duration dynamically with PublicConfig", () => {
    expect(demoSource).toContain("usePublicConfigQuery");
    expect(demoSource).toContain("Start {trialDays}-Day Free Trial");
  });
});
