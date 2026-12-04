import {
  SchemaEducationalOrganization,
  SchemaWebSite,
  SchemaFAQPage,
  SchemaCourse,
  SchemaBreadcrumbList,
} from "../types";
import { getSiteUrl, getCanonicalUrl } from "./siteConfig";

/**
 * Builds Schema.org EducationalOrganization structured data.
 */
export function buildOrganizationSchema(): SchemaEducationalOrganization {
  const siteUrl = getSiteUrl();

  return {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    "@id": `${siteUrl}/#organization`,
    name: "HighSchool Tutor",
    url: siteUrl,
    logo: `${siteUrl}/logo/highschool-tutor-logo-favicon-squared.png`,
    description:
      "Philippine DepEd K-12 MATATAG classroom study companion providing structured lessons, 24 practice quizzes per lesson, and Socratic AI tutoring for Junior and Senior High School students.",
    sameAs: [
      "https://facebook.com/highschooltutor",
      "https://twitter.com/highschooltutor",
    ],
    address: {
      "@type": "PostalAddress",
      addressCountry: "PH",
    },
  };
}

/**
 * Builds Schema.org WebSite structured data with SearchAction query input.
 */
export function buildWebSiteSchema(): SchemaWebSite {
  const siteUrl = getSiteUrl();

  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${siteUrl}/#website`,
    name: "HighSchool Tutor",
    url: siteUrl,
    publisher: {
      "@id": `${siteUrl}/#organization`,
    },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${siteUrl}/tracks?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
    inLanguage: ["en-PH", "fil-PH"],
  };
}

export const DEFAULT_FAQ_ITEMS = [
  {
    question: "What is HighSchool Tutor?",
    answer:
      "HighSchool Tutor is an AI-powered study companion designed for Philippine Junior and Senior High School students (Grades 7 to 12). It covers 107 DepEd subjects with 100% DepEd MELCs-tailored lesson modules, Study/Exam quizzes, and real-time Socratic AI guidance.",
  },
  {
    question: "Is HighSchool Tutor aligned with the DepEd MELCs and MATATAG curriculum?",
    answer:
      "Yes. All lesson outlines, study guides, and quiz banks align with official DepEd Most Essential Learning Competencies (MELCs) and DepEd Order No. 015, s. 2026 Written-Work & Exam readiness benchmarks.",
  },
  {
    question: "What devices can I use HighSchool Tutor on?",
    answer:
      "You can use HighSchool Tutor on any smartphone, tablet, laptop, or desktop computer with an internet connection. The app is fully responsive and optimized for mobile web browsers.",
  },
  {
    question: "How does the Socratic AI tutor help me learn?",
    answer:
      "Instead of giving away answers directly, our Google Gemini AI tutor uses the Socratic method. It asks guiding questions, highlights foundational concepts, explains 'Bakit Mali Ito?' (Why is this wrong?), and translates explanations into your preferred dialect (English, Filipino, Taglish, Cebuano, Ilocano).",
  },
  {
    question: "Does using HighSchool Tutor violate school academic integrity rules?",
    answer:
      "HighSchool Tutor is designed strictly for study, concept mastery, and exam preparation. Using it to practice and test your understanding is encouraged. However, students should never copy AI-generated text for submission in graded classroom assignments.",
  },
  {
    question: "How does the DepEd Written-Work & Exam Readiness Estimator work?",
    answer:
      "Quiz scores are shown alongside an estimated DepEd Order No. 015, s. 2026 Written-Work readiness benchmark (both raw percentage and estimated DepEd equivalent) to help students gauge exam readiness.",
  },
];

/**
 * Builds Schema.org FAQPage structured data for /how-it-works.
 */
export function buildFAQPageSchema(
  faqs?: Array<{ question: string; answer: string }>
): SchemaFAQPage {
  const siteUrl = getSiteUrl();
  const items = faqs && faqs.length > 0 ? faqs : DEFAULT_FAQ_ITEMS;

  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${siteUrl}/how-it-works#faq`,
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

/**
 * Builds Schema.org Course and credential structured data for an academic track.
 */
export function buildCourseSchema(track: {
  id: string;
  name: string;
  overview: string;
  grades: string;
}): SchemaCourse {
  const siteUrl = getSiteUrl();
  const trackUrl = getCanonicalUrl(`/tracks/${track.id}`);
  const isJuniorHigh =
    track.id === "junior-high-core" ||
    track.grades.toLowerCase().includes("junior") ||
    track.grades.includes("7");

  const educationalLevel = isJuniorHigh
    ? "Junior High School (Grades 7-10)"
    : "Senior High School (Grades 11-12)";

  const credential = isJuniorHigh
    ? "DepEd MATATAG Junior High School Certificate of Completion"
    : `DepEd MATATAG Senior High School ${track.name} Certification`;

  return {
    "@context": "https://schema.org",
    "@type": "Course",
    "@id": `${trackUrl}#course`,
    name: track.name,
    description: track.overview,
    provider: {
      "@type": "EducationalOrganization",
      name: "HighSchool Tutor",
      url: siteUrl,
    },
    educationalLevel,
    educationalCredentialAwarded: credential,
    hasCourseInstance: {
      "@type": "CourseInstance",
      courseMode: "online",
      inLanguage: ["en-PH", "fil-PH"],
    },
  };
}

/**
 * Builds Schema.org BreadcrumbList structured data for hierarchical navigation trails.
 */
export function buildBreadcrumbSchema(
  items: Array<{ name: string; path: string }>
): SchemaBreadcrumbList {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: getCanonicalUrl(item.path),
    })),
  };
}


import type { SubjectScopeDefinition } from "@/features/curriculum/types/subjectScope.types";

/**
 * Builds Schema.org Course structured data for an individual subject scope page.
 */
export function buildSubjectCourseSchema(subject: SubjectScopeDefinition): SchemaCourse {
  const siteUrl = getSiteUrl();
  const subjectUrl = getCanonicalUrl(`/subjects/${subject.slug}`);

  return {
    "@context": "https://schema.org",
    "@type": "Course",
    "@id": `${subjectUrl}#course`,
    name: `${subject.name} (${subject.grade})`,
    description: subject.description,
    courseCode: subject.code,
    timeRequired: subject.timeAllotment,
    provider: {
      "@type": "EducationalOrganization",
      name: "HighSchool Tutor",
      url: siteUrl,
    },
    educationalLevel: `${subject.level} - ${subject.grade}`,
    educationalCredentialAwarded: `DepEd MATATAG ${subject.name} Mastery`,
    hasCourseInstance: {
      "@type": "CourseInstance",
      courseMode: "online",
      inLanguage: ["en-PH", "fil-PH"],
    },
    about: [subject.track, subject.strand, "DepEd Order No. 015, s. 2026", "MATATAG Curriculum"],
  };
}

/**
 * Builds Schema.org BreadcrumbList structured data for an individual subject scope page.
 */
export function buildSubjectBreadcrumbSchema(subject: SubjectScopeDefinition): SchemaBreadcrumbList {
  return buildBreadcrumbSchema([
    { name: "Home", path: "/" },
    { name: "Curriculum Subjects", path: "/subjects" },
    { name: `${subject.name} (${subject.grade})`, path: `/subjects/${subject.slug}` },
  ]);
}
