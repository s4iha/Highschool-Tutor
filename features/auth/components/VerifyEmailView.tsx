"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { ThemeToggle } from "@/shared/components/layout/ThemeToggle";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const token = searchParams.get("token") || "";

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["verify-email", token],
    queryFn: async () => {
      if (!token) {
        throw new Error("Verification token is missing.");
      }
      const res = await fetch(`/api/auth/verify-email?token=${encodeURIComponent(token)}`);
      const payload = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !payload.success) {
        throw new Error(payload.error || "Invalid or expired verification link.");
      }
      await queryClient.invalidateQueries({ queryKey: ["currentUser"] });
      return payload;
    },
    retry: false,
  });

  return (
    <div className="relative min-h-screen w-full bg-background flex items-center justify-center p-4">
      <div className="fixed top-4 right-4 sm:top-6 sm:right-6 z-50">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-md rounded-3xl bg-card border border-border/50 shadow-2xl p-6 sm:p-8 text-center space-y-5">
        {isLoading ? (
          <>
            <Loader2 className="h-10 w-10 text-primary animate-spin mx-auto" />
            <h1 className="text-xl font-bold font-heading text-foreground">
              Verifying your email...
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Please wait while we confirm your email address.
            </p>
          </>
        ) : isError ? (
          <>
            <AlertCircle className="h-10 w-10 text-destructive mx-auto" />
            <h1 className="text-xl font-bold font-heading text-foreground">
              Verification Link Invalid
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {error instanceof Error
                ? error.message
                : "This verification link is invalid or has expired."}
            </p>
            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <Link
                href="/dashboard"
                className="inline-flex h-10 flex-1 items-center justify-center rounded-xl bg-primary text-xs sm:text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                Go to Dashboard
              </Link>
              <Link
                href="/login"
                className="inline-flex h-10 flex-1 items-center justify-center rounded-xl border border-border text-xs sm:text-sm font-semibold text-foreground hover:bg-muted"
              >
                Sign In
              </Link>
            </div>
          </>
        ) : (
          <>
            <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto" />
            <h1 className="text-xl font-bold font-heading text-foreground">
              Email Verified!
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {data?.message || "Your email address has been successfully verified."}
            </p>
            <Link
              href="/dashboard"
              className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              Continue to Dashboard
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

export function VerifyEmailView() {
  return (
    <Suspense
      fallback={<div className="h-screen w-full flex items-center justify-center bg-background" />}
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
