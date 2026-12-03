"use client";

import * as React from "react";
import { Search, UserPlus, Check } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import {
  useCandidateSearchQuery,
  useUpdateUserRoleMutation,
  type CandidateUserItem,
} from "../../hooks/useAdminRbac";
import type { RoleLevel } from "@/features/auth/lib/rbac";

interface PromoteMemberModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PromoteMemberModal({ open, onOpenChange }: PromoteMemberModalProps) {
  const [search, setSearch] = React.useState("");
  const [selectedUser, setSelectedUser] = React.useState<CandidateUserItem | null>(null);
  const [targetRole, setTargetRole] = React.useState<"ADMIN" | "SUPER_ADMIN">("ADMIN");
  const [reason, setReason] = React.useState("");

  const { data: candidates = [], isFetching } = useCandidateSearchQuery(search);
  const updateRole = useUpdateUserRoleMutation();

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setSearch("");
      setSelectedUser(null);
      setTargetRole("ADMIN");
      setReason("");
    }
    onOpenChange(nextOpen);
  };

  const handlePromote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;

    updateRole.mutate(
      {
        targetUserId: selectedUser.id,
        targetRole: targetRole as RoleLevel,
        reason: reason.trim() || undefined,
      },
      {
        onSuccess: () => {
          onOpenChange(false);
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-2xl">
        <DialogHeader>
          <div className="flex items-center gap-2 text-primary">
            <UserPlus className="size-5" />
            <DialogTitle className="text-base font-bold font-heading">
              Promote User to Admin
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs">
            Search for an existing registered user by name or email to grant administrative access.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handlePromote} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">
              Find Registered User
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setSelectedUser(null);
                }}
                placeholder="Type at least 2 characters (name or email)..."
                className="flex h-9 w-full rounded-xl border border-input bg-background px-3 py-1.5 pl-9 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </div>

            {search.trim().length >= 2 && (
              <div className="max-h-44 overflow-y-auto rounded-xl border border-border/60 bg-muted/20 divide-y divide-border/40">
                {isFetching ? (
                  <div className="p-3 text-xs text-muted-foreground text-center">
                    Searching users...
                  </div>
                ) : candidates.length === 0 ? (
                  <div className="p-3 text-xs text-muted-foreground text-center">
                    No matching non-admin users found.
                  </div>
                ) : (
                  candidates.map((user) => {
                    const isSelected = selectedUser?.id === user.id;
                    return (
                      <button
                        key={user.id}
                        type="button"
                        onClick={() => setSelectedUser(user)}
                        className={`w-full flex items-center justify-between px-3 py-2 text-left text-xs transition-colors ${
                          isSelected
                            ? "bg-primary/10 text-foreground"
                            : "hover:bg-muted/60 text-foreground"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-semibold truncate">{user.name}</div>
                          <div className="text-[11px] font-mono text-muted-foreground truncate">
                            {user.email}
                          </div>
                        </div>
                        {isSelected && <Check className="size-4 text-primary shrink-0" />}
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {selectedUser && (
            <>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Assign Role</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTargetRole("ADMIN")}
                    className={`rounded-xl border p-3 text-left transition-all ${
                      targetRole === "ADMIN"
                        ? "border-primary bg-primary/10"
                        : "border-border/60 hover:bg-muted/40"
                    }`}
                  >
                    <div className="text-xs font-bold text-foreground">ADMIN</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      Students, lessons, quizzes &amp; announcements
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTargetRole("SUPER_ADMIN")}
                    className={`rounded-xl border p-3 text-left transition-all ${
                      targetRole === "SUPER_ADMIN"
                        ? "border-primary bg-primary/10"
                        : "border-border/60 hover:bg-muted/40"
                    }`}
                  >
                    <div className="text-xs font-bold text-foreground">SUPER ADMIN</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      Full control including team, audit logs &amp; pricing
                    </div>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  Reason (Optional)
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g., Added school operations coordinator"
                  className="flex h-9 w-full rounded-xl border border-input bg-background px-3 py-1.5 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                />
              </div>
            </>
          )}

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="rounded-xl text-xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!selectedUser || updateRole.isPending}
              className="rounded-xl text-xs"
            >
              {updateRole.isPending ? "Promoting..." : `Grant ${targetRole.replace("_", " ")}`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
