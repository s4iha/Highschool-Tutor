"use client";

import { useQuery } from "@tanstack/react-query";
import {
  getSubjectExamHistoryAction,
  getUserExamHistoryAction,
} from "../actions/quiz-session.actions";

export function useSubjectExamHistoryQuery(subjectSlug: string, enabled = true) {
  return useQuery({
    queryKey: ["subject-exam-history", subjectSlug],
    queryFn: async () => {
      const res = await getSubjectExamHistoryAction(subjectSlug);
      if (!res.success) {
        throw new Error(res.error || "Failed to load exam history");
      }
      return res.history;
    },
    enabled: enabled && Boolean(subjectSlug),
    staleTime: 1000 * 60 * 2,
  });
}

export function useUserExamHistoryQuery(limit = 20, enabled = true) {
  return useQuery({
    queryKey: ["user-exam-history", limit],
    queryFn: async () => {
      const res = await getUserExamHistoryAction(limit);
      if (!res.success) {
        throw new Error(res.error || "Failed to load exam history");
      }
      return res.attempts;
    },
    enabled,
    staleTime: 1000 * 60 * 2,
  });
}
