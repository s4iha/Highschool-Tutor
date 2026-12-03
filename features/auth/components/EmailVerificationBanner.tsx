"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { MailCheck, X } from "lucide-react";
import { toast } from "sonner";
import { useUser } from "@/features/auth/hooks/useUser";
import { isAdminRole } from "@/features/auth/lib/rbac";

export function EmailVerificationBanner() {
  const { user } = useUser();
  const [dismissed, setDismissed] = useState(false);

  const resendMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/auth/resend-verification", {
        method: "POST",
      });
      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Could not resend verification email.");
      }
      return data;
    },
    onSuccess: (data) => {
      toast.success("Verification Sent", {
        description: data.message || "Please check your inbox for the verification link.",
      });
    },
    onError: (err: unknown) => {
      toast.error("Resend Failed", {
        description: err instanceof Error ? err.message : "Please try again in a moment.",
      });
    },
  });

  if (
    dismissed ||
    !user ||
    isAdminRole(user.role) ||
    user.emailVerified !== false
  ) {
    return null;
  }

  return (
    <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs sm:text-sm text-foreground">
      <div className="flex items-start sm:items-center gap-2.5">
        <MailCheck className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
        <p className="leading-snug">
          Please verify your email address (<strong>{user.email}</strong>) to secure your account
          and enable password recovery.
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
        <button
          type="button"
          onClick={() => resendMutation.mutate()}
          disabled={resendMutation.isPending}
          className="rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50"
        >
          {resendMutation.isPending ? "Sending..." : "Resend Link"}
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss verification reminder"
          className="rounded-lg p-1 text-muted-foreground hover:text-foreground hover:bg-background/50 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
