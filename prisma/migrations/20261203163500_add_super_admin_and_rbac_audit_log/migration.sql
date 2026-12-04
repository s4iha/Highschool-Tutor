-- AlterEnum
ALTER TYPE "AppRole" ADD VALUE IF NOT EXISTS 'SUPER_ADMIN';

-- CreateTable
CREATE TABLE IF NOT EXISTS "rbac_audit_logs" (
    "id" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "actorEmail" TEXT NOT NULL,
    "targetUserId" TEXT NOT NULL,
    "targetEmail" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "previousRole" "AppRole" NOT NULL,
    "newRole" "AppRole" NOT NULL,
    "reason" TEXT,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rbac_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "rbac_audit_logs_createdAt_idx" ON "rbac_audit_logs"("createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "rbac_audit_logs_targetUserId_idx" ON "rbac_audit_logs"("targetUserId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "rbac_audit_logs_actorId_idx" ON "rbac_audit_logs"("actorId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "rbac_audit_logs_action_idx" ON "rbac_audit_logs"("action");
