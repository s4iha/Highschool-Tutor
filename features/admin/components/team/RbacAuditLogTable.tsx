"use client";

import * as React from "react";
import { Search, ArrowRight, History } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { useRbacAuditLogsQuery } from "../../hooks/useAdminRbac";

const ACTION_OPTIONS = [
  { value: "ALL", label: "All Actions" },
  { value: "PROMOTE_TO_ADMIN", label: "Promote to Admin" },
  { value: "PROMOTE_TO_SUPER_ADMIN", label: "Promote to Super Admin" },
  { value: "DEMOTE_TO_ADMIN", label: "Demote to Admin" },
  { value: "REVOKE_ADMIN", label: "Revoke Admin" },
];

export function RbacAuditLogTable() {
  const [action, setAction] = React.useState("ALL");
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);

  const { data, isLoading } = useRbacAuditLogsQuery({ action, search, page });
  const logs = data?.logs ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Filter by actor email, target email, or reason..."
            className="flex h-9 w-full rounded-xl border border-input bg-background px-3 py-1.5 pl-9 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          />
        </div>
        <select
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(1);
          }}
          className="h-9 rounded-xl border border-input bg-background px-3 text-xs sm:text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {ACTION_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="rounded-2xl border border-border/60 bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border/60 bg-muted/40 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">Target User</th>
                <th className="py-3 px-4">Transition</th>
                <th className="py-3 px-4">Reason / IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-muted-foreground">
                    Loading RBAC audit logs...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-muted-foreground">
                    <History className="size-6 mx-auto mb-2 opacity-40" />
                    No audit log entries match your filter.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-muted/30 transition-colors">
                    <td className="py-3 px-4 font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <Badge
                        variant={
                          log.action === "REVOKE_ADMIN" ? "destructive" : "secondary"
                        }
                        className="text-[10px] font-mono"
                      >
                        {log.action}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-foreground">
                      {log.actorEmail}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-foreground">
                      {log.targetEmail}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
                        <span className="text-muted-foreground">{log.previousRole}</span>
                        <ArrowRight className="size-3 text-muted-foreground" />
                        <span className="font-bold text-primary">{log.newRole}</span>
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-muted-foreground max-w-xs">
                      <div className="truncate">{log.reason || "—"}</div>
                      {log.ipAddress && (
                        <div className="text-[10px] font-mono opacity-70">
                          IP: {log.ipAddress}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} entries)
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-xl text-xs"
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-xl text-xs"
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
