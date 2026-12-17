import type { LessonMaterialData } from "../actions/lesson-material.actions";
import type { Subject } from "../types/curriculum.types";

function sanitizeFilenameSegment(value: string, maxLength = 64): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLength)
    .replace(/-+$/g, "");
}

export function buildLessonMarkdownFilename(params: {
  subjectSlug: string;
  lessonNumber: number;
  lessonTitle: string;
}): string {
  const safeSubject = sanitizeFilenameSegment(params.subjectSlug, 40) || "subject";
  const lessonNumber = Math.max(1, Math.floor(params.lessonNumber));
  const safeTitle = sanitizeFilenameSegment(params.lessonTitle, 64) || "study-guide";
  return `${safeSubject}-lesson-${lessonNumber}-${safeTitle}.md`;
}

export function buildLessonMarkdownDownload(params: {
  subject: Pick<Subject, "code" | "name" | "grade" | "term" | "level">;
  material: LessonMaterialData;
}): string {
  const { subject, material } = params;
  const melcCodes = material.melcCodes ?? [];
  const melcCompetencies = material.melcCompetencies ?? [];
  const trimmedContent = material.content.trim();

  const headerLines = [
    `# Lesson ${material.lessonNumber}: ${material.lessonTitle}`,
    "",
    `- **Subject**: ${subject.name}`,
    `- **Code**: ${subject.code}`,
    `- **Grade & Term**: ${subject.grade} — ${subject.term} (${subject.level})`,
    `- **Lesson #**: ${material.lessonNumber}`,
    `- **DepEd CG Codes**: ${
      melcCodes.length > 0 ? melcCodes.join(", ") : "Aligned with DepEd MELCs / MATATAG"
    }`,
  ];

  if (melcCompetencies.length > 0) {
    headerLines.push("- **Official MELCs**:");
    for (const comp of melcCompetencies) {
      headerLines.push(`  - ${comp}`);
    }
  }

  headerLines.push("", "---", "", trimmedContent);

  const takeaways = material.keyTakeaways?.filter((t) => t.trim().length > 0) ?? [];
  const hasTakeawaysHeading = /^##\s*(?:\d+\.\s*)?key\s+takeaways\b/im.test(trimmedContent);
  if (takeaways.length > 0 && !hasTakeawaysHeading) {
    headerLines.push("", "## Key Takeaways", "");
    for (const item of takeaways) {
      headerLines.push(`- ${item}`);
    }
  }

  headerLines.push("");
  return headerLines.join("\n");
}

export function downloadLessonMarkdown(filename: string, markdownContent: string): void {
  const blob = new Blob([markdownContent], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  try {
    anchor.click();
  } finally {
    anchor.remove();
    URL.revokeObjectURL(url);
  }
}
