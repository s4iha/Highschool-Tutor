"use client";

import * as React from "react";
import { Languages, Loader2, ChevronDown } from "lucide-react";
import { DIALECTS } from "../utils/curriculum-data";
import { useUpgradeModalStore } from "@/shared/hooks/useUpgradeModalStore";

interface TranslationControlsProps {
  currentLanguage: string;
  onLanguageChange: (lang: string) => void;
  isTranslating: boolean;
  isPremium?: boolean;
}

export function TranslationControls({
  currentLanguage,
  onLanguageChange,
  isTranslating,
  isPremium = false,
}: TranslationControlsProps) {
  const { openUpgradeModal } = useUpgradeModalStore();

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selected = e.target.value;
    const isFree = selected === "English" || selected === "Taglish";

    if (!isPremium && !isFree) {
      openUpgradeModal({
        featureName: "10 Philippine Mother-Tongue Dialects",
        reason: `Unlock Socratic tutoring in ${selected} (plus Cebuano, Ilocano, Hiligaynon, Bicolano, Waray, Kapampangan, Pangasinense) with a HighSchool Tutor Pass!`,
      });
      return;
    }

    onLanguageChange(selected);
  };

  return (
    <div className="flex items-center gap-2 min-w-0">
      <div className="inline-flex h-11 sm:h-8 max-w-full items-center gap-1.5 rounded-lg border border-input bg-background px-2.5 shadow-sm focus-within:ring-1 focus-within:ring-ring">
        <Languages className="size-3.5 shrink-0 text-muted-foreground pointer-events-none" />
        <select
          value={currentLanguage}
          onChange={handleSelectChange}
          disabled={isTranslating}
          aria-label="Select translation dialect"
          className="h-full min-w-0 appearance-none bg-transparent pr-1 text-xs font-medium text-foreground focus:outline-none cursor-pointer disabled:opacity-50"
        >
          {DIALECTS.map((lang) => {
            const isFree = lang === "English" || lang === "Taglish";
            const isLocked = !isPremium && !isFree;
            return (
              <option key={lang} value={lang}>
                {lang} {isLocked ? "🔒 (Pass required)" : ""}
              </option>
            );
          })}
        </select>
        <ChevronDown className="size-3 shrink-0 text-muted-foreground pointer-events-none" />
      </div>

      {isTranslating && (
        <span className="flex items-center gap-1 text-[11px] text-muted-foreground animate-pulse">
          <Loader2 className="size-3 animate-spin text-primary" />
          <span>Translating...</span>
        </span>
      )}
    </div>
  );
}
