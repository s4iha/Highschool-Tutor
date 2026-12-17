export type LessonSectionKind =
  | "objectives"
  | "concepts"
  | "examples"
  | "pitfalls"
  | "takeaways"
  | "self-check"
  | "general";

export interface ParsedLessonSection {
  id: string;
  heading: string;
  level: 2 | 3;
  kind: LessonSectionKind;
  bodyMarkdown: string;
}

export function slugifyLessonHeading(heading: string): string {
  const normalized = heading
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return normalized || "section";
}

function classifyHeadingKind(heading: string): LessonSectionKind {
  const lower = heading.toLowerCase();
  if (/objective|target|melc|competenc|overview/.test(lower)) return "objectives";
  if (/pitfall|tip|mistake|misconception/.test(lower)) return "pitfalls";
  if (/example|application|sample|practice problem/.test(lower)) return "examples";
  if (/takeaway|summary|recap|remember/.test(lower)) return "takeaways";
  if (/self-check|check your|assessment|exercise|quiz/.test(lower)) return "self-check";
  if (/concept|definition|explanation|formula|theorem|theory/.test(lower)) return "concepts";
  return "general";
}

function cleanHeadingText(rawHeading: string): string {
  return rawHeading
    .replace(/\*\*/g, "")
    .replace(/`/g, "")
    .trim();
}

function getUniqueSlug(baseSlug: string, seenCounts: Map<string, number>): string {
  const count = seenCounts.get(baseSlug) ?? 0;
  seenCounts.set(baseSlug, count + 1);
  return count === 0 ? baseSlug : `${baseSlug}-${count + 1}`;
}

/**
 * Splits a Markdown lesson body by ## (level 2) and ### (level 3) headings,
 * generating deterministic anchor IDs and semantic section kinds while
 * ignoring headings inside fenced code blocks.
 */
export function parseLessonSections(markdown: string | null | undefined): ParsedLessonSection[] {
  const trimmed = (markdown ?? "").trim();
  if (!trimmed) return [];

  const lines = trimmed.split(/\r?\n/);
  const seenCounts = new Map<string, number>();
  const sections: ParsedLessonSection[] = [];

  let activeFence: string | null = null;
  let introLines: string[] = [];
  let currentSection: {
    id: string;
    heading: string;
    level: 2 | 3;
    kind: LessonSectionKind;
    lines: string[];
  } | null = null;

  const flushCurrent = () => {
    if (!currentSection) return;
    sections.push({
      id: currentSection.id,
      heading: currentSection.heading,
      level: currentSection.level,
      kind: currentSection.kind,
      bodyMarkdown: currentSection.lines.join("\n").trim(),
    });
    currentSection = null;
  };

  for (const line of lines) {
    const fenceMatch = line.match(/^\s*(```+|~~~+)/);
    if (fenceMatch) {
      const fenceMarker = fenceMatch[1][0];
      if (!activeFence) {
        activeFence = fenceMarker;
      } else if (activeFence === fenceMarker) {
        activeFence = null;
      }
    }

    if (!activeFence) {
      const headingMatch = line.match(/^(#{2,3})\s+(.+?)\s*#*$/);
      if (headingMatch) {
        if (!currentSection && introLines.join("\n").trim().length > 0) {
          sections.push({
            id: getUniqueSlug("introduction", seenCounts),
            heading: "Introduction",
            level: 2,
            kind: "objectives",
            bodyMarkdown: introLines.join("\n").trim(),
          });
          introLines = [];
        } else {
          flushCurrent();
        }

        const level = headingMatch[1].length as 2 | 3;
        const heading = cleanHeadingText(headingMatch[2]);
        const id = getUniqueSlug(slugifyLessonHeading(heading), seenCounts);
        currentSection = {
          id,
          heading,
          level,
          kind: classifyHeadingKind(heading),
          lines: [],
        };
        continue;
      }
    }

    if (currentSection) {
      currentSection.lines.push(line);
    } else {
      introLines.push(line);
    }
  }

  flushCurrent();

  if (sections.length === 0) {
    return [
      {
        id: "lesson-content",
        heading: "Lesson Content",
        level: 2,
        kind: "general",
        bodyMarkdown: trimmed,
      },
    ];
  }

  return sections;
}
