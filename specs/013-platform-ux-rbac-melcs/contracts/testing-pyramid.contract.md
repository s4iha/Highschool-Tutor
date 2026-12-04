# Contract: Three-Tier Automated Testing Pyramid, CI & Governance Amendment

**Feature**: `013-platform-ux-rbac-melcs` | **Covers**: FR-016

---

## 1. Tooling & Package Scripts

### DevDependencies (User-Approved in Q9)
- `@playwright/test`
- `@testing-library/react`
- `@testing-library/jest-dom`
- `jest-environment-jsdom`

### NPM Scripts (`package.json`)
- `"test"`: Runs unit + integration suites (`jest`).
- `"test:unit"`: `"jest --selectProjects unit"` (runs `tests/unit/**/*.test.{ts,tsx}` and `__tests__/**/*.test.{ts,tsx}`).
- `"test:integration"`: `"jest --selectProjects integration --runInBand"` (runs `tests/integration/**/*.integration.test.ts`).
- `"test:e2e"`: `"playwright test"` (runs `tests/e2e/**/*.spec.ts`).
- `"test:ci"`: `"jest --ci"` (CI unit + integration).

### Configuration Files
- `jest.config.ts`: Multi-project Jest config (`unit` project supporting node + `@jest-environment jsdom` component tests with `@testing-library/jest-dom` setup; `integration` project running `tests/integration/**/*.integration.test.ts` with `node` environment).
- `playwright.config.ts`: Targets `tests/e2e`, uses Chromium, starts/connects to Next.js server (`http://127.0.0.1:3000`) via `webServer`, captures trace/screenshot on failure.

---

## 2. Required Test Coverage Inventory

### Tier 1 — Unit Tests (`tests/unit/`)
- `subject-prompt-context.test.ts`: Domain classification across all 7 archetypes, quantitative cue detection, zero `"formula"`/`"solution"` leaks on English/Filipino/AP/HUMSS/EsP.
- `curriculum-dedup.test.ts`: `CANONICAL_SUBJECTS.length === 228`, `UNIQUE_SUBJECT_COUNT === 107`, zero `-t[1-3]-` slugs in canonical list, legacy `g7-t1-math` backward lookup resolution.
- `no-sparkles-icon.test.ts`: Scans `app/`, `features/`, `shared/` to guarantee zero `Sparkles` icon imports or `<Sparkles` usages remain.
- `auth-oauth-config.test.ts`: Verifies Better Auth `accountLinking`, `trustedOrigins`, `prompt: "select_account"`, `onAPIError.errorURL`.
- `melcs-scopes.test.ts`: Verifies `TrackDetail` & `SubjectScopeView` derive competencies & counts from `melcs-index.json` and `groupMelcsIntoLessons` supports `1..30`.

### Tier 2 — Integration Tests (`tests/integration/`)
- `admin-rbac.integration.test.ts`: Invokes actual route handlers (`students`, `students/enroll`, `settings`, `quiz-config/settings`, `lesson-config`, `announcements`) with mocked/resolved sessions for `STUDENT`, `ADMIN`, and `SUPER_ADMIN`, asserting exact `401`/`403`/`200` enforcement.
- `lesson-config-cache.integration.test.ts`: Exercises `PATCH/DELETE /api/v1/admin/lesson-config` + `getLessonsAction` cache invalidation (verifying `isAdminCurated: false` mismatched rows get `melcVersion = null` while `isAdminCurated: true` rows stay intact, and bounds `1..30`).
- `quiz-config-settings.integration.test.ts`: Exercises `GET/PATCH /api/v1/admin/quiz-config/settings` validation, strict field isolation (cannot mutate `monthlyPricePhp`/`trialDurationDays`), and `/api/v1/config` propagation.
- `oauth-linking.integration.test.ts`: Verifies Better Auth `user.create.after` / `account.create.after` linking behavior and `Profile`/`UserRole` provisioning.

### Tier 3 — End-to-End Browser Tests (`tests/e2e/`)
- `landing-and-scopes.spec.ts`: Verifies `StatsBar` real metrics (`107`, `3,878`), new MELCs alignment section, 5-step Learning Pipeline starting with `"Select Subject"` (no interactive quiz, no `"MELCs"` inside step label), centered track hover arrows (bounding box delta `<= 1px`), all 9 tracks visible, `/tracks/[id]` & `/subjects/[slug]` MELCs scopes, and live `trialDurationDays` sync.
- `registration-viewport.spec.ts`: Verifies `/register` at `1280×720` and `1440×900` fits 100% of fields + password strength bar + submit + Google buttons within viewport (`scrollHeight <= innerHeight`, no internal scrollbars) and stacks cleanly at `390×844`.
- `admin-rbac-and-quiz-contrast.spec.ts`: Verifies `ADMIN` sidebar hides Students & Subs / Team / Settings and `/admin/students` redirects to `/admin`; verifies `SubjectCombobox` shows 228 canonical items without Q1/T1 duplicates; verifies Quiz Config correct answer text contrast >= 4.5:1 in both light and dark themes; verifies `/admin/lessons` per-subject lesson config UI.
- `ai-prompts-context.spec.ts`: Verifies English/Humanities lessons & quiz questions show zero `"formula"`/`"Show formula"` prompts in both `AiPromptsHelpModal` and `AITutorDrawer`, while Math questions display them.

---

## 3. CI Workflow Contract (`.github/workflows/ci.yml`)

- **`code-quality` job**: `npm run lint` + `npx tsc --noEmit` + `npm run test:unit`.
- **`integration` job** (with PostgreSQL 15 service): `npx prisma migrate deploy` (or `prisma db push` + migration check) + `npm run test:integration`.
- **`e2e` job**: `npx playwright install --with-deps chromium` + `npm run build` + `npm run test:e2e`.
- **`ci-status` gate**: Requires `code-quality`, `integration`, `build-verification`, and `e2e` to all succeed.

---

## 4. Constitution `v1.1.0` Amendment Specification (`.specify/memory/constitution.md`)

During implementation, propose and apply a `MINOR` amendment (`1.0.0 → 1.1.0`) to `.specify/memory/constitution.md`:
- Update **Principle V (Zero-Mock Quality Assurance & Production Verification)** and **Development Workflow & Quality Gates** to mandate the **Three-Tier Automated Test Pyramid**:
  1. Unit tests (`npm run test:unit`) for pure logic, schemas, and component behavior;
  2. Integration tests (`npm run test:integration`) for API/Server Action RBAC, validation, and Prisma persistence;
  3. End-to-End browser tests (`npm run test:e2e` via Playwright) for critical user journeys, responsive layout invariants, and theme contrast.
- Add **Playwright** and **React Testing Library** to Technology Stack & Architectural Constraints.
