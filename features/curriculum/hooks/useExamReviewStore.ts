"use client";

import { create } from "zustand";

export const EXAM_REVIEW_PAGE_SIZE = 5 as const;

interface ExamReviewStoreState {
  activeSessionId: string | null;
  wrongOnly: boolean;
  currentPage: number;
  setWrongOnly: (wrongOnly: boolean) => void;
  setCurrentPage: (page: number) => void;
  resetForSession: (sessionId: string) => void;
}

export const useExamReviewStore = create<ExamReviewStoreState>((set) => ({
  activeSessionId: null,
  wrongOnly: false,
  currentPage: 1,
  setWrongOnly: (wrongOnly) => set({ wrongOnly, currentPage: 1 }),
  setCurrentPage: (page) =>
    set({ currentPage: Number.isFinite(page) ? Math.max(1, Math.floor(page)) : 1 }),
  resetForSession: (sessionId) =>
    set((state) =>
      state.activeSessionId === sessionId
        ? state
        : { activeSessionId: sessionId, wrongOnly: false, currentPage: 1 }
    ),
}));
