"use client";

import * as React from "react";
import { ShieldAlert } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import type { RoleLevel } from "@/features/auth/lib/rbac";

interface RoleChangeConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetName: string;
  targetEmail: string;
  currentRole: RoleLevel;
  newRole: RoleLevel;
  isPending?: boolean;
  onConfirm: (reason?: string) => void;
}

export function RoleChangeConfirmDialog({
  open,
  onOpenChange,
  targetName,
  targetEmail,
  currentRole,
  newRole,
  isPending = false,
  onConfirm,
}: RoleChangeConfirmDialogProps) {
  const [confirmEmail, setConfirmEmail] = React.useState("");
  const [reason, setReason] = React.useState("");

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setConfirmEmail("");
      setReason("");
    }
    onOpenChange(nextOpen);
  };

  const emailMatches =
    confirmEmail.trim().toLowerCase() === targetEmail.trim().toLowerCase();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailMatches) return;
    onConfirm(reason.trim() || undefined);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
            <ShieldAlert className="size-5 shrink-0" />
            <DialogTitle className="text-base font-bold font-heading">
              Confirm Privilege Change
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs leading-relaxed pt-1">
            You are about to change <strong>{targetName}</strong>&apos;s role from{" "}
            <span className="font-mono font-semibold text-foreground">{currentRole}</span> to{" "}
            <span className="font-mono font-semibold text-primary">{newRole}</span>. This action
            takes effect immediately and is recorded in the RBAC audit log.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          <div className="space-y-1.5">
            <label
              htmlFor="confirm-target-email"
              className="text-xs font-semibold text-foreground"
            >
              Type <span className="font-mono text-primary">{targetEmail}</span> to confirm
            </label>
            <input
              id="confirm-target-email"
              type="email"
              required
              value={confirmEmail}
              onChange={(e) => setConfirmEmail(e.target.value)}
              placeholder={targetEmail}
              className="flex h-9 w-full rounded-xl border border-input bg-background px-3 py-1.5 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="role-change-reason" className="text-xs font-semibold text-foreground">
              Reason (Optional)
            </label>
            <textarea
              id="role-change-reason"
              rows={2}
              maxLength={300}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Appointed as Academic Operations Admin"
              className="flex w-full rounded-xl border border-input bg-background px-3 py-2 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary resize-none"
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
              className="rounded-xl text-xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!emailMatches || isPending}
              variant={newRole === "STUDENT" ? "destructive" : "default"}
              className="rounded-xl text-xs"
            >
              {isPending ? "Applying..." : "Confirm Role Change"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
