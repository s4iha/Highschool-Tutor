"use client";

import * as React from "react";
import {
  ShieldCheck,
  Shield,
  UserPlus,
  Search,
  Lock,
  History,
  Users,
  ArrowUpCircle,
  ArrowDownCircle,
  UserX,
} from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { useUser } from "@/features/auth/hooks/useUser";
import {
  useAdminTeamQuery,
  useUpdateUserRoleMutation,
  type TeamMemberItem,
} from "../../hooks/useAdminRbac";
import { PromoteMemberModal } from "./PromoteMemberModal";
import { RoleChangeConfirmDialog } from "./RoleChangeConfirmDialog";
import { RbacAuditLogTable } from "./RbacAuditLogTable";
import type { RoleLevel } from "@/features/auth/lib/rbac";

export function AdminTeamPage() {
  const { user: currentUser } = useUser();
  const [activeTab, setActiveTab] = React.useState<"roster" | "audit">("roster");
  const [search, setSearch] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState("ALL");
  const [promoteOpen, setPromoteOpen] = React.useState(false);

  const [pendingChange, setPendingChange] = React.useState<{
    member: TeamMemberItem;
    newRole: RoleLevel;
  } | null>(null);

  const { data, isLoading } = useAdminTeamQuery({ search, role: roleFilter });
  const updateRole = useUpdateUserRoleMutation();

  const members = data?.members ?? [];

  const handleConfirmChange = (reason?: string) => {
    if (!pendingChange) return;
    updateRole.mutate(
      {
        targetUserId: pendingChange.member.id,
        targetRole: pendingChange.newRole,
        reason,
      },
      {
        onSuccess: () => setPendingChange(null),
      }
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-heading tracking-tight text-foreground">
            Team &amp; Role Management
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Manage Super Admin &amp; Admin privileges and review the immutable RBAC security audit log.
          </p>
        </div>

        <Button
          onClick={() => setPromoteOpen(true)}
          className="rounded-xl text-xs font-semibold gap-1.5 shrink-0"
        >
          <UserPlus className="size-4" />
          <span>Promote Member</span>
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-border/60 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("roster")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
            activeTab === "roster"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
          }`}
        >
          <Users className="size-3.5" />
          <span>Admin Roster ({members.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("audit")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
            activeTab === "audit"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
          }`}
        >
          <History className="size-3.5" />
          <span>RBAC Audit Log</span>
        </button>
      </div>

      {activeTab === "roster" ? (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search administrators by name or email..."
                className="flex h-9 w-full rounded-xl border border-input bg-background px-3 py-1.5 pl-9 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="h-9 rounded-xl border border-input bg-background px-3 text-xs sm:text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <option value="ALL">All Admin Roles</option>
              <option value="SUPER_ADMIN">Super Admins</option>
              <option value="ADMIN">Admins</option>
            </select>
          </div>

          <div className="rounded-2xl border border-border/60 bg-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border/60 bg-muted/40 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    <th className="py-3 px-4">Administrator</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Joined</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40 text-xs">
                  {isLoading ? (
                    <tr>
                      <td colSpan={4} className="py-10 text-center text-muted-foreground">
                        Loading administrative roster...
                      </td>
                    </tr>
                  ) : members.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-10 text-center text-muted-foreground">
                        No administrators match your search.
                      </td>
                    </tr>
                  ) : (
                    members.map((member) => {
                      const isSelf = currentUser?.id === member.id;
                      const isProtected = member.isPrimaryAdmin || isSelf;
                      return (
                        <tr key={member.id} className="hover:bg-muted/30 transition-colors">
                          <td className="py-3 px-4">
                            <div className="font-semibold text-foreground flex items-center gap-1.5">
                              <span>{member.name}</span>
                              {isSelf && (
                                <Badge variant="outline" className="text-[10px]">
                                  You
                                </Badge>
                              )}
                              {member.isPrimaryAdmin && (
                                <Badge
                                  variant="secondary"
                                  className="text-[10px] gap-1"
                                  title="Protected primary deployment Super Admin"
                                >
                                  <Lock className="size-2.5" />
                                  Primary
                                </Badge>
                              )}
                            </div>
                            <div className="text-[11px] font-mono text-muted-foreground">
                              {member.email}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            {member.role === "SUPER_ADMIN" ? (
                              <Badge className="gap-1 bg-primary/15 text-primary border-primary/30 hover:bg-primary/20">
                                <ShieldCheck className="size-3" />
                                SUPER_ADMIN
                              </Badge>
                            ) : (
                              <Badge variant="secondary" className="gap-1">
                                <Shield className="size-3" />
                                ADMIN
                              </Badge>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] text-muted-foreground">
                            {new Date(member.createdAt).toLocaleDateString()}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {isProtected ? (
                              <span className="text-[11px] text-muted-foreground italic">
                                Protected
                              </span>
                            ) : (
                              <div className="inline-flex items-center gap-1.5">
                                {member.role === "ADMIN" ? (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      setPendingChange({ member, newRole: "SUPER_ADMIN" })
                                    }
                                    className="rounded-lg h-7 text-[11px] gap-1"
                                  >
                                    <ArrowUpCircle className="size-3" />
                                    Make Super Admin
                                  </Button>
                                ) : (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      setPendingChange({ member, newRole: "ADMIN" })
                                    }
                                    className="rounded-lg h-7 text-[11px] gap-1"
                                  >
                                    <ArrowDownCircle className="size-3" />
                                    Demote to Admin
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    setPendingChange({ member, newRole: "STUDENT" })
                                  }
                                  className="rounded-lg h-7 text-[11px] text-destructive hover:text-destructive hover:bg-destructive/10 gap-1"
                                >
                                  <UserX className="size-3" />
                                  Revoke
                                </Button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <RbacAuditLogTable />
      )}

      <PromoteMemberModal open={promoteOpen} onOpenChange={setPromoteOpen} />

      {pendingChange && (
        <RoleChangeConfirmDialog
          open={Boolean(pendingChange)}
          onOpenChange={(open) => !open && setPendingChange(null)}
          targetName={pendingChange.member.name}
          targetEmail={pendingChange.member.email}
          currentRole={pendingChange.member.role}
          newRole={pendingChange.newRole}
          isPending={updateRole.isPending}
          onConfirm={handleConfirmChange}
        />
      )}
    </div>
  );
}
