import melcsIndexJson from "../data/melcs-index.json";
import type {
  LessonMelcBundle,
  MelcEntry,
  MelcIndexFile,
  MelcSubjectRecord,
} from "../types/melcs.types";
import { getSubjectBySlug, parseJhsSlug } from "./curriculum-data";

const melcsIndex = melcsIndexJson as unknown as MelcIndexFile;

/**
 * Normalizes legacy JHS trimester slugs (`g7-t1-math`) to canonical quarter slugs (`g7-q1-math`).
 */
export function normalizeMelcSubjectSlug(subjectSlug: string): string {
  const parsed = parseJhsSlug(subjectSlug);
  if (parsed.isJhs) {
    const gNum = parsed.grade.replace(/\D+/g, "") || "7";
    const qNum = parsed.term.replace(/\D+/g, "") || "1";
    return `g${gNum}-q${qNum}-${parsed.abbr.toLowerCase()}`;
  }
  return subjectSlug.toLowerCase();
}

export function getMelcSubjectRecord(
  subjectSlug: string
): MelcSubjectRecord | null {
  const canonical = normalizeMelcSubjectSlug(subjectSlug);
  return melcsIndex.subjects[canonical] ?? null;
}

export function getMelcsForSubject(subjectSlug: string): MelcEntry[] {
  return getMelcSubjectRecord(subjectSlug)?.entries ?? [];
}

function uniqueNonEmpty(values: Array<string | undefined | null>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of values) {
    const trimmed = (v ?? "").trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out;
}

function summarizeCompetencyTitle(
  entries: MelcEntry[],
  subjectName: string,
  lessonNumber: number,
  component?: string
): string {
  const first = entries[0]?.competency ?? "";
  // Strip leading numbering like "1." or "*"
  const cleaned = first
    .replace(/^\d+[\.\)]\s*/, "")
    .replace(/^\*+\s*/, "")
    .replace(/^LO\s*\d+[\.\:]\s*/i, "")
    .trim();

  if (!cleaned) {
    return component
      ? `${component}: Lesson ${lessonNumber}`
      : `${subjectName}: Lesson ${lessonNumber}`;
  }

  // Extract concise phrase up to first semicolon/period or ~75 chars
  const cut = cleaned.split(/[;\n]/)[0].trim();
  const baseTitle =
    cut.length > 78 ? `${cut.slice(0, 75).replace(/\s+\S*$/, "")}...` : cut;
  const capitalized = baseTitle.charAt(0).toUpperCase() + baseTitle.slice(1);

  return component && !capitalized.toLowerCase().includes(component.toLowerCase())
    ? `${component}: ${capitalized}`
    : capitalized;
}

function computeWeekRange(entries: MelcEntry[]): string | undefined {
  const durations = uniqueNonEmpty(entries.map((e) => e.duration));
  if (durations.length === 0) return undefined;
  if (durations.length === 1) return durations[0];
  return `${durations[0]} – ${durations[durations.length - 1]}`;
}

function buildBundle(
  lessonNumber: number,
  chunk: MelcEntry[],
  subjectName: string,
  source: MelcSubjectRecord["source"],
  component?: string
): LessonMelcBundle {
  return {
    lessonNumber,
    suggestedTitle: summarizeCompetencyTitle(
      chunk,
      subjectName,
      lessonNumber,
      component
    ),
    component: component || uniqueNonEmpty(chunk.map((e) => e.component)).join(" / ") || undefined,
    weekRange: computeWeekRange(chunk),
    contentStandards: uniqueNonEmpty(chunk.map((e) => e.contentStandard)),
    performanceStandards: uniqueNonEmpty(chunk.map((e) => e.performanceStandard)),
    melcs: chunk,
    melcCompetencies: uniqueNonEmpty(chunk.map((e) => e.competency)),
    melcCodes: uniqueNonEmpty(chunk.map((e) => e.cgCode)),
    source,
  };
}

/**
 * Partitions an ordered array of MELCs contiguously into `groupCount` chunks,
 * preferring Content Standard boundaries when splitting is close to even.
 * Guarantees 100% of entries appear in exactly one bundle with zero omissions.
 */
function partitionContiguous(
  entries: MelcEntry[],
  groupCount: number
): MelcEntry[][] {
  if (entries.length === 0 || groupCount <= 0) return [];
  if (entries.length <= groupCount) {
    return entries.map((e) => [e]);
  }

  const groups: MelcEntry[][] = [];
  let cursor = 0;

  for (let g = 0; g < groupCount; g++) {
    const remainingEntries = entries.length - cursor;
    const remainingGroups = groupCount - g;
    if (remainingGroups === 1) {
      groups.push(entries.slice(cursor));
      break;
    }

    const idealSize = Math.round(remainingEntries / remainingGroups);
    let end = cursor + Math.max(1, idealSize);
    const maxEnd = entries.length - (remainingGroups - 1);
    const minEnd = cursor + 1;
    end = Math.min(maxEnd, Math.max(minEnd, end));

    // Gently snap +/- 1 toward a Content Standard boundary if available
    if (
      end < maxEnd &&
      entries[end - 1]?.contentStandard &&
      entries[end]?.contentStandard === entries[end - 1]?.contentStandard &&
      entries[end + 1]?.contentStandard !== entries[end]?.contentStandard
    ) {
      end += 1;
    }

    groups.push(entries.slice(cursor, end));
    cursor = end;
  }

  return groups;
}

/**
 * Groups all official MELCs for a subject-term into structured lessons.
 * - For MAPEH (4 distinct components: Music, Arts, Physical Education, Health),
 *   allocates lessons across all 4 components evenly so every component is covered.
 * - For all other subjects, groups sequentially by Week / Content Standard.
 * - Never invents off-syllabus filler lessons when MELC count < targetLessons.
 */
export function groupMelcsIntoLessons(
  entries: MelcEntry[],
  subjectName: string,
  targetLessons: number = 8,
  source: MelcSubjectRecord["source"] = "deped-melcs-file"
): LessonMelcBundle[] {
  if (!entries || entries.length === 0) return [];
  const safeTarget = Math.max(1, Math.min(30, targetLessons));

  // Check if this is multi-component MAPEH (has >= 2 of Music/Arts/PE/Health)
  const mapehOrder = ["Music", "Arts", "Physical Education", "Health"];
  const componentsPresent = mapehOrder.filter((comp) =>
    entries.some((e) => e.component === comp)
  );

  if (componentsPresent.length >= 2) {
    const bundles: LessonMelcBundle[] = [];
    const perCompTarget = Math.max(
      1,
      Math.floor(safeTarget / componentsPresent.length)
    );
    let lessonNum = 1;
    for (const comp of componentsPresent) {
      const compEntries = entries.filter((e) => e.component === comp);
      const chunks = partitionContiguous(compEntries, perCompTarget);
      for (const chunk of chunks) {
        bundles.push(
          buildBundle(lessonNum++, chunk, subjectName, source, comp)
        );
      }
    }
    return bundles;
  }

  const chunks = partitionContiguous(entries, safeTarget);
  return chunks.map((chunk, idx) =>
    buildBundle(idx + 1, chunk, subjectName, source)
  );
}

export function getSubjectLessonMelcBundles(
  subjectSlug: string,
  targetLessons: number = 8
): LessonMelcBundle[] {
  const record = getMelcSubjectRecord(subjectSlug);
  const subject = getSubjectBySlug(subjectSlug);
  const subjectName = record?.subjectName || subject?.name || subjectSlug;

  if (!record || record.entries.length === 0) {
    return [];
  }

  return groupMelcsIntoLessons(
    record.entries,
    subjectName,
    targetLessons,
    record.source
  );
}

export function getLessonMelcBundle(
  subjectSlug: string,
  lessonNumber: number,
  targetLessons: number = 8
): LessonMelcBundle | null {
  const bundles = getSubjectLessonMelcBundles(subjectSlug, targetLessons);
  if (bundles.length === 0) return null;
  return (
    bundles.find((b) => b.lessonNumber === lessonNumber) ??
    bundles[Math.min(bundles.length - 1, Math.max(0, lessonNumber - 1))] ??
    null
  );
}

export function formatMelcPromptBlock(bundle: LessonMelcBundle): string {
  const lines: string[] = [];
  lines.push(`Lesson ${bundle.lessonNumber}: ${bundle.suggestedTitle}`);
  if (bundle.component) {
    lines.push(`Component: ${bundle.component}`);
  }
  if (bundle.weekRange) {
    lines.push(`DepEd Duration: ${bundle.weekRange}`);
  }
  if (bundle.melcCodes.length > 0) {
    lines.push(`DepEd K-12 CG Codes: ${bundle.melcCodes.join(", ")}`);
  }
  if (bundle.contentStandards.length > 0) {
    lines.push(`Content Standards: ${bundle.contentStandards.join(" | ")}`);
  }
  if (bundle.performanceStandards.length > 0) {
    lines.push(
      `Performance Standards: ${bundle.performanceStandards.join(" | ")}`
    );
  }
  lines.push("Official DepEd Most Essential Learning Competencies (MELCs):");
  bundle.melcs.forEach((m, idx) => {
    const codeSuffix = m.cgCode ? ` [${m.cgCode}]` : "";
    const weekSuffix = m.duration ? ` (${m.duration})` : "";
    lines.push(`  ${idx + 1}. ${m.competency}${codeSuffix}${weekSuffix}`);
  });
  return lines.join("\n");
}
