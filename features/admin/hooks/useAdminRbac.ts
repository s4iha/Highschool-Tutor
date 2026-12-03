"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { RoleLevel, RbacAuditAction } from "@/features/auth/lib/rbac";

export interface TeamMemberItem {
  id: string;
  name: string;
  email: string;
  role: RoleLevel;
  emailVerified: boolean;
  isPrimaryAdmin: boolean;
  createdAt: string;
}

export interface CandidateUserItem {
  id: string;
  name: string;
  email: string;
  role: RoleLevel;
  emailVerified: boolean;
}

export interface RbacAuditLogItem {
  id: string;
  actorId: string;
  actorEmail: string;
  targetUserId: string;
  targetEmail: string;
  action: RbacAuditAction | string;
  previousRole: RoleLevel;
  newRole: RoleLevel;
  reason?: string | null;
  ipAddress?: string | null;
  createdAt: string;
}

export function useAdminTeamQuery(params?: {
  search?: string;
  role?: string;
}) {
  const search = params?.search || "";
  const role = params?.role || "ALL";

  return useQuery<{ members: TeamMemberItem[]; candidates: CandidateUserItem[] }>({
    queryKey: ["admin", "rbac", "team", search, role],
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (search) qs.set("search", search);
      if (role && role !== "ALL") qs.set("role", role);

      const res = await fetch(`/api/v1/admin/roles?${qs.toString()}`);
      const payload = await res.json();
      if (!res.ok || !payload.success) {
        throw new Error(payload.error || "Failed to load admin team");
      }
      return payload.data;
    },
    staleTime: 1000 * 30,
  });
}

export function useCandidateSearchQuery(search: string) {
  const trimmed = search.trim();
  return useQuery<CandidateUserItem[]>({
    queryKey: ["admin", "rbac", "candidates", trimmed],
    queryFn: async () => {
      const qs = new URLSearchParams({
        search: trimmed,
        includeCandidates: "true",
      });
      const res = await fetch(`/api/v1/admin/roles?${qs.toString()}`);
      const payload = await res.json();
      if (!res.ok || !payload.success) {
        throw new Error(payload.error || "Failed to search users");
      }
      return payload.data.candidates || [];
    },
    enabled: trimmed.length >= 2,
    staleTime: 1000 * 15,
  });
}

export function useUpdateUserRoleMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      targetUserId: string;
      targetRole: RoleLevel;
      reason?: string;
    }) => {
      const res = await fetch("/api/v1/admin/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const payload = await res.json();
      if (!res.ok || !payload.success) {
        throw new Error(payload.error || "Failed to update user role");
      }
      return payload.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "rbac"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "students"] });
      toast.success("Role Updated", {
        description: `${data.email} is now ${data.newRole.replace("_", " ")}.`,
      });
    },
    onError: (err: unknown) => {
      toast.error("Role Update Blocked", {
        description: err instanceof Error ? err.message : "Could not update role.",
      });
    },
  });
}

export function useRbacAuditLogsQuery(params: {
  action?: string;
  search?: string;
  page?: number;
}) {
  const action = params.action || "ALL";
  const search = params.search || "";
  const page = params.page || 1;

  return useQuery<{
    logs: RbacAuditLogItem[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }>({
    queryKey: ["admin", "rbac", "audit-logs", action, search, page],
    queryFn: async () => {
      const qs = new URLSearchParams({
        action,
        page: String(page),
        limit: "15",
      });
      if (search.trim()) qs.set("search", search.trim());

      const res = await fetch(`/api/v1/admin/audit-logs?${qs.toString()}`);
      const payload = await res.json();
      if (!res.ok || !payload.success) {
        throw new Error(payload.error || "Failed to load audit logs");
      }
      return payload.data;
    },
    staleTime: 1000 * 30,
  });
}
