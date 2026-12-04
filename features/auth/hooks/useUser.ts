import { useQuery } from "@tanstack/react-query";
import { useOnboardingModalStore } from "@/shared/hooks/useOnboardingModalStore";
import { isAdminRole } from "@/features/auth/lib/rbac";
import React from "react";

export interface UserData {
  id: string;
  email: string;
  name: string;
  emailVerified?: boolean;
  image?: string | null;
  role: string;
  createdAt?: string;
  subscription?: {
    id: string;
    plan: string;
    status: string;
    amountPhp: number;
    expiresAt?: string | Date | null;
  } | null;
  profile?: {
    fullName: string;
    gradeLevel: string;
    track: string;
    school: string;
    termPreference?: string | null;
    tutoringPersona?: string | null;
    hasOnboarded: boolean;
    hasCompletedTour?: boolean;
  } | null;
}

export function useUser() {
  const { openOnboardingModal } = useOnboardingModalStore();

  const query = useQuery<{ user: UserData | null }>({
    queryKey: ["currentUser"],
    queryFn: async () => {
      const res = await fetch("/api/user/me");
      if (!res.ok) return { user: null };
      return res.json();
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
  });

  const user = query.data?.user ?? null;

  React.useEffect(() => {
    if (user && !isAdminRole(user.role) && (!user.profile || !user.profile.hasOnboarded)) {
      openOnboardingModal();
    }
  }, [user, openOnboardingModal]);

  return {
    user,
    isLoading: query.isLoading,
    refetch: query.refetch,
  };
}
