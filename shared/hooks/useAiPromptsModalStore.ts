import { create } from "zustand";

export interface AiPromptsModalPayload {
  topic?: string;
  subjectSlug?: string;
  subjectName?: string;
  grade?: string;
  term?: string;
  questionText?: string;
  melcCodes?: string[];
  melcCompetencies?: string[];
}

interface AiPromptsModalState {
  isOpen: boolean;
  topic?: string;
  subjectSlug?: string;
  subjectName?: string;
  grade?: string;
  term?: string;
  questionText?: string;
  melcCodes?: string[];
  melcCompetencies?: string[];
  openModal: (input?: string | AiPromptsModalPayload) => void;
  closeModal: () => void;
}

export const useAiPromptsModalStore = create<AiPromptsModalState>((set) => ({
  isOpen: false,
  topic: undefined,
  subjectSlug: undefined,
  subjectName: undefined,
  grade: undefined,
  term: undefined,
  questionText: undefined,
  melcCodes: undefined,
  melcCompetencies: undefined,
  openModal: (input) => {
    if (typeof input === "string" || input === undefined) {
      set({
        isOpen: true,
        topic: input,
        subjectSlug: undefined,
        subjectName: undefined,
        grade: undefined,
        term: undefined,
        questionText: undefined,
        melcCodes: undefined,
        melcCompetencies: undefined,
      });
      return;
    }
    set({
      isOpen: true,
      topic: input.topic,
      subjectSlug: input.subjectSlug,
      subjectName: input.subjectName,
      grade: input.grade,
      term: input.term,
      questionText: input.questionText,
      melcCodes: input.melcCodes,
      melcCompetencies: input.melcCompetencies,
    });
  },
  closeModal: () =>
    set({
      isOpen: false,
      topic: undefined,
      subjectSlug: undefined,
      subjectName: undefined,
      grade: undefined,
      term: undefined,
      questionText: undefined,
      melcCodes: undefined,
      melcCompetencies: undefined,
    }),
}));
