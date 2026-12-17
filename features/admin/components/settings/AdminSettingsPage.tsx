"use client";

import * as React from "react";
import {
  DollarSign,
  ShieldCheck,
  Save,
  RefreshCw,
  CreditCard,
  CheckCircle2,
  Tag,
} from "lucide-react";
import {
  useAdminSettingsQuery,
  useUpdatePricingSettingsMutation,
  AdminSettingsData,
} from "../../hooks/useAdminPortal";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Button } from "@/shared/components/ui/button";

export function AdminSettingsPage() {
  const { data: settings, refetch, isRefetching } = useAdminSettingsQuery();
  const updateSettings = useUpdatePricingSettingsMutation();

  const [formData, setFormData] = React.useState<Partial<AdminSettingsData>>({});

  const currentSettings = React.useMemo<Partial<AdminSettingsData>>(() => {
    return {
      monthlyPricePhp: 299,
      annualPricePhp: 2499,
      maxTrialSubjects: 3,
      maxFreeLessons: 3,
      targetLessonsPerSubject: 8,
      trialDurationDays: 30,
      availableQuestionCounts: "5, 10, 15, 20",
      examModeQuestionCount: 30,
      examModeTimeLimitMinutes: 60,
      gcashReceiverNumber: "0917-888-4321",
      gcashAccountName: "HIGHSCHOOL TUTOR PH",
      mayaReceiverNumber: "0918-999-8765",
      mayaAccountName: "HIGHSCHOOL TUTOR PH",
      enableAiTutorTrial: true,
      promoDiscountPercent: 20,
      allowFreeTierAllAccess: true,
      ...settings,
      ...formData,
    };
  }, [settings, formData]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings.mutate(currentSettings);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between border-b border-border/40 pb-6">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground font-heading">
            Pricing & Free Tier Guardrails
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Configure subscription tiers, GCash/Maya receiver numbers, and student trial limits in real time.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isRefetching}
            className="gap-1.5 rounded-xl text-xs"
          >
            <RefreshCw className={`size-3.5 ${isRefetching ? "animate-spin" : ""}`} />
            <span>Sync Settings</span>
          </Button>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Pricing & Guardrails Card */}
          <div className="lg:col-span-2 space-y-6">
            {/* Subscription Price Points */}
            <Card className="rounded-3xl border-border/60 bg-card shadow-xs">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <div className="size-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                    <DollarSign className="size-4" />
                  </div>
                  <div>
                    <CardTitle className="text-base font-bold font-heading">
                      Subscription Plan Pricing (PHP)
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Live pricing presented to students during checkout.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      Monthly Pass (₱ PHP)
                    </label>
                    <Input
                      type="number"
                      value={currentSettings.monthlyPricePhp ?? 300}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          monthlyPricePhp: parseInt(e.target.value, 10) || 0,
                        }))
                      }
                      className="rounded-xl text-sm"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Standard 30-day recurring subscription.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      Annual Pass (₱ PHP)
                    </label>
                    <Input
                      type="number"
                      value={currentSettings.annualPricePhp ?? 2999}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          annualPricePhp: parseInt(e.target.value, 10) || 0,
                        }))
                      }
                      className="rounded-xl text-sm"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Full school year access (Save ₱1,089 compared to 12 months at ₱299/mo).
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-border/40">
                  <label className="text-xs font-semibold text-foreground">
                    Promotional Discount Rate (%)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={currentSettings.promoDiscountPercent ?? 20}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        promoDiscountPercent: parseInt(e.target.value, 10) || 0,
                      }))
                    }
                    className="rounded-xl text-sm max-w-xs"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Discount percentage displayed on seasonal promo banners.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Free Tier Guardrail Limits */}
            <Card className="rounded-3xl border-border/60 bg-card shadow-xs">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <div className="size-8 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
                    <ShieldCheck className="size-4" />
                  </div>
                  <div>
                    <CardTitle className="text-base font-bold font-heading">
                      Free Tier Guardrails & Limits
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Enforce paywalls for unsubscribed student accounts.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Free Tier All-Access Mode Master Toggle */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-border/70 bg-muted/30 p-3.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="free-tier-all-access-switch"
                      className="text-xs sm:text-sm font-bold text-foreground cursor-pointer"
                    >
                      Free Tier All-Access Mode
                    </label>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      {(currentSettings.allowFreeTierAllAccess ?? true)
                        ? `ON — Full-Access Trial active for ${currentSettings.trialDurationDays ?? 30} days across all subjects, lessons, Official Exam Mode, and all dialects; locks after expiry.`
                        : `OFF — Persistent Limited Free Tier active (no trial expiration): up to ${currentSettings.maxTrialSubjects ?? 3} subjects and Lessons 1–${currentSettings.maxFreeLessons ?? 3} free; Official Exam Mode, Lessons ${(currentSettings.maxFreeLessons ?? 3) + 1}+, and regional dialects require a Pass.`}
                    </p>
                  </div>
                  <button
                    id="free-tier-all-access-switch"
                    type="button"
                    role="switch"
                    aria-checked={currentSettings.allowFreeTierAllAccess ?? true}
                    aria-label="Free Tier All-Access Mode"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        allowFreeTierAllAccess: !(currentSettings.allowFreeTierAllAccess ?? true),
                      }))
                    }
                    className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      (currentSettings.allowFreeTierAllAccess ?? true)
                        ? "bg-primary"
                        : "bg-muted-foreground/30"
                    }`}
                  >
                    <span
                      className={`pointer-events-none block size-5 rounded-full bg-background shadow-sm ring-0 transition-transform ${
                        (currentSettings.allowFreeTierAllAccess ?? true)
                          ? "translate-x-5"
                          : "translate-x-0.5"
                      }`}
                    />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      Max Free Trial Subjects Allowed
                    </label>
                    <Input
                      type="number"
                      min={1}
                      value={currentSettings.maxTrialSubjects ?? 3}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          maxTrialSubjects: parseInt(e.target.value, 10) || 1,
                        }))
                      }
                      className="rounded-xl text-sm"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Free users can enroll up to this many subjects.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      Max Free Lessons Per Subject
                    </label>
                    <Input
                      type="number"
                      min={1}
                      value={currentSettings.maxFreeLessons ?? 3}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          maxFreeLessons: parseInt(e.target.value, 10) || 1,
                        }))
                      }
                      className="rounded-xl text-sm"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Lessons 1–3 free; Lesson 4+ triggers GCash checkout modal.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      Target Lessons Per Subject
                    </label>
                    <Input
                      type="number"
                      min={1}
                      max={30}
                      value={currentSettings.targetLessonsPerSubject ?? 8}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          targetLessonsPerSubject: parseInt(e.target.value, 10) || 8,
                        }))
                      }
                      className="rounded-xl text-sm"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Standard number of lessons/topics configured per subject (default 8).
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      Full-Access Free Trial Window (Days)
                    </label>
                    <Input
                      type="number"
                      min={1}
                      max={365}
                      value={currentSettings.trialDurationDays ?? 30}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          trialDurationDays: parseInt(e.target.value, 10) || 30,
                        }))
                      }
                      className="rounded-xl text-sm"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Number of days newly registered students enjoy unrestricted all-access trial.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      Available Quiz Question Counts
                    </label>
                    <Input
                      type="text"
                      placeholder="5, 10, 15, 20"
                      value={currentSettings.availableQuestionCounts ?? "5, 10, 15, 20"}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          availableQuestionCounts: e.target.value,
                        }))
                      }
                      className="rounded-xl text-sm"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Comma-separated list of question counts available to students (e.g. 5, 10, 15, 20). 10+ questions count toward Lesson Mastery.
                    </p>
                  </div>
                </div>

                {/* Exam Mode Configuration (Locked for Students) */}
                <div className="pt-4 mt-2 border-t border-border/50 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                        Exam Mode Configuration (Admin-Locked)
                      </h4>
                      <p className="text-[11px] text-muted-foreground">
                        Applies globally to all graded Exam Mode sessions. Students cannot override item counts or duration.
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                      Super Admin Locked
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-foreground">
                        Exam Mode Item Count (Locked for Students)
                      </label>
                      <Input
                        type="number"
                        min={10}
                        max={100}
                        value={currentSettings.examModeQuestionCount ?? 30}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10);
                          setFormData((prev) => ({
                            ...prev,
                            examModeQuestionCount: isNaN(val) ? 30 : val,
                          }));
                        }}
                        className="rounded-xl text-sm"
                      />
                      <p className="text-[11px] text-muted-foreground">
                        Default 30 items (valid range: 10–100). Smaller quiz pools auto-top-up on launch.
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-foreground">
                        Exam Mode Time Limit (Minutes, 0 = Untimed)
                      </label>
                      <Input
                        type="number"
                        min={0}
                        max={240}
                        value={currentSettings.examModeTimeLimitMinutes ?? 60}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10);
                          setFormData((prev) => ({
                            ...prev,
                            examModeTimeLimitMinutes: isNaN(val) ? 60 : val,
                          }));
                        }}
                        className="rounded-xl text-sm"
                      />
                      <p className="text-[11px] text-muted-foreground">
                        Default 60 mins (valid range: 0–240). Set 0 for untimed; timed exams auto-submit at 00:00.
                      </p>
                    </div>

                    <div className="space-y-1.5 sm:col-span-2">
                      <label
                        htmlFor="admin-exam-distribution-strategy"
                        className="text-xs font-semibold text-foreground"
                      >
                        Exam Distribution Strategy
                      </label>
                      <select
                        id="admin-exam-distribution-strategy"
                        value={currentSettings.examDistributionStrategy ?? "even"}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            examDistributionStrategy: e.target.value as
                              | "even"
                              | "melc_weighted"
                              | "random",
                          }))
                        }
                        className="flex h-9 w-full rounded-xl border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                      >
                        <option value="even">Even (Default)</option>
                        <option value="melc_weighted">MELC-Weighted</option>
                        <option value="random">Random</option>
                      </select>
                      <p className="text-[11px] text-muted-foreground">
                        Controls how quarter/semester exam items are distributed across lessons (Even splits equally, MELC-Weighted scales by competency count, Random draws from the combined pool).
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Payment Merchant Details Sidebar Card */}
          <div className="space-y-6">
            <Card className="rounded-3xl border-border/60 bg-card shadow-xs">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <div className="size-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                    <CreditCard className="size-4" />
                  </div>
                  <div>
                    <CardTitle className="text-base font-bold font-heading">
                      Payment Gateway Status
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Automated PayMongo Hosted Checkout v2
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Gateway Integration Status */}
                <div className="space-y-3 p-3.5 rounded-2xl bg-emerald-500/5 border border-emerald-500/20">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                      <CheckCircle2 className="size-3.5" />
                      <span>PayMongo Gateway</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                      ACTIVE
                    </span>
                  </div>
                  <div className="space-y-1 text-xs text-muted-foreground">
                    <div className="flex justify-between">
                      <span>Checkout Mode</span>
                      <span className="font-medium text-foreground">Hosted Sessions v2</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Domestic Rails</span>
                      <span className="font-medium text-foreground">QR Ph, GCash, Maya, Cards</span>
                    </div>
                  </div>
                </div>

                {/* Webhook Endpoint */}
                <div className="space-y-2 p-3 rounded-2xl bg-muted/30 border border-border/40 text-xs">
                  <div className="font-semibold text-foreground flex items-center gap-1.5">
                    <ShieldCheck className="size-3.5 text-primary" />
                    <span>Webhook Verification</span>
                  </div>
                  <div className="font-mono text-[11px] bg-background p-2 rounded-xl border border-border/60 break-all text-muted-foreground">
                    /api/v1/webhooks/paymongo
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Secured with HMAC-SHA256 signature verification & 300s replay window.
                  </p>
                </div>

                {/* SGWS Affiliate Portal */}
                <div className="space-y-2 p-3 rounded-2xl bg-muted/30 border border-border/40 text-xs">
                  <div className="font-semibold text-foreground flex items-center gap-1.5">
                    <Tag className="size-3.5 text-primary" />
                    <span>SGWS Affiliate Portal</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground text-[11px]">Product Slug</span>
                    <span className="font-mono text-xs font-bold text-primary">
                      highschool-tutor
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    30-day cookie attribution with 2,500ms timeout guardrail.
                  </p>
                </div>
              </CardContent>
              <CardFooter className="pt-2 border-t border-border/40">
                <Button
                  type="submit"
                  disabled={updateSettings.isPending}
                  className="w-full rounded-xl text-xs font-semibold gap-2"
                >
                  <Save className="size-3.5" />
                  <span>
                    {updateSettings.isPending ? "Saving..." : "Save Configuration"}
                  </span>
                </Button>
              </CardFooter>
            </Card>
          </div>
        </div>
      </form>
    </div>
  );
}
