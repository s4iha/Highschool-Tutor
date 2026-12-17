/**
 * Normalizes a quiz question stem for cross-batch and cross-lesson deduplication.
 * Client- and server-safe (no server-only or AI SDK imports).
 */
export function normalizeQuestionStem(stem: string): string {
  return stem
    .toLowerCase()
    .replace(/^(kumusta|magandang araw|hello|hi|greetings)[\s!,.-]*/i, "")
    .replace(/^(?:(?:question|tanong)\s*(?:\d+)?[\s.:-]+|\d+[\s.:-]+)/i, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
