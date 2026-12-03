# Feature Specification: Full RBAC & Admin Role Management

**Feature Branch**: `010-full-rbac-admin-management`

**Created**: 2026-12-03

**Status**: Draft

**Input**: User description: "I think we can go full RBAC for it" (3-tier hierarchy `SUPER_ADMIN > ADMIN > STUDENT`, dedicated `/admin/team` management console + Audit Log, quick role promotion in Student Detail view, `SUPER_ADMIN`-only access to Role Management, Audit Logs, and Global Platform/Pricing Settings, with self-demotion, primary `ADMIN_EMAIL`, and last-`SUPER_ADMIN` lockout guards).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Three-Tier Role Hierarchy & Centralized Access Enforcement (Priority: P1)

Platform operators and staff administrators operate under a strict three-tier role hierarchy (`SUPER_ADMIN` > `ADMIN` > `STUDENT`). The primary deployment administrator account receives `SUPER_ADMIN` automatically, while regular `ADMIN` staff can manage daily academic and student operations without being able to alter global pricing/platform settings or manage other administrators' privileges.

**Why this priority**: Clear separation between `SUPER_ADMIN` and `ADMIN` prevents accidental or unauthorized changes to billing configuration, global guardrails, and privilege assignments while enabling safe team delegation.

**Independent Test**: Can be fully tested by signing in as a `SUPER_ADMIN`, a regular `ADMIN`, and a `STUDENT`, and verifying which Admin Portal sections, navigation items, and administrative actions each role can access or is denied.

**Acceptance Scenarios**:

1. **Given** the primary deployment administrator account is provisioned, **When** deployment provisioning runs, **Then** the account holds the `SUPER_ADMIN` role with full administrative privileges.
2. **Given** a user holds both `STUDENT` and `ADMIN` (or `SUPER_ADMIN`) role records, **When** their effective role is resolved, **Then** the highest-precedence role (`SUPER_ADMIN` > `ADMIN` > `STUDENT`) takes effect consistently across login, session checks, and portal access.
3. **Given** a regular `ADMIN` signs in to the Admin Portal, **When** they view the navigation and visit Dashboard, Students, Lessons, Quiz Config, or Announcements, **Then** those sections load and function normally, while Team & Role Management and Global Platform/Pricing Settings are hidden from navigation and blocked with an authorization error if accessed directly.
4. **Given** a `STUDENT` attempts to access any Admin Portal page or administrative action, **When** the request is evaluated, **Then** access is denied immediately.

---

### User Story 2 - Super Admin Role Promotion, Demotion & Safety Guardrails (Priority: P1)

A `SUPER_ADMIN` can promote any registered `STUDENT` to `ADMIN` or `SUPER_ADMIN`, promote an existing `ADMIN` to `SUPER_ADMIN`, demote a `SUPER_ADMIN` to `ADMIN`, or revoke administrative privileges back to `STUDENT`, protected by explicit confirmation and anti-lockout guardrails.

**Why this priority**: Empowering `SUPER_ADMIN`s to grant and revoke access directly in the portal eliminates shared credentials and CLI intervention, while anti-lockout guards guarantee the platform can never lose its last `SUPER_ADMIN`.

**Independent Test**: Can be fully tested by having a `SUPER_ADMIN` promote a student to `ADMIN`, confirm the new `ADMIN` can access `/admin`, then revoke their role back to `STUDENT` and verify their very next `/admin` navigation or API call is immediately blocked.

**Acceptance Scenarios**:

1. **Given** a `SUPER_ADMIN` initiates a role change for another user, **When** they confirm the target user's email and new role in the confirmation dialog, **Then** the user's role is updated immediately in the system.
2. **Given** a `SUPER_ADMIN` attempts to demote themselves, demote the primary deployment `ADMIN_EMAIL` account, or demote the last remaining `SUPER_ADMIN`, **When** the request is submitted, **Then** the system rejects the change with a clear explanation and leaves existing `SUPER_ADMIN` privileges intact.
3. **Given** an `ADMIN` or `SUPER_ADMIN` has their administrative role revoked while currently signed in, **When** they navigate to any Admin Portal page or trigger any administrative action, **Then** access is denied immediately based on live role verification without waiting for their existing session cookie to expire.
4. **Given** a regular `ADMIN` attempts to call any role-change action, **When** the request is evaluated, **Then** it is rejected with a forbidden authorization error.

---

### User Story 3 - Dedicated Team & Role Management Console + Quick Student Promotion (Priority: P2)

`SUPER_ADMIN` operators have both a dedicated Team & Role Management console (to view all administrative team members, search users, and assign roles) and an inline Role Management control inside the Student Detail view so they can promote a student on the spot while reviewing their account.

**Why this priority**: Providing both a centralized team roster and contextual promotion inside the student directory covers both "manage my admin team" and "promote this specific student" workflows cleanly.

**Independent Test**: Can be fully tested by opening `/admin/team` as a `SUPER_ADMIN` to search and promote a user, and opening `/admin/students` -> Student Detail to change a user's role inline.

**Acceptance Scenarios**:

1. **Given** a `SUPER_ADMIN` visits the Team & Role Management console (`/admin/team`), **When** the page loads, **Then** they see a searchable/filterable roster of all current `SUPER_ADMIN` and `ADMIN` accounts with their role badges, verification status, and role action controls.
2. **Given** a `SUPER_ADMIN` clicks "Add / Promote Member" on `/admin/team`, **When** they search for a registered user by name or email, select a target role (`ADMIN` or `SUPER_ADMIN`), optionally enter a reason, and confirm, **Then** the user is promoted and appears in the team roster immediately.
3. **Given** a `SUPER_ADMIN` opens a user's Student Detail sheet in `/admin/students`, **When** they view the Role & Access section, **Then** they can promote or change that user's role after explicit confirmation; regular `ADMIN`s viewing the same sheet do not see privilege-modification controls.

---

### User Story 4 - Immutable RBAC Audit Log (Priority: P2)

Every administrative role assignment, promotion, demotion, or revocation is recorded in an immutable audit log so `SUPER_ADMIN`s can review who changed whose privileges, when, and why.

**Why this priority**: Enterprise security and accountability require a tamper-resistant history of all privilege escalations and revocations.

**Independent Test**: Can be fully tested by performing a promotion and a demotion as a `SUPER_ADMIN`, opening the Audit Log tab on `/admin/team`, and filtering by actor, target user, or action type.

**Acceptance Scenarios**:

1. **Given** a `SUPER_ADMIN` promotes or demotes a user, **When** the role update succeeds, **Then** an audit log entry is recorded atomically with the acting `SUPER_ADMIN`'s identity, target user's identity, previous role, new role, optional reason, request IP, and timestamp.
2. **Given** a `SUPER_ADMIN` opens the Audit Log tab on `/admin/team`, **When** they filter by action type (`PROMOTE_TO_ADMIN`, `PROMOTE_TO_SUPER_ADMIN`, `DEMOTE_TO_ADMIN`, `REVOKE_ADMIN`) or search by actor/target email, **Then** matching audit records are displayed in reverse chronological order.
3. **Given** a regular `ADMIN` attempts to view or query the RBAC audit log, **When** the request is processed, **Then** access is denied.

---

### Edge Cases

- **Simultaneous / race-condition demotion of last `SUPER_ADMIN`**: If two `SUPER_ADMIN`s attempt to demote each other concurrently when only two exist, atomic role-count verification ensures at least one `SUPER_ADMIN` always remains.
- **No-op role change**: Submitting a role change where the target user already holds the requested effective role returns a clean validation notice without creating redundant audit log entries.
- **Revoked admin attempting to keep using an active tab**: Because administrative pages and APIs verify live roles from the database rather than trusting cached JWT claims alone, a demoted admin is immediately blocked on their next request or navigation.
- **Primary `ADMIN_EMAIL` protection**: Even if a second `SUPER_ADMIN` is promoted, they cannot demote or revoke the primary deployment `ADMIN_EMAIL` account.
- **User with no existing `STUDENT` role row**: Revoking `ADMIN` or `SUPER_ADMIN` from a user ensures they retain (or receive) a `STUDENT` role so their account remains valid for standard learner access.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST support a three-tier role hierarchy (`SUPER_ADMIN` > `ADMIN` > `STUDENT`) and resolve a user's effective role by highest precedence whenever multiple role records exist.
- **FR-002**: Deployment provisioning and administrative bootstrap processes MUST assign `SUPER_ADMIN` to the configured primary administrator account (`ADMIN_EMAIL`) while preserving compatibility with existing `ADMIN` accounts.
- **FR-003**: Centralized server-side authorization guards MUST verify the user's live role from persistent storage on every Admin Portal page load and administrative API request so privilege revocations take effect immediately.
- **FR-004**: Both `SUPER_ADMIN` and `ADMIN` MUST have access to Dashboard, Students, Lessons, Quiz Config, and Announcements capabilities.
- **FR-005**: Only `SUPER_ADMIN` MUST be permitted to access Team & Role Management (`/admin/team`), RBAC Audit Logs, and Global Platform/Pricing Settings (`/admin/settings` and its underlying settings endpoints).
- **FR-006**: Admin Portal navigation MUST conditionally display `SUPER_ADMIN`-only items exclusively to `SUPER_ADMIN` users.
- **FR-007**: A `SUPER_ADMIN` MUST be able to assign `STUDENT`, `ADMIN`, or `SUPER_ADMIN` to any existing registered user, subject to explicit confirmation in the user interface.
- **FR-008**: The system MUST block any role change that would demote the acting `SUPER_ADMIN` themselves, demote the primary deployment `ADMIN_EMAIL` account, or reduce the total number of `SUPER_ADMIN` accounts below one.
- **FR-009**: Revoking administrative privileges MUST leave the target user with the `STUDENT` role so their standard learner account continues working seamlessly.
- **FR-010**: The Admin Portal MUST provide a dedicated Team & Role Management console (`/admin/team`) listing current `SUPER_ADMIN` and `ADMIN` members with search/filter and a "Promote Member" workflow for searching existing users.
- **FR-011**: The Student Detail sheet MUST provide a contextual Role Management control visible exclusively to `SUPER_ADMIN` users.
- **FR-012**: Every successful role change MUST atomically write an immutable RBAC audit log record containing actor user ID/email, target user ID/email, action classification, previous effective role, new effective role, optional reason, client IP address, and timestamp.
- **FR-013**: `SUPER_ADMIN` users MUST be able to view, paginate, and filter the RBAC audit log on `/admin/team` by action type or actor/target search query.

### Key Entities

- **Role Assignment**: Associates a user account with one of three role levels (`SUPER_ADMIN`, `ADMIN`, `STUDENT`), evaluated by strict precedence.
- **Administrative Team Member**: Any user account whose effective role is `SUPER_ADMIN` or `ADMIN`, surfaced in the Team & Role Management roster alongside profile and verification status.
- **RBAC Audit Log Entry**: Immutable security event recording a privilege change (`actorId`, `actorEmail`, `targetUserId`, `targetEmail`, `action`, `previousRole`, `newRole`, `reason`, `ipAddress`, `createdAt`).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of `SUPER_ADMIN`-restricted routes and settings operations reject regular `ADMIN` and `STUDENT` requests with an authorization denial.
- **SC-002**: Role revocation takes effect immediately (within 1 request / < 1 second) on the demoted user's next Admin Portal navigation or API call without requiring manual session invalidation.
- **SC-003**: 100% of attempted self-demotions, primary `ADMIN_EMAIL` demotions, or last-`SUPER_ADMIN` demotions are blocked with zero accidental privilege lockouts.
- **SC-004**: `SUPER_ADMIN`s can promote an existing user to `ADMIN` (or revoke an `ADMIN` back to `STUDENT`) in under 30 seconds directly from `/admin/team` or `/admin/students`.
- **SC-005**: 100% of role promotions, demotions, and revocations produce a corresponding immutable RBAC audit log entry viewable and filterable by `SUPER_ADMIN`s.

## Assumptions

- Existing `ADMIN` accounts in production databases will either remain `ADMIN` (managed by the primary `SUPER_ADMIN`) or can be promoted to `SUPER_ADMIN` by the deployment-provisioned `ADMIN_EMAIL` account.
- Role management operates on existing registered accounts (users register via email/password or Google OAuth first, then are promoted by a `SUPER_ADMIN`), avoiding unverified invite-token complexity in this iteration.
- Authentication tokens and server-side session resolution will be updated to recognize `SUPER_ADMIN` alongside `ADMIN` and `STUDENT`.
