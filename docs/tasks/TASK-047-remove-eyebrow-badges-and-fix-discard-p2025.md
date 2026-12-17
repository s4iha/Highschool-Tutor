# Task 047 - Remove Eyebrow Badges & Fix Quiz Discard P2025 Race

**Skills to be used**: `surgical-patch`, `test-driven-development`, `verify-and-stop`

## Description

1. Remove the `'Full Access Pass'` eyebrow badge from `features/curriculum/components/LessonList.tsx` and the `'Active: Grade <n> • Quarter <n>'` eyebrow badge from `features/curriculum/components/GradeTermPicker.tsx`.
2. Fix `discardQuizSessionAction` (`features/curriculum/actions/quiz-session.actions.ts`) throwing Prisma `P2025` (`No record was found for a delete`) when discarding an in-progress quiz session under double-click or concurrent request timing, and synchronously clear cached `["active-quiz-session"]` queries in `ActiveQuizResumptionCard.tsx` (`discardMutation.onSuccess`).

## Verification Checklist

- [x] `LessonList` omits `'Full Access Pass'` badge while retaining non-subscribed trial/limited badges
- [x] `GradeTermPicker` omits `'Active: Grade ... • Quarter ...'` badge and unused `Badge` import
- [x] `discardQuizSessionAction` treats empty IDs and Prisma `P2025` delete-not-found errors idempotently as `{ success: true }`
- [x] `ActiveQuizResumptionCard` clears `["active-quiz-session"]` cache immediately on discard success
- [x] Static checks, unit tests, integration tests, and production build pass cleanly
