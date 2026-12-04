# Feature Specification: AI Concurrency Hardening, Cache Stampede Protection & Model Tier Routing

**Feature Branch**: `012-ai-concurrency-reliability`

**Created**: 2026-12-04

**Status**: Draft

**Input**: User description: "Harden AI lesson, quiz, and live tutoring workflows so that 100+ concurrent students do not fail, time out, or trigger redundant upstream AI generation calls — using storage-first short-circuiting for pregenerated/curated lessons, single-flight cache-stampede coalescing, separated fast interactive vs. offline batch AI routing tiers with tuned timeouts and automatic failover, and per-student burst rate limiting for live AI tutoring."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Instant Zero-AI Delivery of Pregenerated & Curated Lessons (Priority: P1)

As a student opening a lesson whose study material has already been pregenerated or manually curated by an administrator, I want the system to serve that saved lesson directly from persistent storage without checking or regenerating the subject outline first, so that 100+ classmates opening the same lesson load it immediately with zero external AI dependency.

**Why this priority**: Currently, opening an already-saved lesson can still trigger an upstream AI call if its parent subject outline lacks an updated alignment stamp. Eliminating unnecessary AI calls on already-stored lessons immediately prevents demand spikes and transient service-unavailable errors during class hours.

**Independent Test**: Can be fully tested by storing an aligned or administrator-curated lesson study guide while leaving its parent subject outline stale or absent, then requesting the lesson concurrently across 100 simulated learners and confirming zero upstream AI requests are issued and all requests succeed immediately.

**Acceptance Scenarios**:

1. **Given** an aligned or administrator-curated lesson study guide exists in persistent storage, **When** a student opens that lesson, **Then** the system checks and serves the stored lesson directly after verifying enrollment/trial access without triggering an outline refresh or external AI request.
2. **Given** a subject has 100+ students concurrently opening the same pregenerated lesson, **When** the requests arrive simultaneously, **Then** 100% of learners receive the stored lesson content in under 500 milliseconds and zero external AI quota is consumed.
3. **Given** an administrator has manually curated a lesson's study material, **When** a learner opens the lesson even while automated curriculum alignment versions evolve, **Then** the curated material is preserved and served immediately without triggering automated regeneration.

---

### User Story 2 - Concurrent Request Coalescing / Stampede Protection (Priority: P1)

As a student in a large class opening an uncached curriculum lesson or quiz for the first time at the exact same moment as classmates, I want the system to merge duplicate simultaneous generation requests for the same curriculum resource into a single shared generation run, so that the upstream AI provider does not reject all students with rate-limit or overload errors.

**Why this priority**: Without single-flight coalescing, 100 concurrent misses for the same uncached lesson outline, study guide, or quiz bank fire 100 identical upstream requests simultaneously, exhausting rate quotas and multiplying token spend by 100×.

**Independent Test**: Can be fully tested by simulating 100 simultaneous cache-miss requests for the same uncached lesson outline, study material, or quiz bank and verifying that only one upstream generation request executes while all 100 callers receive the resulting persisted content (or a synchronized failure notice if upstream fails).

**Acceptance Scenarios**:

1. **Given** an uncached lesson outline, study guide, or quiz bank, **When** 100 students request that same curriculum resource simultaneously, **Then** only one upstream AI generation run executes, persists the completed artifact, and resolves all 100 waiting requests with the same valid content.
2. **Given** a single-flight generation slot is currently active for a lesson and a second request arrives after the first caller completes and saves the artifact, **When** the slot clears, **Then** subsequent requests read the newly saved artifact directly from persistent storage without invoking AI again.
3. **Given** an active single-flight generation run fails due to an upstream error or timeout, **When** the failure occurs, **Then** the coordination slot is immediately released so subsequent attempts can recover rather than remaining permanently blocked.
4. **Given** two simultaneous requests target distinct lessons (e.g., Lesson 1 and Lesson 2) or distinct subjects, **When** they execute at the same time, **Then** their coordination slots are independent and do not block each other.

---

### User Story 3 - Separated Interactive vs. Offline Batch AI Routing Tiers (Priority: P2)

As a student using live tutoring or waiting on an on-demand fallback, I want live student-facing requests to route through a low-latency, high-throughput AI model tier with resilient timeout and swift failover guarantees, while administrators running offline bulk pre-generation can continue using a richer batch tier without degrading classroom responsiveness.

**Why this priority**: Heavy reasoning/generation models can take 35–80+ seconds per quiz batch and trigger client-side abort timeouts or peak-hour overload (`503 UNAVAILABLE`) under interactive load, whereas splitting live interactive traffic from offline pre-generation keeps live classrooms fast and resilient.

**Independent Test**: Can be fully tested by configuring distinct routing profiles for interactive requests vs. batch pre-generation jobs, simulating primary-tier overload/timeouts on interactive calls, and confirming swift failover completes within configured budgets while offline batch jobs use the richer profile and longer timeout budget.

**Acceptance Scenarios**:

1. **Given** separate routing profiles for interactive student requests and offline batch jobs, **When** a student triggers a live AI tutor reply or an on-demand fallback generation, **Then** the request selects the fast interactive tier and falls back automatically to secondary/tertiary interactive options upon transient overload or gateway errors.
2. **Given** an administrator runs bulk curriculum pre-generation offline, **When** the batch job generates multi-section lessons or 15-item quiz batches, **Then** it uses the batch quality profile and an extended request timeout budget so large structured responses do not abort prematurely mid-generation.
3. **Given** all configured interactive providers experience temporary upstream unavailability, **When** a student triggers a live request, **Then** the system returns a clear, non-technical retry message without exposing raw upstream error dumps, stack traces, or credentials.

---

### User Story 4 - Per-Student Burst Rate Limiting for Live AI Tutoring (Priority: P3)

As a platform operator supporting classrooms of 100+ simultaneous learners, I want per-student concurrency and burst rate limits on live AI tutoring messages so that a single learner double-clicking or spamming messages cannot exhaust shared AI quota for the rest of the class.

**Why this priority**: Unlike lessons and quizzes, live Socratic tutoring responses are personalized per conversation turn and cannot be globally pre-cached; guarding per-student bursts keeps shared interactive throughput available for everyone.

**Independent Test**: Can be fully tested by sending rapid back-to-back or simultaneous tutoring requests from the same student identity and verifying that concurrent duplicates and excessive bursts are rejected cleanly with a friendly cooldown prompt and zero AI quota/credit deduction, while distinct students remain unaffected.

**Acceptance Scenarios**:

1. **Given** a student already has an active in-flight tutoring request, **When** that student submits another message before the first finishes (such as double-clicking submit), **Then** the duplicate request is rejected with a clear wait message and deducts zero AI usage credits.
2. **Given** a student submits messages faster than the permitted burst window (defaulting to 10 requests per minute per student), **When** the next request exceeds the window, **Then** the system blocks the excess request with an estimated cooldown hint, preserves the student's drafted prompt in the UI, and deducts zero credits.
3. **Given** Student A hits their personal burst limit, **When** Student B in the same classroom sends a valid tutoring message, **Then** Student B's request succeeds normally without interference.

---

### Edge Cases

- What happens when the initial caller that initiated a coalesced generation request disconnects or navigates away mid-flight? The shared generation task MUST complete persistence cleanly for the remaining waiting callers before releasing the slot.
- How does the system handle an administrator triggering a manual single-lesson or subject-wide regeneration while students are actively viewing that lesson? Existing saved content continues serving cleanly until the replacement artifact finishes generating and passes validation, never leaving partially written records.
- What happens when two sequential quiz-pool top-up requests occur back-to-back for an Exam Mode session (where required item count exceeds existing pool size)? The single-flight key MUST scope to the curriculum resource (`outline`, `material`, or `quiz`) so concurrent Exam Mode entrants share the same pool expansion rather than duplicating batches.
- What happens when a student's subscription/trial access check fails on an already-cached lesson? Access control (authentication, trial subject cap, free lesson cap, expiration) MUST still execute before returning any cached study material so DB-first short-circuiting never bypasses authorization or monetization guardrails.
- How are transient network hiccups handled in burst rate limiting? Only successfully accepted requests count toward the per-student rate window; rejected requests do not consume AI credits and extend no artificial penalties beyond the active window.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST evaluate access controls (role, trial limit, and subscription status) and then check persistent storage for an aligned or administrator-curated lesson study guide **before** requesting or regenerating the parent subject outline.
- **FR-002**: System MUST return already-aligned or administrator-curated study guides directly from persistent storage with zero upstream AI calls, enriching missing reference codes cleanly from the local curriculum index when needed.
- **FR-003**: System MUST provide single-flight request coalescing for curriculum generation pipelines (lesson outlines, study materials, and quiz question banks / top-ups) keyed by curriculum type and target resource identifier.
- **FR-004**: When multiple callers concurrently miss storage for the same curriculum key, the system MUST invoke upstream AI generation once, re-check persistent storage inside the coordination boundary to handle narrow race windows, persist the validated output, and broadcast the result to all awaiting callers.
- **FR-005**: System MUST guarantee deterministic release of any single-flight coordination slot inside a cleanup boundary even when upstream generation fails, times out, or produces invalid output.
- **FR-006**: System MUST support distinct AI routing profiles for **interactive student-facing traffic** (favoring low latency and high throughput) and **offline batch pre-generation** (favoring thorough instructional quality).
- **FR-007**: System MUST raise the request timeout budget for structured multi-item AI generation payloads (such as 15-item quiz batches and comprehensive study guides) so valid responses completing in 45–90 seconds are not prematurely aborted, while failing fast to secondary/tertiary fallback models on upstream `429` overload or `5xx` unavailability.
- **FR-008**: Interactive AI failover chains MUST exhaust configured retry/fallback steps and preserve user-friendly, sanitized error messages without leaking raw HTML gateways, stack traces, or secret configuration details.
- **FR-009**: System MUST enforce per-student burst rate limiting on live AI tutoring interactions, allowing at most 1 concurrent active tutoring turn per student and a configurable per-minute ceiling (defaulting to 10 requests per minute).
- **FR-010**: Rejected burst-limited or duplicate-in-flight tutoring requests MUST NOT deduct AI usage credits, MUST leave conversation history uncorrupted, and MUST present a polite cooldown notice so learners can retry without losing their typed question.
- **FR-011**: All concurrency hardening and routing changes MUST preserve existing administrator manual curation locks so manually curated outlines, materials, and quiz banks are never overwritten automatically.
- **FR-012**: System MUST emit concise operational log signals identifying cache hits vs. coalesced waiter hits, interactive vs. batch tier selection, fallback transitions, and per-student rate-limit rejections (without logging secrets or raw PII).

### Key Entities *(include if feature involves data)*

- **Curriculum Generation Slot**: In-flight coordination handle uniquely keyed by artifact kind (`outline`, `material`, `quiz`, or `quiz-topup`), subject slug, and optional lesson number, holding a single shared promise until resolution or failure cleanup.
- **AI Routing Profile**: Configuration policy defining primary model, ordered fallback chain, retry attempt budget, and request timeout budget per workload class (`interactive` vs. `batch`).
- **Student Tutor Rate Window**: Per-student concurrency flag and sliding timestamp window tracking recent live tutoring requests to prevent individual double-clicks or spam from exhausting shared quota.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Requests for already-aligned or curated lesson study materials trigger **0** upstream AI calls and resolve within persistent-storage latency (`< 500 ms` p95 under normal database load).
- **SC-002**: 100 simultaneous cache-miss requests for the same uncached lesson outline, study guide, or quiz bank produce exactly **1** upstream generation execution (a **99%** reduction in duplicate upstream calls) and all 100 callers receive identical validated output.
- **SC-003**: **100%** of failed single-flight runs release their lock immediately, allowing the very next student request to initiate recovery cleanly with zero deadlocks.
- **SC-004**: Interactive AI routing uses the low-latency/high-throughput tier by default and executes structured failover cleanly when simulated upstream `429`/`503` outages occur, returning either recovered output or a sanitized friendly message within total failover budgets.
- **SC-005**: Extended timeout budgets prevent premature mid-flight client aborts on 15-item structured quiz generation calls completing within typical generation windows (`< 90 s`).
- **SC-006**: Rapid double-clicks or bursts exceeding the per-minute limit from a single student deduct **0** AI usage credits while allowing concurrent tutoring requests from other students to complete normally.

## Assumptions

- **Single-Instance Coordination Baseline (v1)**: The platform runs primarily as a single application process or small deployment where in-process single-flight coalescing and sliding-window rate limiting provide immediate protection at zero additional infrastructure cost; multi-region/serverless scaling beyond one process can later upgrade the same slot/window interface to a shared store (e.g., distributed key-value store) without changing caller contracts.
- **Pre-Generation Operational Practice**: Administrators run offline pre-generation for priority subjects before peak school hours so live traffic hits persistent storage >95% of the time; concurrency hardening protects the remaining long-tail cache misses and live AI Tutor turns.
- **Existing Access & Compliance Guarantees**: Authentication, role permissions, trial limits (3 subjects, 3 lessons), Exam Mode enforcement, and DepEd MELCs alignment (`melcs-v1`) remain strictly governed by existing security and curriculum specifications.
- **No New External Dependencies Required**: Coordination, routing policies, and rate-limit windows can be implemented cleanly within the existing application runtime without adding mandatory third-party services or paid infrastructure.
