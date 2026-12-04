import { create } from "zustand";

export interface AiPromptsModalPayload {
  topic?: string;
  subjectName?: string;
  grade?: string;
  term?: string;
  melcCodes?: string[];
  melcCompetencies?: string[];
}

interface AiPromptsModalState {
  isOpen: boolean;
  topic?: string;
  subjectName?: string;
  grade?: string;
  term?: string;
  melcCodes?: string[];
  melcCompetencies?: string[];
  openModal: (input?: string | AiPromptsModalPayload) => void;
  closeModal: () => void;
}

export const useAiPromptsModalStore = create<AiPromptsModalState>((set) => ({
  isOpen: false,
  topic: undefined,
  subjectName: undefined,
  grade: undefined,
  term: undefined,
  melcCodes: undefined,
  melcCompetencies: undefined,
  openModal: (input) => {
    if (typeof input === "string" || input === undefined) {
      set({
        isOpen: true,
        topic: input,
        subjectName: undefined,
        grade: undefined,
        term: undefined,
        melcCodes: undefined,
        melcCompetencies: undefined,
      });
      return;
    }
    set({
      isOpen: true,
      topic: input.topic,
      subjectName: input.subjectName,
      grade: input.grade,
      term: input.term,
      melcCodes: input.melcCodes,
      melcCompetencies: input.melcCompetencies,
    });
  },
  closeModal: () =>
    set({
      isOpen: false,
      topic: undefined,
      subjectName: undefined,
      grade: undefined,
      term: undefined,
      melcCodes: undefined,
      melcCompetencies: undefined,
    }),
}));
