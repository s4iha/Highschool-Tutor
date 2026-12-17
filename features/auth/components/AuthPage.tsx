"use client";

import { useState, useEffect, useMemo, useRef, Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Eye,
  EyeOff,
  Mail,
  Lock,
  User,
  CheckCircle2,
  Circle,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { useOnboardingModalStore } from "@/shared/hooks/useOnboardingModalStore";
import { authClient } from "@/features/auth/lib/auth-client";
import { mapOAuthErrorCodeToMessage } from "@/features/auth/lib/oauth-errors";
import { ThemeToggle } from "@/shared/components/layout/ThemeToggle";
import { isAdminRole } from "@/features/auth/lib/rbac";
import {
  evaluatePasswordStrength,
  registerSchema,
  loginSchema,
} from "@/features/auth/schemas/auth.schema";

interface AuthPageProps {
  type: "login" | "register";
}

function AuthPageContent({ type }: AuthPageProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const callbackUrlParam = searchParams.get("callbackUrl");

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [website, setWebsite] = useState(""); // Honeypot
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const googleInFlightRef = useRef(false);
  const { openOnboardingModal } = useOnboardingModalStore();

  const isLogin = type === "login";

  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);
  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword;

  const urlAuthError = searchParams.get("error");
  const displayedFormError =
    formError ?? (urlAuthError ? mapOAuthErrorCodeToMessage(urlAuthError) : null);

  useEffect(() => {
    if (urlAuthError) {
      toast.error("Authentication Notice", {
        description: mapOAuthErrorCodeToMessage(urlAuthError),
      });
    }
  }, [urlAuthError]);

  const authMutation = useMutation({
    mutationFn: async () => {
      setFormError(null);

      if (isLogin) {
        const parsed = loginSchema.safeParse({ email, password, rememberMe });
        if (!parsed.success) {
          throw new Error(
            parsed.error.issues[0]?.message || "Invalid email or password."
          );
        }
      } else {
        const parsed = registerSchema.safeParse({
          fullName,
          email,
          password,
          confirmPassword,
          acceptTerms,
          website,
        });
        if (!parsed.success) {
          throw new Error(
            parsed.error.issues[0]?.message ||
              "Please complete all required registration fields."
          );
        }
      }

      const endpoint = isLogin ? "/api/auth/login" : "/api/auth/register";
      const payload = isLogin
        ? { email, password, rememberMe }
        : { fullName, email, password, confirmPassword, acceptTerms, website };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || "Authentication failed");
      }
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["currentUser"] });
      queryClient.invalidateQueries({
        queryKey: ["student", "dashboard-data"],
      });

      toast.success(
        isLogin
          ? "Welcome back! Redirecting..."
          : "Account created! Check your inbox to verify your email.",
        {
          description: `Signed in as ${email.trim().toLowerCase()}`,
        }
      );
      const role = data.user?.role;
      let destination = callbackUrlParam;
      if (
        !destination ||
        (destination === "/dashboard" && isAdminRole(role))
      ) {
        destination = isAdminRole(role) ? "/admin" : "/dashboard";
      }

      if (!data.user?.hasOnboarded && !isAdminRole(role)) {
        openOnboardingModal();
      }
      router.push(destination);
      router.refresh();
    },
    onError: (err: unknown) => {
      const msg =
        err instanceof Error ? err.message : "Please check your credentials.";
      setFormError(msg);
      toast.error(isLogin ? "Sign In Failed" : "Registration Failed", {
        description: msg,
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    authMutation.mutate();
  };

  const handleGoogleSignIn = async () => {
    if (
      googleInFlightRef.current ||
      isGoogleLoading ||
      authMutation.isPending
    ) {
      return;
    }
    googleInFlightRef.current = true;
    setFormError(null);
    setIsGoogleLoading(true);
    try {
      await authClient.signIn.social({
        provider: "google",
        callbackURL: callbackUrlParam || "/",
        errorCallbackURL: "/login",
      });
    } catch (err: unknown) {
      googleInFlightRef.current = false;
      setIsGoogleLoading(false);
      const rawMsg =
        err instanceof Error
          ? err.message
          : "Failed to authenticate with Google.";
      const friendly = mapOAuthErrorCodeToMessage(rawMsg);
      setFormError(friendly);
      toast.error("Google Sign-In Failed", {
        description: friendly,
      });
    }
  };

  const strengthBarColors = [
    "bg-muted",
    "bg-destructive",
    "bg-amber-500",
    "bg-emerald-400",
    "bg-emerald-600",
  ];

  return (
    <div className="relative min-h-screen w-full bg-background flex items-center justify-center p-2 sm:p-4">
      <div className="fixed top-3 right-3 sm:top-5 sm:right-5 z-50">
        <ThemeToggle />
      </div>
      <div
        className={`flex w-full rounded-3xl bg-card border border-border/40 shadow-2xl overflow-hidden ${
          isLogin ? "max-w-5xl min-h-[540px]" : "max-w-md"
        }`}
      >
        {/* Left / Main Form Section */}
        <div
          className={`flex w-full flex-col justify-between relative ${
            isLogin
              ? "md:w-1/2 p-5 sm:p-7 md:p-8"
              : "px-5 py-4 sm:px-7 sm:py-5"
          }`}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 shrink-0 pr-12 sm:pr-0">
            <Link href="/" className="flex items-center gap-2 group min-w-0">
              <div className="size-9 rounded-xl overflow-hidden shrink-0 shadow-xs flex items-center justify-center bg-card border border-border/60 group-hover:border-primary/40 transition-colors">
                <Image
                  src="/logo/highschool-tutor-logo-favicon-rounded.png"
                  alt="HighSchool Tutor Logo"
                  width={36}
                  height={36}
                  className="w-full h-full object-cover"
                  priority
                />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-heading font-bold text-sm tracking-tight text-foreground leading-tight truncate">
                  HighSchool <span className="text-primary">Tutor</span>
                </span>
                <span className="text-[9px] text-muted-foreground uppercase tracking-widest font-semibold truncate">
                  MATATAG DepEd K-12
                </span>
              </div>
            </Link>
            <div className="text-xs shrink-0">
              <span className="text-muted-foreground mr-1 hidden sm:inline">
                {isLogin ? "New here?" : "Have an account?"}
              </span>
              <Link
                href={isLogin ? "/register" : "/login"}
                className="inline-flex items-center justify-center min-h-11 sm:min-h-0 font-medium text-foreground underline-offset-4 hover:underline border rounded-full px-3.5 py-1.5 sm:py-1 border-border/60 shadow-xs hover:border-primary/50 transition-colors text-xs"
              >
                {isLogin ? "Register" : "Log In"}
              </Link>
            </div>
          </div>

          {/* Form Content */}
          <div
            className={`mx-auto w-full flex flex-col justify-center my-auto pt-14 sm:pt-4 ${
              isLogin ? "max-w-sm pb-4" : "max-w-sm pb-2"
            }`}
          >
            <div
              className={`flex flex-col items-center text-center ${
                isLogin ? "mb-4 space-y-1" : "mb-2.5 space-y-0.5"
              }`}
            >
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground font-heading">
                {isLogin ? "Welcome back" : "Create your account"}
              </h1>
              <p className="text-xs text-muted-foreground max-w-sm">
                {isLogin
                  ? "Access your DepEd lessons, AI tutor drills, and review quizzes."
                  : "Join JHS & SHS students mastering high school subjects with Socratic AI."}
              </p>
            </div>

            {displayedFormError && (
              <div
                role="alert"
                data-testid="auth-form-error"
                className="mb-2.5 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive font-medium"
              >
                {displayedFormError}
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              className={isLogin ? "space-y-3" : "space-y-2"}
              noValidate
            >
              {/* Honeypot anti-bot field (hidden from human users) */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="website">Website</label>
                <input
                  id="website"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>

              {isLogin ? (
                <>
                  <div className="space-y-1">
                    <label
                      htmlFor="auth-email"
                      className="text-xs font-semibold text-foreground ml-0.5"
                    >
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <input
                        id="auth-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="student@school.edu.ph"
                        className="flex h-11 sm:h-10 w-full rounded-xl border border-input bg-background px-3 py-1.5 pl-9 text-xs sm:text-sm text-foreground ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between ml-0.5">
                      <label
                        htmlFor="auth-password"
                        className="text-xs font-semibold text-foreground"
                      >
                        Password
                      </label>
                      <Link
                        href="/forgot-password"
                        className="text-[11px] font-medium text-muted-foreground hover:text-primary transition-colors"
                      >
                        Forgot password?
                      </Link>
                    </div>
                    <div className="relative">
                      <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <input
                        id="auth-password"
                        type={showPassword ? "text" : "password"}
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="flex h-11 sm:h-10 w-full rounded-xl border border-input bg-background px-3 py-1.5 pl-9 pr-10 text-xs sm:text-sm text-foreground ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground transition-colors"
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 pt-0.5">
                    <input
                      type="checkbox"
                      id="remember"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-border text-primary accent-primary focus:ring-primary"
                    />
                    <label
                      htmlFor="remember"
                      className="text-[11px] font-medium text-muted-foreground"
                    >
                      Remember me for 30 days
                    </label>
                  </div>
                </>
              ) : (
                <>
                  {/* Vertical Single-Column Registration Inputs */}
                  <div className="space-y-1">
                    <label
                      htmlFor="auth-fullname"
                      className="text-xs font-semibold text-foreground ml-0.5 block"
                    >
                      Full Name
                    </label>
                    <div className="relative">
                      <User className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <input
                        id="auth-fullname"
                        type="text"
                        required
                        autoComplete="name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Juan Dela Cruz"
                        className="flex h-11 sm:h-10 w-full rounded-xl border border-input bg-background px-3 py-1.5 pl-9 text-xs sm:text-sm text-foreground ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="auth-email"
                      className="text-xs font-semibold text-foreground ml-0.5 block"
                    >
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <input
                        id="auth-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="student@school.edu.ph"
                        className="flex h-11 sm:h-10 w-full rounded-xl border border-input bg-background px-3 py-1.5 pl-9 text-xs sm:text-sm text-foreground ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between ml-0.5 h-4">
                      <label
                        htmlFor="auth-password"
                        className="text-xs font-semibold text-foreground"
                      >
                        Password
                      </label>
                      {password.length > 0 && (
                        <div className="flex items-center gap-1.5">
                          <div className="flex items-center gap-0.5 w-14">
                            {[1, 2, 3, 4].map((idx) => (
                              <div
                                key={idx}
                                className={`h-1 flex-1 rounded-full transition-colors ${
                                  strength.score >= idx
                                    ? strengthBarColors[strength.score]
                                    : "bg-muted"
                                }`}
                              />
                            ))}
                          </div>
                          <span className="text-[10px] font-semibold text-foreground leading-none">
                            {strength.label}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <input
                        id="auth-password"
                        type={showPassword ? "text" : "password"}
                        required
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="flex h-11 sm:h-10 w-full rounded-xl border border-input bg-background px-3 py-1.5 pl-9 pr-9 text-xs sm:text-sm text-foreground ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground transition-colors"
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    {/* Permanent Compact 1-Line Password Rules Checklist */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-0.5 ml-0.5 text-[10px]">
                      {[
                        { ok: strength.rules.minLength, label: "8+" },
                        { ok: strength.rules.hasUpper, label: "A–Z" },
                        { ok: strength.rules.hasLower, label: "a–z" },
                        { ok: strength.rules.hasNumber, label: "0–9" },
                        { ok: strength.rules.hasSpecial, label: "Symbol" },
                      ].map((rule) => (
                        <span
                          key={rule.label}
                          className={`inline-flex items-center gap-0.5 transition-colors ${
                            rule.ok
                              ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                              : "text-muted-foreground/75"
                          }`}
                        >
                          {rule.ok ? (
                            <CheckCircle2 className="h-2.5 w-2.5 shrink-0" />
                          ) : (
                            <Circle className="h-2.5 w-2.5 shrink-0" />
                          )}
                          {rule.label}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between ml-0.5 h-4">
                      <label
                        htmlFor="auth-confirm-password"
                        className="text-xs font-semibold text-foreground"
                      >
                        Confirm Password
                      </label>
                      {confirmPassword.length > 0 && !passwordsMatch && (
                        <span className="text-[10px] font-medium text-destructive leading-none">
                          Passwords do not match
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <ShieldCheck className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <input
                        id="auth-confirm-password"
                        type={showConfirmPassword ? "text" : "password"}
                        required
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter password"
                        className="flex h-11 sm:h-10 w-full rounded-xl border border-input bg-background px-3 py-1.5 pl-9 pr-9 text-xs sm:text-sm text-foreground ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setShowConfirmPassword(!showConfirmPassword)
                        }
                        className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground transition-colors"
                        aria-label={
                          showConfirmPassword
                            ? "Hide password"
                            : "Show password"
                        }
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Terms Checkbox */}
                  <div className="flex items-center space-x-2 pt-0.5">
                    <input
                      type="checkbox"
                      id="accept-terms"
                      checked={acceptTerms}
                      onChange={(e) => setAcceptTerms(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-border text-primary accent-primary focus:ring-primary shrink-0"
                    />
                    <label
                      htmlFor="accept-terms"
                      className="text-[11px] leading-snug text-muted-foreground"
                    >
                      I agree to the{" "}
                      <Link
                        href="/terms"
                        target="_blank"
                        className="font-semibold text-foreground underline underline-offset-2 hover:text-primary"
                      >
                        Terms of Service
                      </Link>{" "}
                      and{" "}
                      <Link
                        href="/privacy"
                        target="_blank"
                        className="font-semibold text-foreground underline underline-offset-2 hover:text-primary"
                      >
                        Privacy Policy
                      </Link>
                      .
                    </label>
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={authMutation.isPending || isGoogleLoading}
                className="inline-flex w-full mt-1 items-center justify-center gap-2 rounded-xl bg-primary text-xs sm:text-sm font-semibold text-primary-foreground transition-all hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 shadow-md shadow-primary/20 h-11 sm:h-10"
              >
                {authMutation.isPending ? (
                  "Processing..."
                ) : (
                  <span>{isLogin ? "Login" : "Create Account"}</span>
                )}
              </button>

              <div className="relative my-1.5 sm:my-2">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-border/60" />
                </div>
                <div className="relative flex justify-center text-[10px] uppercase">
                  <span className="bg-card px-2 text-muted-foreground font-semibold">
                    Or continue with
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isGoogleLoading || authMutation.isPending}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border/60 bg-background text-xs sm:text-sm font-semibold text-foreground transition-all hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:pointer-events-none shadow-xs h-11 sm:h-10"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24">
                  <path
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    fill="#4285F4"
                  />
                  <path
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    fill="#34A853"
                  />
                  <path
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    fill="#FBBC05"
                  />
                  <path
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    fill="#EA4335"
                  />
                  <path d="M1 1h22v22H1z" fill="none" />
                </svg>
                <span>{isGoogleLoading ? "Connecting..." : "Google"}</span>
              </button>
            </form>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-2 mt-2 border-t border-border/40 shrink-0">
            <span>© 2026 HighSchool Tutor</span>
            <div className="flex items-center gap-3">
              <Link
                href="/terms"
                className="hover:text-foreground transition-colors"
              >
                Terms
              </Link>
              <Link
                href="/privacy"
                className="hover:text-foreground transition-colors"
              >
                Privacy
              </Link>
            </div>
          </div>
        </div>

        {/* Right Image Section (Login only) */}
        {isLogin && (
          <div className="relative hidden w-1/2 md:block rounded-[1.5rem] overflow-hidden m-2.5 ml-0 shadow-inner bg-muted">
            <Image
              src="/images/auth-asset.png"
              alt="HighSchool Tutor Learning Environment"
              fill
              className="object-cover transition-transform duration-700 hover:scale-105"
              priority
            />
            <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/20 to-transparent flex flex-col justify-end p-6 sm:p-8 text-foreground">
              <h3 className="text-lg sm:text-xl font-bold font-heading">
                Socratic AI Tutoring for DepEd High Schools
              </h3>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                Tailored explanations, practice quizzes, and multi-dialect
                tutoring in English and Taglish.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function AuthPage({ type }: AuthPageProps) {
  return (
    <Suspense
      fallback={
        <div className="h-screen w-full flex items-center justify-center bg-background" />
      }
    >
      <AuthPageContent type={type} />
    </Suspense>
  );
}
