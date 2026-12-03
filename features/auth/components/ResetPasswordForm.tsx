"use client";

import { useState, useMemo, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { Lock, Eye, EyeOff, ShieldCheck, CheckCircle2, Circle, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { ThemeToggle } from "@/shared/components/layout/ThemeToggle";
import {
  evaluatePasswordStrength,
  resetPasswordSchema,
} from "@/features/auth/schemas/auth.schema";

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isDone, setIsDone] = useState(false);

  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);

  const mutation = useMutation({
    mutationFn: async () => {
      const parsed = resetPasswordSchema.safeParse({
        token,
        password,
        confirmPassword,
      });
      if (!parsed.success) {
        throw new Error(parsed.error.issues[0]?.message || "Invalid password.");
      }

      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Failed to reset password.");
      }
      return data;
    },
    onSuccess: (data) => {
      setIsDone(true);
      toast.success("Password Updated", {
        description: data.message || "You may now sign in with your new password.",
      });
    },
    onError: (err: unknown) => {
      toast.error("Reset Failed", {
        description: err instanceof Error ? err.message : "Please request a new reset link.",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate();
  };

  return (
    <div className="relative min-h-screen w-full bg-background flex items-center justify-center p-4">
      <div className="fixed top-4 right-4 sm:top-6 sm:right-6 z-50">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-md rounded-3xl bg-card border border-border/50 shadow-2xl p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold font-heading tracking-tight text-foreground">
            Set a new password
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Choose a strong password to protect your HighSchool Tutor account.
          </p>
        </div>

        {!token ? (
          <div className="rounded-2xl border border-destructive/30 bg-destructive/10 p-4 space-y-3">
            <div className="flex items-start gap-2.5 text-destructive">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm">
                This password reset link is missing a token or is malformed.
              </p>
            </div>
            <Link
              href="/forgot-password"
              className="inline-flex h-9 w-full items-center justify-center rounded-xl bg-primary text-xs font-semibold text-primary-foreground hover:bg-primary/90"
            >
              Request a New Reset Link
            </Link>
          </div>
        ) : isDone ? (
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm text-foreground">
                Your password has been updated successfully. You can now log in with your new
                credentials.
              </p>
            </div>
            <Link
              href="/login"
              className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              Sign In Now
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="reset-password"
                className="text-xs font-semibold text-foreground ml-0.5"
              >
                New Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <input
                  id="reset-password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 pl-9 pr-10 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {password.length > 0 && (
                <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 pt-1 text-[11px] text-muted-foreground">
                  <span className="flex items-center gap-1">
                    {strength.rules.minLength ? (
                      <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                    ) : (
                      <Circle className="h-3 w-3" />
                    )}
                    8+ characters
                  </span>
                  <span className="flex items-center gap-1">
                    {strength.rules.hasUpper ? (
                      <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                    ) : (
                      <Circle className="h-3 w-3" />
                    )}
                    Uppercase
                  </span>
                  <span className="flex items-center gap-1">
                    {strength.rules.hasLower ? (
                      <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                    ) : (
                      <Circle className="h-3 w-3" />
                    )}
                    Lowercase
                  </span>
                  <span className="flex items-center gap-1">
                    {strength.rules.hasNumber ? (
                      <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                    ) : (
                      <Circle className="h-3 w-3" />
                    )}
                    Number
                  </span>
                  <span className="flex items-center gap-1 col-span-2">
                    {strength.rules.hasSpecial ? (
                      <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                    ) : (
                      <Circle className="h-3 w-3" />
                    )}
                    Special character
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="reset-confirm-password"
                className="text-xs font-semibold text-foreground ml-0.5"
              >
                Confirm New Password
              </label>
              <div className="relative">
                <ShieldCheck className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <input
                  id="reset-confirm-password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your new password"
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={mutation.isPending}
              className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors shadow-md shadow-primary/20"
            >
              {mutation.isPending ? "Updating Password..." : "Reset Password"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function ResetPasswordForm() {
  return (
    <Suspense
      fallback={<div className="h-screen w-full flex items-center justify-center bg-background" />}
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
