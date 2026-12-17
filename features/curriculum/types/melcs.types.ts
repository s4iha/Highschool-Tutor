export const CURRENT_MELC_VERSION = "melcs-v1" as const;
export const CURRENT_LESSON_MATERIAL_VERSION = "melcs-v2" as const;

export type MelcSourceKind =
  | "deped-melcs-file"
  | "parent-melcs-map"
  | "deped-cg-fallback";

export interface MelcEntry {
  id: string;
  subjectKey: string;
  gradeLevel: string;
  quarter: string;
  component?: string;
  contentStandard: string;
  performanceStandard: string;
  competency: string;
  duration?: string;
  cgCode?: string;
}

export interface LessonMelcBundle {
  lessonNumber: number;
  suggestedTitle: string;
  component?: string;
  weekRange?: string;
  contentStandards: string[];
  performanceStandards: string[];
  melcs: MelcEntry[];
  melcCompetencies: string[];
  melcCodes: string[];
  source: MelcSourceKind;
}

export interface MelcSubjectRecord {
  subjectKey: string;
  subjectName: string;
  gradeLevel: string;
  quarter: string;
  source: MelcSourceKind;
  sourceFile?: string;
  entries: MelcEntry[];
}

export interface MelcIndexFile {
  version: string;
  generatedAt: string;
  totalSubjects: number;
  totalEntries: number;
  subjects: Record<string, MelcSubjectRecord>;
}
