# Task 042 - Resilient Quiz & Lesson JSON Parsing and Generation Recovery

**Skills to be used**: `systematic-debugging`, `surgical-patch`, `test-driven-development`, `code-review-and-quality`

## Description

Fix the `Unexpected non-whitespace character after JSON at position 1008` error encountered during Study Mode and Exam Mode quiz generation and harden all structured AI generation paths (`generateQuizForLesson`, `generateLessonsForSubject`, `generateLessonContentWithGemini`, and `batchTranslateQuizQuestion`) in `features/curriculum/api/gemini-service.ts`, along with downstream session/action/UI error handling.

### Root Causes Identified

1. `extractJsonPayload` only strips a strictly anchored `^```json ... ```$` fence, failing whenever an AI response contains preamble/trailing prose, extra closing fences, or concatenated JSON blocks.
2. `callOpenRouterFallback` omits `response_format: { type: "json_object" }` for `ARRAY` schemas (quizzes and lesson outlines), making trailing prose or multi-block responses likely on fallback.
3. `callGeminiWithModel` only reads `candidates[0].content.parts[0].text` and ignores `finishReason === "MAX_TOKENS"` truncation and multi-part responses.
4. `callGemini` only retries/fails over on HTTP/network errors, not on HTTP 200 responses with unparseable, truncated, or schema-invalid JSON, and `generateQuizForLesson` discards valid earlier batches if a later batch fails.
5. `QuizRunner` triggers a redundant second `getQuizAction` call when `createQuizSessionAction` fails, and raw `SyntaxError` messages leak to the UI toast.

## Verification Checklist

- [x] `extractJsonPayload` and structured JSON parser handle prose/fences around JSON, trailing commas, unescaped LaTeX backslashes, control chars in strings, concatenated arrays, and truncated array element recovery
- [x] `callGeminiWithModel` joins non-thought text parts and propagates `finishReason`
- [x] Structured generation retries and fails over across primary Gemini -> fallback Gemini -> OpenRouter on HTTP 200 parse/truncation/Zod errors, with adaptive quiz batch sizing and item-level array filtering
- [x] `generateQuizForLesson` and `getQuizAction` preserve and serve partial pools when `>= minRequiredCount` (or `>= 5` degraded fallback)
- [x] `QuizRunner` avoids redundant duplicate `getQuizAction` on session creation failure and actions sanitize internal parse/Zod errors
- [x] Unit tests, integration tests, `npx tsc --noEmit`, `npm run lint`, and `npm run build` pass cleanly without errors
