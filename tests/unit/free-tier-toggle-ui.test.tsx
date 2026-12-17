/** @jest-environment jsdom */
import "@testing-library/jest-dom";
import React from "react";
import { render, screen } from "@testing-library/react";
import { AdminSettingsPage } from "@/features/admin/components/settings/AdminSettingsPage";
import { TrialCountdownWidget } from "@/features/dashboard/components/TrialCountdownWidget";
import { SubjectCatalog } from "@/features/curriculum/components/SubjectCatalog";
import {
  buildCatalogStatsFromConfig,
  buildTrialAndPricingPolicy,
  CATALOG_BASELINE_STATS,
} from "@/features/landing/constants/catalog-stats";
import { HeroSection } from "@/features/landing/components/HeroSection";
import { StatsBar } from "@/features/landing/components/StatsBar";
import { TrialNoticeSection } from "@/features/landing/components/TrialNoticeSection";
import { CtaBanner } from "@/features/landing/components/CtaBanner";
import { DEFAULT_PUBLIC_CONFIG, type PublicConfig } from "@/features/settings/types/config.types";

const mockOpenUpgradeModal = jest.fn();
const mockMutate = jest.fn();
const mockRefetch = jest.fn();

const mockUseUser = jest.fn();
const mockUsePublicConfigQuery = jest.fn();
const mockUseLandingStatsQuery = jest.fn();
const mockUseAdminSettingsQuery = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), refresh: jest.fn() }),
  usePathname: () => "/curriculum",
  useSearchParams: () => new URLSearchParams(),
}));

jest.mock("@/features/auth/hooks/useUser", () => ({
  useUser: () => mockUseUser(),
}));

jest.mock("@/features/settings", () => ({
  usePublicConfigQuery: (initial?: PublicConfig) => mockUsePublicConfigQuery(initial),
}));

jest.mock("@/features/landing/hooks/use-landing-stats", () => ({
  useLandingStatsQuery: (initial?: unknown) => mockUseLandingStatsQuery(initial),
}));

jest.mock("@/features/admin/hooks/useAdminPortal", () => ({
  useAdminSettingsQuery: () => mockUseAdminSettingsQuery(),
  useUpdatePricingSettingsMutation: () => ({
    mutate: mockMutate,
    isPending: false,
    isSuccess: false,
    isError: false,
  }),
}));

jest.mock("@/shared/hooks/useUpgradeModalStore", () => ({
  useUpgradeModalStore: () => ({
    isOpen: false,
    openUpgradeModal: mockOpenUpgradeModal,
    closeUpgradeModal: jest.fn(),
  }),
}));

describe("Free Tier All-Access Mode Toggle UI & Dynamic Copy (US1)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseUser.mockReturnValue({
      user: {
        id: "student-1",
        role: "STUDENT",
        createdAt: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString(),
        profile: { gradeLevel: "Grade 7", termPreference: "Quarter 1" },
        subscription: null,
      },
    });
    mockUseAdminSettingsQuery.mockReturnValue({
      data: {
        monthlyPricePhp: 299,
        annualPricePhp: 2499,
        maxTrialSubjects: 3,
        maxFreeLessons: 3,
        targetLessonsPerSubject: 8,
        trialDurationDays: 30,
        availableQuestionCounts: "5, 10, 15, 20",
        examModeQuestionCount: 30,
        examModeTimeLimitMinutes: 60,
        examDistributionStrategy: "even",
        gcashReceiverNumber: "0917-888-4321",
        gcashAccountName: "HIGHSCHOOL TUTOR PH",
        mayaReceiverNumber: "0918-999-8765",
        mayaAccountName: "HIGHSCHOOL TUTOR PH",
        enableAiTutorTrial: true,
        promoDiscountPercent: 20,
        allowFreeTierAllAccess: true,
        updatedAt: new Date().toISOString(),
      },
      refetch: mockRefetch,
      isRefetching: false,
    });
  });

  it("renders accessible Free Tier All-Access Mode role=switch toggle in AdminSettingsPage", () => {
    render(<AdminSettingsPage />);

    const toggle = screen.getByRole("switch", {
      name: /free tier all-access mode/i,
    });
    expect(toggle).toBeInTheDocument();
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText(/full-access trial/i)).toBeInTheDocument();
  });

  it("renders Limited Free Tier — Active (never Trial Expired) in TrialCountdownWidget when allowFreeTierAllAccess is false", () => {
    mockUsePublicConfigQuery.mockReturnValue({
      data: {
        ...DEFAULT_PUBLIC_CONFIG,
        allowFreeTierAllAccess: false,
        maxTrialSubjects: 3,
        maxFreeLessons: 3,
      },
    });

    render(<TrialCountdownWidget />);

    expect(screen.getByText(/Limited Free Tier — Active/i)).toBeInTheDocument();
    expect(screen.getByText(/Free Plan/i)).toBeInTheDocument();
    expect(screen.queryByText(/Trial Expired/i)).not.toBeInTheDocument();
  });

  it("renders free subject usage banner and Pass Required badges in SubjectCatalog when at cap under Limited Free Tier", () => {
    mockUsePublicConfigQuery.mockReturnValue({
      data: {
        ...DEFAULT_PUBLIC_CONFIG,
        allowFreeTierAllAccess: false,
        maxTrialSubjects: 3,
        maxFreeLessons: 3,
      },
    });

    render(
      <SubjectCatalog
        initialEnrolledSlugs={["g7-q1-eng", "g7-q1-math", "g7-q1-sci"]}
        isSubscribed={false}
      />
    );

    expect(screen.getByText(/3\s*\/\s*3\s*Free Subjects Used/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Enrolled Free/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Pass Required/i).length).toBeGreaterThan(0);
  });

  it("reflects allowFreeTierAllAccess dynamically in landing builders & components while keeping CATALOG_BASELINE_STATS intact", () => {
    expect(CATALOG_BASELINE_STATS.curriculumStandard).toBe("30 Days");
    expect(CATALOG_BASELINE_STATS.standardSubtext).toBe("₱0 upfront • ₱299/mo after trial");

    const limitedConfig: PublicConfig = {
      ...DEFAULT_PUBLIC_CONFIG,
      allowFreeTierAllAccess: false,
      maxTrialSubjects: 3,
      maxFreeLessons: 3,
      monthlyPricePhp: 349,
    };

    const limitedStats = buildCatalogStatsFromConfig(limitedConfig);
    expect(limitedStats.curriculumStandard).toBe("3 Free Subjects");
    expect(limitedStats.trialTerms).toBe("Limited Free Plan");
    expect(limitedStats.standardSubtext).toContain("Lessons 1–3 Free");

    const limitedPolicy = buildTrialAndPricingPolicy(limitedConfig);
    expect(limitedPolicy.primaryCtaLabel).toMatch(/Start Free Account/i);

    mockUsePublicConfigQuery.mockReturnValue({ data: limitedConfig });
    mockUseLandingStatsQuery.mockReturnValue({ data: limitedStats });

    const { rerender } = render(
      <>
        <HeroSection initialConfig={limitedConfig} />
        <StatsBar initialData={limitedStats} />
        <TrialNoticeSection initialConfig={limitedConfig} />
        <CtaBanner initialConfig={limitedConfig} />
      </>
    );

    expect(screen.getByText(/3 Free Subjects/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Limited Free Plan/i).length).toBeGreaterThan(0);

    const trialConfig: PublicConfig = {
      ...DEFAULT_PUBLIC_CONFIG,
      allowFreeTierAllAccess: true,
      trialDurationDays: 14,
    };
    const trialStats = buildCatalogStatsFromConfig(trialConfig);
    mockUsePublicConfigQuery.mockReturnValue({ data: trialConfig });
    mockUseLandingStatsQuery.mockReturnValue({ data: trialStats });

    rerender(
      <>
        <HeroSection initialConfig={trialConfig} />
        <StatsBar initialData={trialStats} />
        <TrialNoticeSection initialConfig={trialConfig} />
        <CtaBanner initialConfig={trialConfig} />
      </>
    );

    expect(screen.getAllByText(/14[- ]Day/i).length).toBeGreaterThan(0);
  });
});
