/**
 * Maps internal JSON parsing, schema validation, and structured AI errors
 * into safe, user-friendly messages while preserving explicit domain errors.
 */
export function sanitizeAiActionError(error: unknown, fallbackMessage: string): string {
  if (!error || !(error instanceof Error)) {
    return fallbackMessage;
  }

  if (
    error instanceof SyntaxError ||
    error.name === "ZodError" ||
    error.name === "StructuredAiOutputError" ||
    /unexpected.*json|json at position|unexpected token|unexpected end of json/i.test(error.message)
  ) {
    return fallbackMessage;
  }

  return error.message || fallbackMessage;
}
