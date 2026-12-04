/**
 * Subject- & Question-Adaptive AI Study Prompts & Chatbot Quick-Prompts Engine.
 *
 * Ensures non-mathematical subjects (English, Filipino, Literature, AP, HUMSS, EsP,
 * Conceptual Science) receive domain-accurate Socratic prompts and quick-action chips
 * instead of math/formula defaults.
 */

export type SubjectDomainArchetype =
  | "quantitative_math"
  | "natural_science"
  | "language_literature"
  | "social_humanities"
  | "values_esp"
  | "applied_tvl_arts"
  | "general";

export interface PromptTemplateItem {
  id: string;
  category: string;
  label: string;
  template: string;
}

export interface TutorQuickPrompt {
  id: string;
  label: string;
  prompt: string;
}

export interface PromptContextInput {
  subjectSlug?: string;
  subjectName?: string;
  lessonTitle?: string;
  questionText?: string;
}

export function classifySubjectDomain(
  subjectSlug?: string,
  subjectName?: string
): SubjectDomainArchetype {
  const combined = `${subjectSlug ?? ""} ${subjectName ?? ""}`.toLowerCase().trim();
  if (!combined) return "general";

  // 1. Values & Ethics (EsP / Personal Development)
  if (
    /\b(esp|edukasyon sa pagpapakatao|perdev|personal[- ]development)\b/.test(
      combined
    )
  ) {
    return "values_esp";
  }

  // 2. Quantitative & Math / Accountancy / Quantitative Research
  if (
    /\b(math|genmath|calculus|bascalc|precalc|statistics|stats|business-math|fabm|accountancy|business-finance|applied-economics|practical-research-2)\b/.test(
      combined
    ) ||
    combined.includes("-math")
  ) {
    return "quantitative_math";
  }

  // 3. Language & Literature (English, Filipino, Humanities Lit, Journalism, EAPP)
  if (
    /\b(eng|fil|filipino|english|oral[- ]comm|komunikasyon|reading[- ]writing|pagbasa|21st[- ]century[- ]lit|literature|eapp|piling[- ]larang|creative[- ]writing|creative[- ]nonfiction|humanities|malikhaing)\b/.test(
      combined
    ) ||
    /-eng$|-fil$/.test(subjectSlug?.toLowerCase() ?? "")
  ) {
    return "language_literature";
  }

  // 4. Social Sciences & Humanities
  if (
    /\b(ap|araling[- ]panlipunan|ucsp|culture|philosophy|philos|diss|diass|politics|governance|religions|community[- ]engagement|trends[- ]networks|media[- ]info|mil)\b/.test(
      combined
    ) ||
    /-ap$/.test(subjectSlug?.toLowerCase() ?? "")
  ) {
    return "social_humanities";
  }

  // 5. Natural Sciences
  if (
    /\b(sci|science|earth|biology|genbio|chemistry|genchem|physics|genphys|drrr|physical[- ]science)\b/.test(
      combined
    ) ||
    /-sci$/.test(subjectSlug?.toLowerCase() ?? "")
  ) {
    return "natural_science";
  }

  // 6. Applied / TVL / TLE / MAPEH / Arts / Sports / Entrepreneurship / ICT
  if (
    /\b(tle|mapeh|pe|peh|contemporary[- ]arts|empowerment|entrepreneur|entre|arts[- ]design|sports|tvl|cookery|smaw|css|carpentry|agri|tourism|eim|bap|dressmaking|front[- ]office|housekeeping)\b/.test(
      combined
    ) ||
    /-tle$|-mapeh$/.test(subjectSlug?.toLowerCase() ?? "")
  ) {
    return "applied_tvl_arts";
  }

  return "general";
}

export function detectQuestionQuantitativeCues(text?: string): boolean {
  if (!text || !text.trim()) return false;

  // Mathematical notation / TeX / equations
  if (
    /(=|\^|\\frac|\\sqrt|\\sum|\\int|∑|∫|\$[^$]+\$)/.test(text)
  ) {
    return true;
  }

  // Explicit quantitative calculation verbs / accounting / physics quantities
  if (
    /\b(solve for|compute|calculate|evaluate|find the value|simplify|factor|derivative|integral|percentage|ratio|molar|molarity|velocity|acceleration|force|kinetic energy|momentum|balance sheet|debit|credit|interest rate|standard deviation|probability|mean|median|variance|equation)\b/i.test(
      text
    )
  ) {
    return true;
  }

  return false;
}

export function getPromptTemplatesForContext(
  ctx: PromptContextInput
): PromptTemplateItem[] {
  const domain = classifySubjectDomain(ctx.subjectSlug, ctx.subjectName);
  const hasQuantCues = detectQuestionQuantitativeCues(
    `${ctx.lessonTitle ?? ""} ${ctx.questionText ?? ""}`
  );

  if (domain === "language_literature") {
    return [
      {
        id: "passage-breakdown",
        category: "Comprehension",
        label: "Text / Passage Breakdown",
        template:
          "Break down the main idea, tone, and supporting details of [Topic] in clear, structured points.",
      },
      {
        id: "grammar-structure",
        category: "Grammar & Syntax",
        label: "Grammar & Structure Check",
        template:
          "Explain the grammar rules, sentence patterns, and usage conventions behind [Topic] with 3 clear examples.",
      },
      {
        id: "literary-device",
        category: "Analysis",
        label: "Literary Device & Theme Analysis",
        template:
          "Identify key themes, figurative language, or rhetorical choices in [Topic] and explain their effect on readers.",
      },
      {
        id: "vocabulary-context",
        category: "Vocabulary",
        label: "Vocabulary in Context",
        template:
          "Explain the important terms or expressions in [Topic] using context clues and sample sentences.",
      },
      {
        id: "thesis-framing",
        category: "Writing",
        label: "Thesis & Paragraph Framing",
        template:
          "Show me how to organize a clear claim, textual evidence, and explanation paragraph about [Topic].",
      },
      {
        id: "communication-example",
        category: "Communication",
        label: "Real-Life Communication Example",
        template:
          "Give two everyday Filipino school or community communication scenarios that illustrate [Topic].",
      },
      {
        id: "compare-contrast",
        category: "Critical Thinking",
        label: "Compare & Contrast Ideas",
        template:
          "Compare and contrast the key viewpoints or styles found in [Topic] without oversimplifying.",
      },
      {
        id: "socratic-self-check",
        category: "Review",
        label: "Socratic Self-Check",
        template:
          "Ask me 3 comprehension or usage questions about [Topic] one at a time, and coach me on my answers.",
      },
    ];
  }

  if (domain === "social_humanities") {
    return [
      {
        id: "historical-social-context",
        category: "Context",
        label: "Historical / Social Context",
        template:
          "Explain the historical, cultural, or civic conditions that shaped [Topic] and why it matters today.",
      },
      {
        id: "cause-effect",
        category: "Analysis",
        label: "Cause & Effect Breakdown",
        template:
          "Trace the primary causes and short-term vs. long-term consequences of [Topic].",
      },
      {
        id: "argument-counterargument",
        category: "Debate",
        label: "Primary Argument vs. Counterargument",
        template:
          "Summarize the main philosophical, political, or social arguments surrounding [Topic] and strong counterarguments.",
      },
      {
        id: "key-terms-institutions",
        category: "Foundations",
        label: "Key Terms & Institutions",
        template:
          "Define the essential concepts, laws, or institutions tied to [Topic] in student-friendly terms.",
      },
      {
        id: "ph-society-connection",
        category: "Philippine Context",
        label: "Philippine Society Connection",
        template:
          "Connect [Topic] to two concrete issues or civic examples in contemporary Philippine society.",
      },
      {
        id: "concept-comparison",
        category: "Synthesis",
        label: "Concept Comparison",
        template:
          "Distinguish [Topic] from closely related theories or historical events so I avoid common exam mix-ups.",
      },
      {
        id: "socratic-questioning",
        category: "Review",
        label: "Socratic Critical Questioning",
        template:
          "Ask me 3 critical-thinking questions about [Topic] one by one and help me strengthen my reasoning.",
      },
    ];
  }

  if (domain === "values_esp") {
    return [
      {
        id: "ethical-dilemma",
        category: "Ethics",
        label: "Ethical Dilemma Reflection",
        template:
          "Present a realistic high school dilemma related to [Topic] and ask guiding questions to test my moral reasoning.",
      },
      {
        id: "core-principle",
        category: "Virtue Ethics",
        label: "Core Principle & Virtue Mapping",
        template:
          "Explain the human values, dignity principles, or virtues central to [Topic].",
      },
      {
        id: "real-life-decision",
        category: "Decision Making",
        label: "Real-Life Decision Scenario",
        template:
          "Walk me through how responsible decision-making applies to [Topic] at home, school, and community.",
      },
      {
        id: "cause-consequence",
        category: "Accountability",
        label: "Cause & Consequence Analysis",
        template:
          "Analyze how choices around [Topic] affect others and build or weaken personal integrity.",
      },
      {
        id: "self-reflection",
        category: "Reflection",
        label: "Self-Reflection Prompts",
        template:
          "Give me 3 thoughtful reflection questions about [Topic] to help connect this lesson to daily habits.",
      },
      {
        id: "common-misconceptions",
        category: "Clarification",
        label: "Common Misconceptions",
        template:
          "What common misunderstandings do students have about [Topic], and how do I reason through them clearly?",
      },
      {
        id: "summary-takeaways",
        category: "Review",
        label: "Summary & Takeaways",
        template:
          "Give me a 3-point summary of the essential principles in [Topic].",
      },
    ];
  }

  if (domain === "applied_tvl_arts") {
    return [
      {
        id: "procedure-safety",
        category: "Standards",
        label: "Procedure / Safety Checklist",
        template:
          "Outline the proper step-by-step workflow and OSH/safety standards for [Topic].",
      },
      {
        id: "tool-material-selection",
        category: "Equipment",
        label: "Tool & Material Selection",
        template:
          "Explain which tools, ingredients, software, or materials are appropriate for [Topic] and why.",
      },
      {
        id: "technique-critique",
        category: "Craftsmanship",
        label: "Technique Critique",
        template:
          "Describe the quality indicators and best techniques that distinguish strong execution in [Topic].",
      },
      {
        id: "troubleshooting-mistakes",
        category: "Troubleshooting",
        label: "Troubleshooting Common Mistakes",
        template:
          "What are the most frequent errors learners make during [Topic], and how do I diagnose and fix them?",
      },
      {
        id: "output-rubric",
        category: "Assessment",
        label: "Real-World Output Rubric",
        template:
          "Give me a practical performance checklist I can use to self-evaluate my work on [Topic].",
      },
      {
        id: "terminology-guide",
        category: "Terminology",
        label: "Industry / Art Terms Guide",
        template:
          "Explain key TESDA or industry terms used in [Topic] with clear examples.",
      },
      {
        id: "self-check-scenario",
        category: "Review",
        label: "Applied Scenario Quiz",
        template:
          "Give me 3 practical situational questions on [Topic] one at a time and coach me on industry best practices.",
      },
    ];
  }

  if (domain === "natural_science" && !hasQuantCues) {
    return [
      {
        id: "mechanism-breakdown",
        category: "Mechanism",
        label: "Scientific Process / Mechanism Breakdown",
        template:
          "Break down the biological, earth, or physical mechanism behind [Topic] step-by-step.",
      },
      {
        id: "concept-intuition",
        category: "Understanding",
        label: 'Concept Intuition ("Explain Like I\'m 12")',
        template:
          "Explain [Topic] in clear everyday terms using a helpful real-world analogy.",
      },
      {
        id: "evidence-observation",
        category: "Scientific Inquiry",
        label: "Evidence & Observation Link",
        template:
          "What observable evidence or classic experiments support the principles of [Topic]?",
      },
      {
        id: "common-pitfalls",
        category: "Exam Prep",
        label: "Common Pitfall Check",
        template:
          "What misconceptions do students often have about [Topic] on quizzes, and how can I avoid them?",
      },
      {
        id: "real-world-ph",
        category: "Application",
        label: "Philippine Environment Example",
        template:
          "Give two real-world examples of [Topic] in Philippine ecosystems, technology, or disaster preparedness.",
      },
      {
        id: "concept-comparison",
        category: "Synthesis",
        label: "Compare Key Terms",
        template:
          "Compare and contrast the key scientific terms inside [Topic] so I do not mix them up.",
      },
      {
        id: "self-quiz",
        category: "Review",
        label: "Guided Concept Check",
        template:
          "Ask me 3 conceptual questions about [Topic] one at a time and tell me how well my reasoning holds.",
      },
    ];
  }

  if (domain === "quantitative_math" || (domain === "natural_science" && hasQuantCues)) {
    return [
      {
        id: "formula-application",
        category: "Problem Solving",
        label: "Formula Application & Sample Problem",
        template:
          "Show me how to use the formula for [Topic] with a sample practice problem and solution.",
      },
      {
        id: "step-by-step-solution",
        category: "Mechanics",
        label: "Step-by-Step Solution Guide",
        template:
          "Break down the step-by-step procedure for solving problems involving [Topic].",
      },
      {
        id: "concept-intuition",
        category: "Understanding",
        label: 'Concept Intuition ("Explain Like I\'m 12")',
        template:
          "Explain the intuition behind [Topic] before jumping into heavy equations.",
      },
      {
        id: "variable-meaning",
        category: "Notation",
        label: "Variable Meaning Breakdown",
        template:
          "Explain what every variable, symbol, and unit represents in [Topic].",
      },
      {
        id: "common-pitfall-check",
        category: "Exam Prep",
        label: "Common Pitfall Check",
        template:
          "What sign errors, domain restrictions, or calculation mistakes happen most often in [Topic]?",
      },
      {
        id: "real-world-application",
        category: "Application",
        label: "Word Problem Framing",
        template:
          "Show me how to translate a word problem on [Topic] into mathematical setup.",
      },
      {
        id: "self-quiz",
        category: "Testing",
        label: "Practice Check",
        template:
          "Give me 3 practice questions on [Topic] one at a time and check my solution steps.",
      },
    ];
  }

  // General fallback (balanced across non-specialized contexts, zero forced math formula)
  return [
    {
      id: "concept-simplifier",
      category: "Understanding",
      label: "Concept Simplifier",
      template:
        "Explain [Topic] in clear terms as if I am a high school student seeing it for the first time.",
    },
    {
      id: "step-breakdown",
      category: "Structure",
      label: "Key Ideas Breakdown",
      template:
        "Break down the essential ideas and structure of [Topic] into easy steps.",
    },
    {
      id: "real-world-example",
      category: "Application",
      label: "Real-World Example",
      template:
        "Give me two real-life Filipino everyday examples that illustrate [Topic].",
    },
    {
      id: "memory-trick",
      category: "Retention",
      label: "Memory Strategy",
      template:
        "Give me a clear memory aid or comparison chart to remember the core ideas of [Topic].",
    },
    {
      id: "common-mistakes",
      category: "Exam Prep",
      label: "Common Mistakes",
      template:
        "What misconceptions or mistakes do students commonly make on quiz items about [Topic]?",
    },
    {
      id: "self-quiz",
      category: "Testing",
      label: "Socratic Self-Quiz",
      template:
        "Ask me 3 practice questions about [Topic] one at a time and coach me through my answers.",
    },
    {
      id: "summary-takeaways",
      category: "Review",
      label: "Summary & Takeaways",
      template:
        "Give me a concise 3-bullet summary of the main takeaways for [Topic].",
    },
  ];
}

export function getTutorQuickPrompts(ctx: {
  subjectSlug?: string;
  subjectName?: string;
  lessonTitle?: string;
  questionNumber: number;
  questionText?: string;
  userSelectedAnswer?: string;
}): TutorQuickPrompt[] {
  const n = ctx.questionNumber;
  const domain = classifySubjectDomain(ctx.subjectSlug, ctx.subjectName);
  const hasQuantCues = detectQuestionQuantitativeCues(ctx.questionText);

  const prompts: TutorQuickPrompt[] = [
    {
      id: "hint",
      label: `Hint for Q#${n}`,
      prompt: `Can you give me a subtle hint to approach Question #${n}?`,
    },
  ];

  if (ctx.userSelectedAnswer) {
    prompts.push({
      id: "analyze-option",
      label: `Analyze Option ${ctx.userSelectedAnswer}`,
      prompt: `Why might someone pick Option ${ctx.userSelectedAnswer}, and what is the underlying reasoning or misconception?`,
    });
  }

  if (domain === "quantitative_math" || hasQuantCues) {
    prompts.push({
      id: "domain-cue",
      label: "Concept / Formula",
      prompt: `What formula, rule, or step-by-step concept applies to Question #${n}?`,
    });
  } else if (domain === "language_literature") {
    prompts.push({
      id: "domain-cue",
      label: "Grammar / Text Clue",
      prompt: `Which grammar rule, context clue, or textual evidence helps answer Question #${n}?`,
    });
  } else if (domain === "social_humanities") {
    prompts.push({
      id: "domain-cue",
      label: "Context / Cause & Effect",
      prompt: `What historical context, concept, or cause-and-effect relationship explains Question #${n}?`,
    });
  } else if (domain === "values_esp") {
    prompts.push({
      id: "domain-cue",
      label: "Principle / Scenario",
      prompt: `Which core value or ethical principle applies to the situation in Question #${n}?`,
    });
  } else if (domain === "applied_tvl_arts") {
    prompts.push({
      id: "domain-cue",
      label: "Procedure / Standard",
      prompt: `What standard procedure, safety rule, or technique applies to Question #${n}?`,
    });
  } else if (domain === "natural_science") {
    prompts.push({
      id: "domain-cue",
      label: "Concept / Mechanism",
      prompt: `What scientific concept or natural process explains Question #${n}?`,
    });
  } else {
    prompts.push({
      id: "domain-cue",
      label: "Key Concept",
      prompt: `What core concept or reasoning helps answer Question #${n}?`,
    });
  }

  return prompts;
}

export function getTutorGreeting(ctx: {
  subjectSlug?: string;
  subjectName?: string;
  lessonTitle: string;
  persona: "socratic" | "detailed" | "exam-prep";
  language: string;
  questionNumber?: number;
  questionText?: string;
}): string {
  const n = ctx.questionNumber ?? 1;
  const domain = classifySubjectDomain(ctx.subjectSlug, ctx.subjectName);
  const isQuantitative =
    domain === "quantitative_math" ||
    detectQuestionQuantitativeCues(ctx.questionText);
  const lang = ctx.language.toLowerCase();
  const isTaglishOrFilipino =
    lang.includes("taglish") || lang.includes("filipino");

  if (ctx.persona === "detailed") {
    if (isQuantitative) {
      return isTaglishOrFilipino
        ? `Kumusta! Ako ang iyong AI Comprehensive Tutor para sa **Tanong #${n}** (${ctx.lessonTitle}). Handa akong magbigay ng detalyadong step-by-step concept at formula breakdown para sa tanong na ito!`
        : `Hello! I am your AI Comprehensive Tutor for **Question #${n}** (${ctx.lessonTitle}). I'm here to provide a clear step-by-step concept and formula breakdown behind this question.`;
    }
    return isTaglishOrFilipino
      ? `Kumusta! Ako ang iyong AI Comprehensive Tutor para sa **Tanong #${n}** (${ctx.lessonTitle}). Handa akong magbigay ng malinaw na breakdown ng mga konsepto, konteksto, at paliwanag para sa tanong na ito!`
      : `Hello! I am your AI Comprehensive Tutor for **Question #${n}** (${ctx.lessonTitle}). I'm here to provide a clear breakdown of the concepts, context, and reasoning behind this specific question.`;
  }

  if (ctx.persona === "exam-prep") {
    return isTaglishOrFilipino
      ? `Kumusta! Ako ang iyong AI Exam Reviewer para sa **Tanong #${n}**. Pag-aralan natin ang option elimination tactics at exam pointers para sa item na ito!`
      : `Hello! I am your AI Exam Reviewer for **Question #${n}**. Let's examine option elimination tactics and key pointers for this specific item.`;
  }

  if (isQuantitative) {
    return isTaglishOrFilipino
      ? `Kumusta! Ako ang iyong AI Socratic Tutor para sa **Tanong #${n}**. Paano kita matutulungang masuri ito nang hindi agad ibinibigay ang sagot? Ano ang unang napapansin mo sa ibinigay na sitwasyon o given?`
      : `Hello! I am your AI Socratic Tutor for **Question #${n}**. How can I guide you through analyzing this problem without revealing the answer? What is your initial thought on the given conditions?`;
  }

  return isTaglishOrFilipino
    ? `Kumusta! Ako ang iyong AI Socratic Tutor para sa **Tanong #${n}**. Paano kita matutulungang suriin ang tanong na ito nang hindi agad ibinibigay ang sagot? Aling clue o ideya sa tanong ang pinaka-kapansin-pansin para sa iyo?`
    : `Hello! I am your AI Socratic Tutor for **Question #${n}**. How can I guide you through analyzing this question without giving away the answer? Which clue or key idea stands out to you first?`;
}

export function getTopicPlaceholderForDomain(
  subjectSlug?: string,
  subjectName?: string
): string {
  const domain = classifySubjectDomain(subjectSlug, subjectName);
  switch (domain) {
    case "language_literature":
      return "e.g. Active & Passive Voice, Cohesive Devices, Literary Analysis...";
    case "social_humanities":
      return "e.g. Philippine Constitution, Demand & Supply, Cultural Relativism...";
    case "values_esp":
      return "e.g. Kabutihang Panlahat, Moral Reasoning, Respect for Dignity...";
    case "applied_tvl_arts":
      return "e.g. Kitchen Sanitation, Workplace Safety, Elements of Art...";
    case "natural_science":
      return "e.g. Plate Tectonics, Cell Mitosis, Chemical Bonding...";
    case "quantitative_math":
      return "e.g. Rational Functions, Conic Sections, Standard Deviation...";
    default:
      return "e.g. Key Lesson Concept, Main Idea, or Practice Topic...";
  }
}
