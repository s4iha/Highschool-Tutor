"use client";

import * as React from "react";
import { Send, Bot, Loader2, Lightbulb, HelpCircle, Clock, BookOpen } from "lucide-react";
import { toast } from "sonner";
import type { QuizQuestion, TutorMessage } from "../types/curriculum.types";
import { askTutorAction, getAiCreditsStatusAction } from "../actions/curriculum.actions";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/shared/components/ui/sheet";
import { Button } from "@/shared/components/ui/button";
import { Textarea } from "@/shared/components/ui/textarea";
import { Badge } from "@/shared/components/ui/badge";
import { MarkdownRenderer } from "@/shared/components/ui/MarkdownRenderer";
import { formatMathAndUnicode } from "../utils/math-format";
import {
  getTutorGreeting,
  getTutorQuickPrompts,
} from "../utils/subject-prompt-context";
import { usePublicConfigQuery } from "@/features/settings";
import { useUpgradeModalStore } from "@/shared/hooks/useUpgradeModalStore";

interface AITutorDrawerProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  subjectName: string;
  subjectSlug: string;
  lessonNumber?: number;
  lessonTitle: string;
  currentQuestion: QuizQuestion;
  language: string;
  persona?: "socratic" | "detailed" | "exam-prep";
  questionIndex?: number;
  totalQuestions?: number;
  userSelectedAnswer?: string;
}

export function AITutorDrawer({
  isOpen,
  onOpenChange,
  subjectName,
  subjectSlug,
  lessonNumber,
  lessonTitle,
  currentQuestion,
  language,
  persona = "socratic",
  questionIndex,
  totalQuestions,
  userSelectedAnswer,
}: AITutorDrawerProps) {
  const [customPersona, setCustomPersona] = React.useState<"socratic" | "detailed" | "exam-prep" | null>(null);
  const [customLanguage, setCustomLanguage] = React.useState<string | null>(null);

  const activePersona = customPersona ?? persona;
  const activeLanguage = customLanguage ?? language;

  const [conversation, setConversation] = React.useState<TutorMessage[]>([]);
  const [input, setInput] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [creditsRemaining, setCreditsRemaining] = React.useState<number | null>(null);
  const [isUnlimited, setIsUnlimited] = React.useState(false);
  const [rateLimitNotice, setRateLimitNotice] = React.useState<string | null>(null);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const { data: publicConfig } = usePublicConfigQuery();
  const allowFreeTierAllAccess = publicConfig?.allowFreeTierAllAccess ?? true;
  const trialDays = publicConfig?.trialDurationDays ?? 30;

  const questionNumber = questionIndex !== undefined ? questionIndex + 1 : 1;

  // Reset conversation when switching to a different question (React 19 pattern)
  const [prevQuestion, setPrevQuestion] = React.useState(currentQuestion.question);
  if (prevQuestion !== currentQuestion.question) {
    setPrevQuestion(currentQuestion.question);
    setConversation([]);
    setRateLimitNotice(null);
  }

  const personaLabels: Record<"socratic" | "detailed" | "exam-prep", string> = {
    socratic: "Socratic Guide",
    detailed: "Comprehensive",
    "exam-prep": "Exam Reviewer",
  };

  // Fetch initial AI credit balance on drawer open
  React.useEffect(() => {
    if (isOpen) {
      getAiCreditsStatusAction().then((res) => {
        if (res.success) {
          setCreditsRemaining(res.remaining);
          setIsUnlimited(res.isUnlimited);
        }
      });
    }
  }, [isOpen]);

  const greeting = React.useMemo(
    () =>
      getTutorGreeting({
        subjectSlug,
        subjectName,
        lessonTitle,
        persona: activePersona,
        language: activeLanguage,
        questionNumber,
        questionText: currentQuestion.question,
      }),
    [
      activePersona,
      activeLanguage,
      questionNumber,
      lessonTitle,
      subjectSlug,
      subjectName,
      currentQuestion.question,
    ]
  );

  const quickPrompts = React.useMemo(
    () =>
      getTutorQuickPrompts({
        subjectSlug,
        subjectName,
        lessonTitle,
        questionNumber,
        questionText: currentQuestion.question,
        userSelectedAnswer,
      }),
    [
      subjectSlug,
      subjectName,
      lessonTitle,
      questionNumber,
      currentQuestion.question,
      userSelectedAnswer,
    ]
  );

  const allMessages: TutorMessage[] = React.useMemo(
    () => [{ role: "assistant", content: greeting }, ...conversation],
    [greeting, conversation]
  );

  const scrollToBottom = React.useCallback(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, []);

  // Auto-scroll to bottom of chat on new messages or loading state
  React.useEffect(() => {
    scrollToBottom();
  }, [allMessages, loading, scrollToBottom]);

  // Robust auto-scroll when drawer opens (handling Sheet slide-in transition)
  React.useEffect(() => {
    if (isOpen) {
      scrollToBottom();
      const raf = requestAnimationFrame(() => {
        scrollToBottom();
      });
      const timer1 = setTimeout(() => {
        scrollToBottom();
      }, 100);
      const timer2 = setTimeout(() => {
        scrollToBottom();
      }, 300);
      return () => {
        cancelAnimationFrame(raf);
        clearTimeout(timer1);
        clearTimeout(timer2);
      };
    }
  }, [isOpen, scrollToBottom]);

  const handlePersonaChange = (newPersona: "socratic" | "detailed" | "exam-prep") => {
    if (newPersona === activePersona) return;
    setCustomPersona(newPersona);
    setConversation((prev) => [
      ...prev,
      {
        role: "assistant",
        content: `*Mode switched to ${personaLabels[newPersona]}.*`,
      },
    ]);
  };

  const handleLanguageChange = (newLang: string) => {
    if (newLang === activeLanguage) return;
    setCustomLanguage(newLang);
    setConversation((prev) => [
      ...prev,
      {
        role: "assistant",
        content: `*Language switched to ${newLang}. Future replies will be in ${newLang}.*`,
      },
    ]);
  };

  const handleSendMessage = async (textToSend?: string) => {
    const messageText = (textToSend || input).trim();
    if (!messageText || loading) return;

    setRateLimitNotice(null);
    const userMessage: TutorMessage = { role: "user", content: messageText };
    setConversation((prev) => [...prev, userMessage]);
    if (!textToSend) setInput("");
    setLoading(true);

    const historyForAi = [...allMessages, userMessage];

    const res = await askTutorAction({
      subjectSlug,
      lessonNumber,
      lessonTitle,
      question: currentQuestion.question,
      options: currentQuestion.options,
      answer: currentQuestion.answer,
      explanation: currentQuestion.explanation,
      language: activeLanguage,
      persona: activePersona,
      history: historyForAi,
      message: messageText,
      questionIndex,
      totalQuestions,
      userSelectedAnswer,
    });

    if (res.creditsRemaining !== undefined) {
      setCreditsRemaining(res.creditsRemaining);
    }
    if (res.isUnlimited !== undefined) {
      setIsUnlimited(res.isUnlimited);
    }

    if (res.success && res.reply) {
      setConversation((prev) => [...prev, { role: "assistant", content: res.reply! }]);
    } else {
      if (res.error === "TRIAL_EXPIRED") {
        onOpenChange(false);
        useUpgradeModalStore.getState().openUpgradeModal({
          featureName: "AI Tutor",
          reason: allowFreeTierAllAccess
            ? `Your ${trialDays}-day free trial has expired. Upgrade to an Annual or Monthly Pass to continue using the Socratic AI Tutor.`
            : "Upgrade to an Annual or Monthly Pass for unlimited Socratic AI Tutor assistance.",
        });
        setLoading(false);
        return;
      }
      if (res.rateLimited) {
        const notice =
          res.error ||
          `Please wait ${res.retryAfterSeconds ?? 5}s before sending another question.`;
        // Roll back the optimistic user bubble and restore the typed draft non-destructively
        setConversation((prev) => prev.slice(0, -1));
        if (!textToSend) {
          setInput(messageText);
        }
        setRateLimitNotice(notice);
        toast.warning("Tutor cooldown active", { description: notice });
        setLoading(false);
        return;
      }
      setConversation((prev) => [
        ...prev,
        {
          role: "assistant",
          content: res.error || "Sorry, I had trouble answering that. Please try again.",
        },
      ]);
    }

    setLoading(false);
  };

  const handleQuickPrompt = (promptText: string) => {
    handleSendMessage(promptText);
  };

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex h-full w-full flex-col p-0 sm:max-w-lg overflow-x-hidden">
        {/* Header */}
        <SheetHeader className="border-b border-border/60 p-4 pr-12 bg-muted/20">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
                <Bot className="size-4" />
              </div>
              <div className="min-w-0">
                <SheetTitle className="text-base font-bold flex items-center gap-1.5">
                  <span className="truncate">Gemini {personaLabels[activePersona]}</span>
                  <Badge variant="success" className="text-[10px] py-0 px-1.5 shrink-0">Live</Badge>
                </SheetTitle>
                <SheetDescription className="text-xs truncate flex items-center gap-1.5">
                  <Badge variant="outline" className="text-[10px] font-semibold text-primary border-primary/30">
                    Anchored to Q#{questionNumber}{totalQuestions ? ` of ${totalQuestions}` : ""}
                  </Badge>
                  <span className="truncate">{subjectName} • {lessonTitle}</span>
                </SheetDescription>
              </div>
            </div>

            {/* AI Credits Badge */}
            {creditsRemaining !== null && (
              <Badge
                variant="outline"
                className="shrink-0 text-[11px] font-semibold flex items-center gap-1.5 bg-background border-border/80 text-foreground"
              >
                <Bot className="size-3 text-amber-500" />
                <span>{isUnlimited ? "Unlimited" : `${creditsRemaining} left`}</span>
              </Badge>
            )}
          </div>
        </SheetHeader>

        {/* Mode & Language Control Bar */}
        <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-border/40 bg-muted/10 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-medium text-muted-foreground">Mode:</span>
            <select
              aria-label="Tutor Mode"
              value={activePersona}
              onChange={(e) => handlePersonaChange(e.target.value as "socratic" | "detailed" | "exam-prep")}
              className="bg-background border border-border/70 rounded-md px-2 py-0.5 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="socratic">Socratic Guide</option>
              <option value="detailed">Comprehensive</option>
              <option value="exam-prep">Exam Reviewer</option>
            </select>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-[11px] font-medium text-muted-foreground">Lang:</span>
            <select
              aria-label="Tutor Language"
              value={activeLanguage}
              onChange={(e) => handleLanguageChange(e.target.value)}
              className="bg-background border border-border/70 rounded-md px-2 py-0.5 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="English">English</option>
              <option value="Taglish">Taglish</option>
              <option value="Filipino">Filipino</option>
              <option value="Cebuano">Cebuano</option>
              <option value="Ilocano">Ilocano</option>
              <option value="Hiligaynon">Hiligaynon</option>
              <option value="Bikol">Bikol</option>
              <option value="Waray">Waray</option>
            </select>
          </div>
        </div>

        {/* Anchored Question Context Banner */}
        <div className="bg-muted/30 border-b border-border/50 px-4 py-2.5 text-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="font-semibold text-foreground text-[11px] flex items-center gap-1">
              <HelpCircle className="size-3 text-primary" />
              Question #{questionNumber} Context
            </span>
            {userSelectedAnswer && (
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0 font-medium">
                Selected: Option {userSelectedAnswer}
              </Badge>
            )}
          </div>
          <div className="text-muted-foreground line-clamp-2 text-[11px] italic font-serif">
            &ldquo;<MarkdownRenderer content={formatMathAndUnicode(currentQuestion.question)} inline />&rdquo;
          </div>
        </div>

        {/* Chat Messages */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
          {allMessages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex gap-3 text-sm ${
                msg.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              {msg.role === "assistant" && (
                <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 mt-0.5">
                  <Bot className="size-3.5" />
                </div>
              )}
              <div
                className={`rounded-2xl px-3.5 py-2.5 max-w-[85%] text-xs leading-relaxed ${
                  msg.role === "user"
                    ? "bg-primary text-primary-foreground font-medium"
                    : "bg-muted/60 text-foreground border border-border/40"
                }`}
              >
                {msg.role === "assistant" ? (
                  <MarkdownRenderer content={msg.content} />
                ) : (
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex gap-3 text-sm items-center text-muted-foreground">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                <Bot className="size-3.5" />
              </div>
              <div className="flex items-center gap-2 rounded-2xl px-3.5 py-2 bg-muted/40 border border-border/30 text-xs">
                <Loader2 className="size-3 animate-spin text-primary" />
                <span>Analyzing Question #{questionNumber}...</span>
              </div>
            </div>
          )}
        </div>

        {/* Adaptive Quick Prompts Bar */}
        <div className="px-3 py-2 border-t border-border/40 bg-muted/10">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {quickPrompts.map((chip) => {
              const Icon =
                chip.id === "hint"
                  ? Lightbulb
                  : chip.id === "analyze-option"
                  ? HelpCircle
                  : BookOpen;
              const iconColor =
                chip.id === "hint"
                  ? "text-amber-500"
                  : chip.id === "analyze-option"
                  ? "text-rose-500"
                  : "text-primary";
              return (
                <Button
                  key={chip.id}
                  variant="outline"
                  size="sm"
                  onClick={() => handleQuickPrompt(chip.prompt)}
                  disabled={loading || (creditsRemaining === 0 && !isUnlimited)}
                  className="h-7 text-[11px] px-2.5 gap-1 shrink-0"
                >
                  <Icon className={`size-3 ${iconColor}`} />
                  <span>{chip.label}</span>
                </Button>
              );
            })}
          </div>
        </div>

        {/* Input Area */}
        <div className="border-t border-border/60 p-3 bg-background space-y-2">
          {rateLimitNotice && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-900 dark:border-amber-800/80 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <Clock className="size-3.5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <span className="leading-snug">{rateLimitNotice}</span>
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-end gap-2"
          >
            <Textarea
              placeholder={
                creditsRemaining === 0 && !isUnlimited
                  ? "Daily AI credits exhausted (20/20). Resets daily at midnight PHT!"
                  : `Ask your tutor anything about Question #${questionNumber}...`
              }
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading || (creditsRemaining === 0 && !isUnlimited)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
              rows={1}
              className="min-h-[42px] max-h-28 resize-none text-xs"
            />
            <Button
              type="submit"
              size="icon"
              disabled={loading || !input.trim() || (creditsRemaining === 0 && !isUnlimited)}
              className="size-[42px] shrink-0"
            >
              <Send className="size-4" />
            </Button>
          </form>
        </div>
      </SheetContent>
    </Sheet>
  );
}
