# Contract: Quiz Session Keepalive Progress API

**Endpoint**: `POST /api/v1/curriculum/quiz-sessions/[sessionId]/progress`  
**File**: `app/api/v1/curriculum/quiz-sessions/[sessionId]/progress/route.ts`  
**Caller**: `QuizRunner.tsx` on `pagehide` and `visibilitychange` (`hidden`) via `navigator.sendBeacon` (with `fetch(..., { keepalive: true })` fallback)

---

## 1. Request Specification

### Route Signature (Next.js 16 Async Params)

```ts
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
): Promise<NextResponse>
```

### Headers & Transport Compatibility
- Accepts `application/json` (from `fetch(..., { keepalive: true })` and `navigator.sendBeacon` `Blob`) as well as `text/plain` JSON body strings sent by `sendBeacon`.
- Route handler reads `const rawText = await req.text()` and parses JSON safely (`try { JSON.parse(rawText) } catch { ... }`).

### Request Body Schema (Zod `quizSessionProgressBodySchema`)

```json
{
  "activeQuestionIndex": 4,
  "userAnswers": {
    "0": "B",
    "1": "C",
    "4": "A"
  }
}
```

| Field | Type | Validation Rules |
|---|---|---|
| `activeQuestionIndex` | `number` | Integer `>= 0`, `<= 500`; clamped server-side to `[0, Math.max(0, session.questionCount - 1)]` |
| `userAnswers` | `Record<string, "A" \| "B" \| "C" \| "D">` | Keys must match `/^\d+$/`; server filters keys to `0 <= Number(k) < session.questionCount` |

---

## 2. Security & Business Rules

1. **Authentication**: Calls `getCurrentUser()`. If `!sessionUser?.id`, returns `401 Unauthorized` `{ success: false, error: "Unauthorized" }`.
2. **Session Lookup**: Queries `prisma.quizSession.findUnique({ where: { id: sessionId } })`. If missing, returns `404 Not Found` `{ success: false, error: "Quiz session not found" }`.
3. **Ownership Verification**: Requires `session.userId === sessionUser.id`. If `session.userId !== sessionUser.id`, returns `403 Forbidden` `{ success: false, error: "Forbidden" }`.
4. **Completed Session Safety (Idempotent No-Op)**: If `session.completedAt !== null`, MUST NOT modify `activeQuestionIndex`, `userAnswers`, `score`, or `completedAt`. Returns `200 OK` `{ success: true, ignored: true, reason: "already_completed" }`.
5. **Persistence**: Updates `prisma.quizSession.update({ where: { id: sessionId }, data: { activeQuestionIndex: clampedIndex, userAnswers: sanitizedAnswers } })`.

---

## 3. Response Specifications

- **`200 OK` (Persisted)**:
  ```json
  { "success": true }
  ```
- **`200 OK` (Ignored — Completed)**:
  ```json
  { "success": true, "ignored": true, "reason": "already_completed" }
  ```
- **`400 Bad Request` (Invalid JSON or Zod Validation Error)**:
  ```json
  { "success": false, "error": "Invalid progress payload" }
  ```
- **`401 Unauthorized`**:
  ```json
  { "success": false, "error": "Unauthorized" }
  ```
- **`403 Forbidden`**:
  ```json
  { "success": false, "error": "Forbidden" }
  ```
- **`404 Not Found`**:
  ```json
  { "success": false, "error": "Quiz session not found" }
  ```

---

## 4. Client Flushing Contract (`QuizRunner.tsx`)

- **Synchronous Tracking Ref**: `latestProgressRef` stores `{ sessionId, activeQuestionIndex, userAnswers, isSubmitted, loading, isSubmitting, isDirty }` and is updated synchronously when an option is selected or `currentIndex` changes.
- **Debounced Server Action**: Existing 300ms debounced `saveQuizProgressAction` remains active for normal editing; its timeout is cancelled if `handleSubmitExam` begins.
- **Unload / Hide Listeners**:
  - `pagehide` -> calls `flushProgressBeacon()`
  - `visibilitychange` -> when `document.visibilityState === "hidden"`, calls `flushProgressBeacon()`
  - `beforeunload` -> when `sessionId && !isSubmitted && !loading && !isSubmittingRef.current && Object.keys(latestProgressRef.current.userAnswers).length > 0`, invokes `event.preventDefault()` and sets `event.returnValue = ""`.
- **URL Session Sync for Reload Recovery**:
  - When `createQuizSessionAction` or `createTermExamSessionAction` returns a new `sessionId`, `QuizRunner` updates browser history with `window.history.replaceState` including `?sessionId=${res.sessionId}` so hard page reloads resume the exact in-progress or just-submitted session.
