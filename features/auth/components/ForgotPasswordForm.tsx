"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import { Mail, ArrowLeft, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { ThemeToggle } from "@/shared/components/layout/ThemeToggle";
import { forgotPasswordSchema } from "@/features/auth/schemas/auth.schema";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState(""); // Honeypot
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      const parsed = forgotPasswordSchema.safeParse({ email, website });
      if (!parsed.success) {
        throw new Error(parsed.error.issues[0]?.message || "Please enter a valid email address.");
      }

      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: parsed.data.email, website }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Unable to send reset instructions.");
      }
      return data;
    },
    onSuccess: (data) => {
      const msg =
        data.message ||
        "If an account exists for that email address, a password reset link has been sent.";
      setSubmittedMessage(msg);
      toast.success("Check your inbox", { description: msg });
    },
    onError: (err: unknown) => {
      toast.error("Request Failed", {
        description: err instanceof Error ? err.message : "Please try again.",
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
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to login
        </Link>

        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold font-heading tracking-tight text-foreground">
            Forgot your password?
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Enter your registered email address and we&apos;ll send you a single-use link to reset
            your password.
          </p>
        </div>

        {submittedMessage ? (
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm text-foreground leading-relaxed">
                {submittedMessage}
              </p>
            </div>
            <Link
              href="/login"
              className="inline-flex h-9 w-full items-center justify-center rounded-xl bg-primary text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              Return to Login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="hidden" aria-hidden="true">
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="forgot-email"
                className="text-xs font-semibold text-foreground ml-0.5"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <input
                  id="forgot-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@school.edu.ph"
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={mutation.isPending}
              className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors shadow-md shadow-primary/20"
            >
              {mutation.isPending ? "Sending Reset Link..." : "Send Reset Link"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
