# Contract: Full RBAC & Admin Role Management API

**Feature**: `010-full-rbac-admin-management` | **Date**: 2026-12-03

All `/api/v1/admin/*` endpoints verify live database roles via `requireAdmin()` or `requireSuperAdmin()` (never trusting stale JWT claims alone). Unauthenticated requests return `401`; insufficient role privileges return `403`.

---

## 1. `GET /api/v1/admin/roles` (`SUPER_ADMIN` only)

- **Query Params**: `?search=<string>&role=<ALL|SUPER_ADMIN|ADMIN>&includeCandidates=<true|false>`
- **Response (`200`)**:
  ```json
  {
    "success": true,
    "data": {
      "members": [
        {
          "id": "usr_...",
          "name": "System Admin",
          "email": "admin@highschooltutor.ph",
          "role": "SUPER_ADMIN",
          "emailVerified": true,
          "isPrimaryAdmin": true,
          "createdAt": "2026-11-24T00:00:00.000Z"
        }
      ],
      "candidates": []
    }
  }
  ```
- When `includeCandidates=true` and `search.length >= 2`, `candidates` returns up to 10 matching `STUDENT` users (not already `ADMIN`/`SUPER_ADMIN`) for promotion.

## 2. `POST /api/v1/admin/roles` (`SUPER_ADMIN` only)

- **Request**: `{ targetUserId: string, targetRole: "STUDENT" | "ADMIN" | "SUPER_ADMIN", reason?: string }`
- **Responses**:
  - `200`: `{ success: true, data: { userId, email, previousRole, newRole, action } }`
  - `400`: Invalid payload, no-op change, or attempted self-demotion
  - `401`: Unauthenticated
  - `403`: Actor is not `SUPER_ADMIN`, or target is primary `ADMIN_EMAIL`
  - `404`: Target user not found
  - `409`: Attempted to demote the last remaining `SUPER_ADMIN`

## 3. `GET /api/v1/admin/audit-logs` (`SUPER_ADMIN` only)

- **Query Params**: `?action=<ALL|PROMOTE_TO_ADMIN|PROMOTE_TO_SUPER_ADMIN|DEMOTE_TO_ADMIN|REVOKE_ADMIN>&search=<string>&page=1&limit=20`
- **Response (`200`)**:
  ```json
  {
    "success": true,
    "data": {
      "logs": [
        {
          "id": "log_...",
          "actorId": "usr_1",
          "actorEmail": "admin@highschooltutor.ph",
          "targetUserId": "usr_2",
          "targetEmail": "staff@highschooltutor.ph",
          "action": "PROMOTE_TO_ADMIN",
          "previousRole": "STUDENT",
          "newRole": "ADMIN",
          "reason": "Academic coordinator",
          "ipAddress": "127.0.0.1",
          "createdAt": "2026-12-03T08:30:00.000Z"
        }
      ],
      "pagination": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
    }
  }
  ```

## 4. `GET` / `PATCH` `/api/v1/admin/settings`

- `GET`: Protected by `requireAdmin()` (both `ADMIN` and `SUPER_ADMIN` may read pricing config for `StudentDetailSheet` display).
- `PATCH` (and `PUT`/`POST` if present): Protected by `requireSuperAdmin()` (`403` for regular `ADMIN` and `STUDENT`).

## 5. `GET /api/v1/admin/students` (Update)

- Protected by `requireAdmin()`.
- Each student item in `data.students` includes `role: "SUPER_ADMIN" | "ADMIN" | "STUDENT"` resolved via `resolveEffectiveRole(user.roles)` so `StudentDetailSheet` can render role badges and `SUPER_ADMIN`-only role controls.

## 6. Server Page Guards

- `app/(admin)/layout.tsx`: Calls `requireAdminPage()` -> redirects unauthenticated to `/login` and `STUDENT` to `/dashboard` (enforcing instant revocation).
- `app/(admin)/admin/settings/page.tsx`: Calls `requireSuperAdminPage()` -> redirects non-`SUPER_ADMIN`s to `/admin`.
- `app/(admin)/admin/team/page.tsx`: Calls `requireSuperAdminPage()` -> redirects non-`SUPER_ADMIN`s to `/admin`.
