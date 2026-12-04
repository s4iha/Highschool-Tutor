import React from "react";
import {
  BookOpenCheck,
  FlaskConical,
  Briefcase,
  Compass,
  GraduationCap,
  Layers,
  Wrench,
  Palette,
  Trophy,
} from "lucide-react";
import {
  CANONICAL_SUBJECTS,
  JHS_SUBJECTS,
  buildJhsSlug,
} from "@/features/curriculum/utils/curriculum-data";
import { getMelcsForSubject } from "@/features/curriculum/utils/melcs-registry";

export interface TrackData {
  id: string;
  name: string;
  badge: string;
  headline: string;
  overview: string;
  grades: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  accent: string;
  pill: string;
  subjectsCount: string;
  learningGoals: string[];
  featuredSubjects: {
    slug?: string;
    code: string;
    title: string;
    description: string;
    modules: number;
  }[];
  careerPathways: string[];
  aiTutorCapabilities: string[];
}

export const TRACKS_DATA: Record<string, TrackData> = {
  "junior-high-core": {
    id: "junior-high-core",
    name: "Junior High School Core",
    badge: "Grades 7 to 10 Curriculum",
    headline: "Foundational K-12 Mastery with DepEd MATATAG Competencies",
    overview:
      "The Junior High School Core curriculum strengthens critical thinking, literacy, scientific inquiry, and civic awareness across Grades 7 through 10. Every subject is grounded in official DepEd Most Essential Learning Competencies (MELCs), structured into modular lessons and adaptive practice quizzes with Socratic AI explanations.",
    grades: "Grades 7, 8, 9, and 10",
    icon: BookOpenCheck,
    color: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
    accent: "text-blue-600 dark:text-blue-400",
    pill: "bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300",
    subjectsCount: "8 Core (128 Quarter Offerings)",
    learningGoals: [
      "Master essential mathematical operations, linear equations, geometry, and introductory statistics.",
      "Develop scientific inquiry skills in living things, matter, earth and space, and forces and motion.",
      "Build deep English & Filipino language comprehension, composition, and communicative competence.",
      "Gain deep appreciation of Philippine history, world history, Asian studies, and economics in Araling Panlipunan.",
      "Cultivate holistic health, artistic expression, physical wellness, and ethical living through MAPEH & EsP.",
    ],
    featuredSubjects: [
      {
        code: "MATH-710",
        slug: "g7-q1-math",
        title: "Mathematics 7–10",
        description: "From rational numbers and algebraic expressions to quadratic equations, trigonometry, and probability.",
        modules: 8,
      },
      {
        code: "SCI-710",
        slug: "g7-q1-sci",
        title: "Integrated Science 7–10",
        description: "Hands-on biological systems, chemical reactions, thermodynamics, earth cycles, and astronomy.",
        modules: 8,
      },
      {
        code: "ENG-710",
        slug: "g7-q1-eng",
        title: "English Language & Literature",
        description: "Grammar conventions, critical reading, informative/persuasive writing, and world literature.",
        modules: 8,
      },
      {
        code: "FIL-710",
        slug: "g7-q1-fil",
        title: "Filipino at Panitikang Pilipino",
        description: "Ibong Adarna, Florante at Laura, Noli Me Tangere, El Filibusterismo, at balarila.",
        modules: 8,
      },
      {
        code: "AP-710",
        slug: "g7-q1-ap",
        title: "Araling Panlipunan",
        description: "Heograpiya ng Daigdig, Kasaysayan ng Asya, Kasaysayan ng Pilipinas, at Ekonomiks.",
        modules: 8,
      },
      {
        code: "TLE-710",
        slug: "g7-q1-tle",
        title: "Technology & Livelihood Education",
        description: "Information & communications technology, home economics, agri-fishery arts, and industrial arts.",
        modules: 8,
      },
    ],
    careerPathways: [
      "Smooth transition into Senior High School specialized academic strands (STEM, ABM, HUMSS)",
      "Technical-Vocational-Livelihood (TVL) certification pathways",
      "National Career Assessment Examination (NCAE) readiness",
      "Competency in foundational digital literacy and STEM fundamentals",
    ],
    aiTutorCapabilities: [
      "Step-by-step math problem breakdowns without revealing answers directly",
      "Interactive Socratic probing for science hypotheses and natural phenomena",
      "Taglish and regional dialect explanations (Filipino, Cebuano, Ilocano) for complex concepts",
      "Instant grammar and sentence structure feedback for essays",
    ],
  },
  "stem-strand": {
    id: "stem-strand",
    name: "STEM Academic Strand",
    badge: "Grades 11 & 12 Academic Track",
    headline: "Rigorous Science, Technology, Engineering & Advanced Mathematics",
    overview:
      "The STEM strand prepares students for university programs in engineering, health sciences, computing, physics, chemistry, and biotechnology. HighSchool Tutor features deep problem-solving frameworks, mathematical proofs, laboratory theory, and real-time AI mathematical assistance.",
    grades: "Grades 11 and 12",
    icon: FlaskConical,
    color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
    accent: "text-emerald-600 dark:text-emerald-400",
    pill: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300",
    subjectsCount: "11 Specialized Subjects",
    learningGoals: [
      "Master analytic geometry, conic sections, trigonometric functions, and mathematical induction in Pre-Calculus.",
      "Understand differential and integral calculus concepts, limit theorems, and optimization in Basic Calculus.",
      "Examine cellular mechanics, metabolic pathways, heredity, evolutionary biology, and ecological systems in Biology.",
      "Master chemical kinetics, equilibrium, stoichiometry, thermodynamics, and organic compounds in Chemistry.",
      "Apply Newtonian mechanics, electromagnetism, wave optics, and modern atomic physics in General Physics.",
    ],
    featuredSubjects: [
      {
        code: "STEM-PCALC",
        slug: "g11-s1-precalc",
        title: "Pre-Calculus",
        description: "Conic sections, systems of nonlinear equations, series & sequences, and circular functions.",
        modules: 8,
      },
      {
        code: "STEM-BCALC",
        slug: "g11-s2-bascalc",
        title: "Basic Calculus",
        description: "Limits and continuity, derivatives, related rates, optimization, and Riemann sums integration.",
        modules: 8,
      },
      {
        code: "STEM-BIO12",
        slug: "g12-s1-bio1",
        title: "General Biology 1 & 2",
        description: "Cell biology, bioenergetics, genetics, organismal physiology, and systematics.",
        modules: 8,
      },
      {
        code: "STEM-CHEM12",
        slug: "g11-s2-chem1",
        title: "General Chemistry 1 & 2",
        description: "Atomic structure, intermolecular forces, chemical thermodynamics, and electrochemistry.",
        modules: 8,
      },
      {
        code: "STEM-PHYS12",
        slug: "g12-s1-phys1",
        title: "General Physics 1 & 2",
        description: "Vectors, rotational kinematics, fluid mechanics, thermodynamics, and electric circuits.",
        modules: 8,
      },
      {
        code: "STEM-RES",
        slug: "g12-s1-pracres2",
        title: "Research Capstone & Inquiries",
        description: "Quantitative scientific methodology, data modeling, statistical hypothesis testing, and reporting.",
        modules: 8,
      },
    ],
    careerPathways: [
      "Civil, Mechanical, Electrical, Chemical, Computer, and Electronics Engineering",
      "Medicine, Nursing, Pharmacy, Medical Technology, and Allied Health Sciences",
      "Computer Science, Artificial Intelligence, Software Engineering, and Cyber Security",
      "Physics, Pure Mathematics, Biotechnology, and Materials Science",
    ],
    aiTutorCapabilities: [
      "KaTeX mathematical formula rendering and step-by-step calculus derivation hints",
      "Chemical equation balancing and reaction mechanism guidance",
      "Physics free-body diagrams and kinematic vector equation breakdowns",
      "Diagnostic practice drills for UPCAT, DOST-SEI, and collegiate entrance exams",
    ],
  },
  "abm-strand": {
    id: "abm-strand",
    name: "ABM Academic Strand",
    badge: "Grades 11 & 12 Academic Track",
    headline: "Accountancy, Business & Management for Future Executives and Entrepreneurs",
    overview:
      "The ABM strand focuses on the fundamental concepts of financial management, business enterprise operations, accounting cycles, and modern marketing. Students learn how to analyze financial statements, assess economic markets, and develop viable Philippine business models.",
    grades: "Grades 11 and 12",
    icon: Briefcase,
    color: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
    accent: "text-amber-600 dark:text-amber-400",
    pill: "bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300",
    subjectsCount: "9 Specialized Subjects",
    learningGoals: [
      "Master the accounting equation, journalizing, ledger posting, and preparation of trial balances.",
      "Calculate interest rates, annuities, loan amortization, depreciation, and payroll in Business Mathematics.",
      "Understand organizational theories, leadership styles, corporate planning, and human resource management.",
      "Conduct market research, target audience segmentation, pricing strategy, and promotional campaigns.",
      "Analyze Philippine macroeconomics, supply and demand dynamics, inflation, and fiscal policies.",
    ],
    featuredSubjects: [
      {
        code: "ABM-BMATH",
        slug: "g11-s1-busmath",
        title: "Business Mathematics",
        description: "Fractions, decimals, percentages, mark-up/mark-down, break-even analysis, and financial ratios.",
        modules: 8,
      },
      {
        code: "ABM-FABM1",
        slug: "g11-s2-fabm1",
        title: "Fundamentals of ABM 1",
        description: "Introduction to accounting, rules of debit & credit, and the complete accounting cycle of a service business.",
        modules: 8,
      },
      {
        code: "ABM-FABM2",
        slug: "g12-s1-fabm2",
        title: "Fundamentals of ABM 2",
        description: "Accounting for merchandising and manufacturing firms, financial statement analysis, and cash flows.",
        modules: 8,
      },
      {
        code: "ABM-ORGMGT",
        slug: "g11-s1-orgman",
        title: "Organization and Management",
        description: "Management theories, corporate structures, planning matrices, and strategic decision making.",
        modules: 8,
      },
      {
        code: "ABM-MKTG",
        slug: "g11-s2-prinmkt",
        title: "Principles of Marketing",
        description: "The 4 Ps of marketing, digital branding, consumer behavior, and sales strategies in the Philippines.",
        modules: 8,
      },
      {
        code: "ABM-ECON",
        slug: "g12-s2-abmeco",
        title: "Applied Economics",
        description: "Economic indicators, market structures, labor challenges, and socioeconomic development strategies.",
        modules: 8,
      },
    ],
    careerPathways: [
      "Certified Public Accountant (CPA) and Corporate Auditing",
      "Banking, Investment Banking, Wealth Management, and Financial Analysis",
      "Business Administration, Entrepreneurship, and Start-up Leadership",
      "Corporate Marketing, Brand Management, and E-commerce Strategy",
    ],
    aiTutorCapabilities: [
      "Automated balance sheet verification and trial balance reconciliation explanations",
      "Break-even point and markup/margin formula walk-throughs",
      "Real-world business case study evaluations with Socratic questions",
      "Taglish explanations of complex Philippine taxation and financial terms",
    ],
  },
  "humss-strand": {
    id: "humss-strand",
    name: "HUMSS Academic Strand",
    badge: "Grades 11 & 12 Academic Track",
    headline: "Humanities and Social Sciences for Community Leaders and Communicators",
    overview:
      "The HUMSS strand is designed for learners interested in understanding human behavior, societal structures, governance, culture, and creative expression. It sharpens research rigor, rhetoric, public communication, and legal literacy.",
    grades: "Grades 11 and 12",
    icon: Compass,
    color: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
    accent: "text-purple-600 dark:text-purple-400",
    pill: "bg-purple-100 text-purple-700 dark:bg-purple-900/60 dark:text-purple-300",
    subjectsCount: "9 Specialized Subjects",
    learningGoals: [
      "Understand the Philippine Constitution, executive-legislative-judicial branches, and local governance.",
      "Analyze classical and contemporary social science theories (anthropology, sociology, political science).",
      "Develop high-caliber creative writing techniques in poetry, drama, fiction, and creative non-fiction.",
      "Examine major world religions, spiritual philosophies, and their cultural impact on human history.",
      "Assess emerging global trends, networking societies, climate justice, and democratic institutions.",
    ],
    featuredSubjects: [
      {
        code: "HUMSS-PPG",
        slug: "g12-s1-polgov",
        title: "Philippine Politics and Governance",
        description: "Historical foundations, constitutional rights, political parties, election laws, and decentralization.",
        modules: 8,
      },
      {
        code: "HUMSS-DISS",
        slug: "g11-s1-diss",
        title: "Disciplines & Ideas in the Social Sciences",
        description: "Psychoanalysis, rational choice, structural-functionalism, Marxism, and feminist theory.",
        modules: 8,
      },
      {
        code: "HUMSS-CW",
        slug: "g11-s1-creatwrite",
        title: "Creative Writing",
        description: "Sensory imagery, poetic forms, narrative arcs, characterization, and dramatic dialogue.",
        modules: 8,
      },
      {
        code: "HUMSS-REL",
        slug: "g11-s2-worldrel",
        title: "Introduction to World Religions",
        description: "Judaism, Christianity, Islam, Hinduism, Theravada & Mahayana Buddhism, Taoism, and Shinto.",
        modules: 8,
      },
      {
        code: "HUMSS-CESC",
        slug: "g12-s2-commeng",
        title: "Community Engagement & Citizenship",
        description: "Solidarity, participatory governance, civil society organizations, and community development.",
        modules: 8,
      },
      {
        code: "HUMSS-TRENDS",
        slug: "g12-s2-trends21",
        title: "Trends, Networks & Critical Thinking",
        description: "Neural networks, megatrends, planetary networks, digital democracy, and systemic analysis.",
        modules: 8,
      },
    ],
    careerPathways: [
      "Law, Pre-Law Programs, Public Policy, and Foreign Service",
      "Journalism, Mass Communication, Broadcasting, and Digital Media",
      "Psychology, Sociology, Social Work, and Counseling",
      "Education, Academia, Historical Research, and Linguistics",
    ],
    aiTutorCapabilities: [
      "Debate and argumentation critiques with counter-perspective probing",
      "Philippine Supreme Court landmark jurisprudence context summaries",
      "Creative writing feedback analyzing tone, imagery, and meter",
      "Critical discourse analysis guided by Socratic philosophical prompts",
    ],
  },
  "shs-core": {
    id: "shs-core",
    name: "Senior High Core Subjects",
    badge: "Grades 11 & 12 General Core",
    headline: "Mandatory DepEd Foundational Knowledge Across All Senior High Tracks",
    overview:
      "Regardless of strand (STEM, ABM, HUMSS, GAS, or TVL), all Filipino senior high students complete 15 compulsory Core Subjects mandated by the Department of Education. HighSchool Tutor ensures complete mastery of communication, mathematics, science, literature, and philosophy.",
    grades: "Grades 11 and 12 (All Strands)",
    icon: GraduationCap,
    color: "bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/20",
    accent: "text-teal-600 dark:text-teal-400",
    pill: "bg-teal-100 text-teal-700 dark:bg-teal-900/60 dark:text-teal-300",
    subjectsCount: "15 DepEd Core Subjects",
    learningGoals: [
      "Deliver persuasive oral presentations and understand speech communication contexts in Oral Communication.",
      "Write professional and academic texts, critiques, and literature reviews in Reading and Writing.",
      "Conduct rigorous Filipino linguistic research in Komunikasyon at Pananaliksik sa Wika at Kulturang Pilipino.",
      "Apply functions, rational equations, exponential models, and annuities in General Mathematics.",
      "Analyze normal distributions, sampling distributions, and hypothesis tests in Statistics and Probability.",
    ],
    featuredSubjects: [
      {
        code: "CORE-ORALCOM",
        slug: "g11-s1-oralcomm",
        title: "Oral Communication in Context",
        description: "Communication models, intercultural communication, speech acts, and public speaking techniques.",
        modules: 8,
      },
      {
        code: "CORE-READWRIT",
        slug: "g11-s2-readwrite",
        title: "Reading and Writing Skills",
        description: "Text patterns, critical reading as reasoning, discourse evaluation, and purposeful writing.",
        modules: 8,
      },
      {
        code: "CORE-GENMATH",
        slug: "g11-s1-genmath",
        title: "General Mathematics",
        description: "Functions, inverse/rational/logarithmic equations, simple and compound interest, and business logic.",
        modules: 8,
      },
      {
        code: "CORE-STATPROB",
        slug: "g11-s2-statprob",
        title: "Statistics and Probability",
        description: "Random variables, normal curve, estimation of parameters, hypothesis testing, and correlation.",
        modules: 8,
      },
      {
        code: "CORE-EARTHSCI",
        slug: "g11-s1-earthlife",
        title: "Earth and Life Science",
        description: "Origin of universe, plate tectonics, mineral resources, bioenergetics, and ecosystem dynamics.",
        modules: 8,
      },
      {
        code: "CORE-PHILOSOPHY",
        slug: "g11-s1-philosophy",
        title: "Introduction to Philosophy",
        description: "Methods of philosophizing, human freedom, intersubjectivity, and the meaning of life.",
        modules: 8,
      },
    ],
    careerPathways: [
      "College Admission Test (CAT / UPCAT / USTET / DLSU-CET) comprehensive readiness",
      "Workplace communication and collaborative team leadership",
      "Empirical research, data literacy, and academic writing across all disciplines",
      "Civic responsibility, cultural pride, and ethical decision-making",
    ],
    aiTutorCapabilities: [
      "Socratic cross-examination for philosophy and ethics discussions",
      "Interactive formula walk-throughs for statistics and probability z-scores and t-tests",
      "Bilingual Filipino/English literary and rhetoric tutoring",
      "Practice quizzes with DepEd DO 015 s. 2026 Written-Work readiness benchmarking",
    ],
  },
  "gas-strand": {
    id: "gas-strand",
    name: "General Academic Strand (GAS)",
    badge: "Grades 11 & 12 Academic Strand",
    headline: "Flexible, Multi-Disciplinary Excellence for Diverse College Pathways",
    overview:
      "The General Academic Strand (GAS) provides senior high students with an adaptable, well-rounded academic foundation. Designed for learners pursuing diverse college degrees, GAS integrates social sciences, management principles, applied economics, and advanced research to develop versatile, critical thinkers.",
    grades: "Grades 11 and 12",
    icon: Layers,
    color: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20",
    accent: "text-indigo-600 dark:text-indigo-400",
    pill: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300",
    subjectsCount: "7 Specialized Subjects",
    learningGoals: [
      "Master interdisciplinary competencies bridging humanities, basic sciences, and applied business.",
      "Conduct rigorous academic investigations through Practical Research 1 (Qualitative) and 2 (Quantitative).",
      "Understand foundational organizational management, workplace leadership, and business economics.",
      "Formulate community disaster preparedness and environmental risk reduction plans.",
      "Cultivate persuasive written and oral discourse in English and Filipino.",
    ],
    featuredSubjects: [
      {
        code: "GAS-APECON",
        slug: "g12-s1-gasecon",
        title: "Applied Economics",
        description: "Market equilibrium, consumer behavior, industry competitiveness, and national socioeconomic issues.",
        modules: 8,
      },
      {
        code: "GAS-ORGMGT",
        slug: "g11-s1-orgman",
        title: "Organization and Management",
        description: "Management theories, strategic planning, staffing, leadership motivation, and organizational control.",
        modules: 8,
      },
      {
        code: "GAS-DRRR",
        slug: "g11-s2-gasdrrr",
        title: "Disaster Readiness and Risk Reduction",
        description: "Geological hazards, hydro-meteorological risks, fire safety, and school/community disaster mitigation.",
        modules: 8,
      },
      {
        code: "GAS-HUM1",
        slug: "g11-s1-gashum1",
        title: "Humanities & Social Sciences 1",
        description: "Introduction to sociology, human rights, civic participation, and social movements.",
        modules: 8,
      },
      {
        code: "GAS-TRENDS",
        slug: "g12-s2-trends21",
        title: "Trends, Networks & Critical Thinking",
        description: "Global trends, strategic decision making, neural connections, and technology impacts.",
        modules: 8,
      },
      {
        code: "GAS-3IS",
        slug: "g12-s2-3is",
        title: "Inquiries, Investigations & Immersion",
        description: "Culminating research defense, data synthesis, and scholarly research presentation.",
        modules: 8,
      },
    ],
    careerPathways: [
      "College Admission Tests (UPCAT, USTET, DCAT, ACET) readiness across multiple tracks",
      "Degrees in Education, Communication Arts, Psychology, and Public Administration",
      "Careers in Media, Public Relations, Corporate Communications, and Human Resources",
      "Flexible transition to specialized college degrees in Social Sciences or Business",
    ],
    aiTutorCapabilities: [
      "Cross-disciplinary Socratic tutoring synthesizing science, social science, and economics",
      "Research methodology and thesis writing guidance for Practical Research 1 & 2",
      "DepEd DO 015 s. 2026 Written-Work readiness drills and feedback",
      "Bilingual instruction in Taglish and English with Socratic step-by-step reasoning",
    ],
  },
  "tvl-track": {
    id: "tvl-track",
    name: "Technical-Vocational-Livelihood (TVL) Track",
    badge: "Grades 11 & 12 Technical Track",
    headline: "Industry-Ready Technical Competencies across AFA, IA, HE & ICT with TESDA NC Alignment",
    overview:
      "The Technical-Vocational-Livelihood (TVL) Track equips senior high school students with practical, job-ready skills aligned with TESDA National Certificate (NC) standards. Spanning Information and Communications Technology (ICT), Home Economics (HE), Agri-Fishery Arts (AFA), and Industrial Arts (IA), TVL blends hands-on skill training with DepEd core academic mastery.",
    grades: "Grades 11 and 12",
    icon: Wrench,
    color: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",
    accent: "text-rose-600 dark:text-rose-400",
    pill: "bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-300",
    subjectsCount: "12 Core Specializations",
    learningGoals: [
      "Master core competencies aligned with TESDA National Certificate (NC II / NC III) requirements across AFA, IA, HE, and ICT.",
      "Implement stringent workplace safety, hazard identification, and Occupational Health and Safety (OHS) standards.",
      "Learn fundamental computer hardware diagnostics, operating system installation, and network setup.",
      "Apply crop production, organic farming methods, and agricultural resource sustainability.",
      "Acquire entrepreneurial bookkeeping, cost estimation, and small business operational techniques.",
      "Execute culminating work immersion projects and industry portfolio assessments.",
    ],
    featuredSubjects: [
      {
        code: "TVL-CSS",
        slug: "g11-s1-tvl-css1",
        title: "Computer Systems Servicing (CSS NC II)",
        description: "PC assembly, OS installation, network cabling, client configuration, and server maintenance in ICT.",
        modules: 8,
      },
      {
        code: "TVL-COOKERY",
        slug: "g11-s1-tvl-cook1",
        title: "Commercial Cookery & Food Preparation (HE)",
        description: "Culinary terminology, kitchen mise-en-place, knife skills, food safety, and nutritional plating in Home Economics.",
        modules: 8,
      },
      {
        code: "TVL-EIM",
        slug: "g12-s1-tvl-eim",
        title: "Electrical Installation & Maintenance (EIM NC II)",
        description: "Circuit schematics, conduit bending, residential wiring, breaker panels, and safety protocols in Industrial Arts.",
        modules: 8,
      },
      {
        code: "TVL-AGRI",
        slug: "g11-s1-tvl-agri1",
        title: "Agricultural Crop Production (AFA NC II)",
        description: "Land preparation, seedling management, organic farming, pest control, and harvest handling in Agri-Fishery Arts.",
        modules: 8,
      },
      {
        code: "TVL-BREADPASTRY",
        slug: "g11-s2-tvl-bread",
        title: "Bread and Pastry Production (HE)",
        description: "Baking science, yeast doughs, pastry creams, cakes, and bakery merchandising in Home Economics.",
        modules: 8,
      },
      {
        code: "TVL-WORKIMM",
        slug: "g12-s2-tvl-imm",
        title: "Work Immersion & Culminating Portfolio",
        description: "Industry internship simulations, work ethics, resume building, and mock technical certification interviews.",
        modules: 8,
      },
    ],
    careerPathways: [
      "Immediate employment in IT technical support, hospitality, commercial cookery, and electrical contracting",
      "Agri-crop production, modern greenhouse management, aquaculture, and agribusiness entrepreneurship",
      "TESDA National Certificate assessments (NC II / NC III) for domestic and overseas opportunities",
      "Micro-enterprise startup ownership (cafés, computer repair shops, electrical services)",
      "Ladderized bachelor degree programs in Information Technology, Hotel Management, Agriculture, and Industrial Technology",
    ],
    aiTutorCapabilities: [
      "Step-by-step diagnostic and troubleshooting walk-throughs for technical hardware and wiring",
      "Interactive Socratic drills on safety standards, measurements, and unit conversions",
      "Recipe scaling, food cost percentages, and financial formula calculations",
      "DepEd DO 015 s. 2026 Written-Work readiness drills in 10 Philippine dialects",
    ],
  },
  "arts-design-track": {
    id: "arts-design-track",
    name: "Arts and Design Track",
    badge: "Grades 11 & 12 Arts Track",
    headline: "Creative Mastery, Studio Production & Philippine Cultural Heritage",
    overview:
      "The Arts and Design Track develops artistic literacy, creative innovation, and cultural grounding across visual arts, media arts, music, dance, theater, and creative industries. Aligned with DepEd MATATAG standards, this track prepares students for creative entrepreneurship and higher education in design and performing arts.",
    grades: "Grades 11 and 12",
    icon: Palette,
    color: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
    accent: "text-purple-600 dark:text-purple-400",
    pill: "bg-purple-100 text-purple-700 dark:bg-purple-900/60 dark:text-purple-300",
    subjectsCount: "11 Specialized Offerings",
    learningGoals: [
      "Develop advanced techniques in visual arts, media arts, music, dance, or theater arts.",
      "Understand Philippine indigenous arts, cultural heritage, and contemporary creative movements.",
      "Master creative production workflows, exhibition staging, and live performance management.",
      "Apply creative industry entrepreneurship, intellectual property rights, and portfolio design.",
      "Demonstrate ethical creative practice and community-based cultural development.",
    ],
    featuredSubjects: [
      {
        code: "AD-CI1",
        slug: "g11-s1-ad-ci1",
        title: "Contemporary Philippine Arts from the Regions",
        description: "Appreciation and critical analysis of traditional and contemporary art forms across the Philippine archipelago.",
        modules: 8,
      },
      {
        code: "AD-CI2",
        slug: "g11-s1-ad-ci2",
        title: "Creative Industries I: Arts and Design Forms",
        description: "Exploration of visual arts, media arts, architecture, performing arts, and traditional craft traditions.",
        modules: 8,
      },
      {
        code: "AD-PPD",
        slug: "g11-s2-ad-ppd",
        title: "Physical and Personal Development in the Arts",
        description: "Studio safety, body mechanics, vocal techniques, self-expression, and professional work ethics in the arts.",
        modules: 8,
      },
      {
        code: "AD-DFI",
        slug: "g11-s2-ad-dfi",
        title: "Developing Filipino Identity in the Arts",
        description: "Cultural research, indigenous motifs, Philippine ethno-linguistic heritage, and creative nationalist expressions.",
        modules: 8,
      },
      {
        code: "AD-IEP",
        slug: "g12-s1-ad-iep",
        title: "Integrating the Elements and Principles of Organization in the Arts",
        description: "Composition, aesthetics, harmony, multi-medium studio exploration, and collaborative interdisciplinary works.",
        modules: 8,
      },
      {
        code: "AD-LM",
        slug: "g12-s2-ad-lm",
        title: "Leadership and Management in the Creative Industries",
        description: "Arts production management, copyright and intellectual property laws, grant writing, and creative venture marketing.",
        modules: 8,
      },
    ],
    careerPathways: [
      "Bachelor of Fine Arts (BFA), Multimedia Arts, Graphic Design, Animation, and Interior Architecture",
      "Performing Arts degrees in Conservatory Music, Dance Choreography, Theater, and Film Production",
      "Creative agency careers in UI/UX design, visual storytelling, creative directing, and advertising",
      "Cultural heritage curation, museum management, and independent creative studio entrepreneurship",
    ],
    aiTutorCapabilities: [
      "Socratic critique of artistic compositions, design theory, and color harmony principles",
      "Contextual analysis of Philippine indigenous motifs, artistic history, and cultural symbolism",
      "Guidance on exhibition proposal development, artist statements, and portfolio staging",
      "DepEd DO 015 s. 2026 Written-Work readiness feedback for arts & humanities quizzes",
    ],
  },
  "sports-track": {
    id: "sports-track",
    name: "Sports Track",
    badge: "Grades 11 & 12 Sports Track",
    headline: "Athletic Performance, Human Movement Science & Sports Officiating",
    overview:
      "The Sports Track prepares student-athletes and aspiring sports professionals for careers in fitness, athletic training, coaching, sports officiating, recreational management, and athletic administration. Anchored on biomechanics, human anatomy, emergency safety, and psychosocial development in sports.",
    grades: "Grades 11 and 12",
    icon: Trophy,
    color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
    accent: "text-emerald-600 dark:text-emerald-400",
    pill: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300",
    subjectsCount: "9 Specialized Subjects",
    learningGoals: [
      "Master human movement biomechanics, kinesiology, and exercise physiology fundamentals.",
      "Demonstrate safety, first aid, CPR, and sports injury management procedures.",
      "Acquire proficiency in sports officiating, tournament rules, and ethical officiating conduct.",
      "Design evidence-based fitness training programs and athletic conditioning plans.",
      "Complete industry practicum and sports mentorship immersion in campus and community settings.",
    ],
    featuredSubjects: [
      {
        code: "SP-SFA",
        slug: "g11-s1-sp-sfa",
        title: "Safety and First Aid",
        description: "Emergency response, basic life support, athletic tape application, and injury management protocols.",
        modules: 8,
      },
      {
        code: "SP-HM",
        slug: "g11-s1-sp-hm",
        title: "Human Movement",
        description: "Biomechanics, kinesiology, skeletal-muscular analysis, and motor skill development.",
        modules: 8,
      },
      {
        code: "SP-FC",
        slug: "g11-s2-sp-fc",
        title: "Fundamentals of Coaching",
        description: "Coaching psychology, drill design, tactical strategies, athletic conditioning, and athlete ethics.",
        modules: 8,
      },
      {
        code: "SP-SOAM",
        slug: "g11-s2-sp-soam",
        title: "Sports Officiating and Activity Management",
        description: "Rules of major individual and team sports, referee mechanics, tournament bracketing, and meet management.",
        modules: 8,
      },
      {
        code: "SP-FSRL",
        slug: "g12-s1-sp-fsrl",
        title: "Fitness, Sports and Recreation Leadership",
        description: "Recreation leadership, group exercise instruction, community sports programming, and wellness advocacy.",
        modules: 8,
      },
      {
        code: "SP-PRAC",
        slug: "g12-s2-sp-prac",
        title: "Practicum (In-Campus and Off-Campus)",
        description: "Supervised field internship in sports coaching, tournament management, fitness instruction, or officiating.",
        modules: 8,
      },
    ],
    careerPathways: [
      "Bachelor of Physical Education (BPEd), Sports Science, and Human Kinetics degrees",
      "Professional athletic coaching, physical conditioning, and certified personal fitness training",
      "Certified sports officiating for regional, national (Palarong Pambansa), and international competitions",
      "Sports clinic management, wellness coaching, and athletic facility operations",
    ],
    aiTutorCapabilities: [
      "Step-by-step biomechanical movement analysis and injury prevention protocols",
      "Interactive Socratic drills on tournament bracketing, official rules, and referee signal interpretation",
      "Custom workout and conditioning schedule design based on exercise physiology principles",
      "DepEd DO 015 s. 2026 Written-Work & Exam readiness self-assessments",
    ],
  },
};

export interface TrackCanonicalSubjectItem {
  slug: string;
  code: string;
  title: string;
  grade: string;
  term: string;
  melcCount: number;
  modules: number;
  description: string;
}

const TRACK_ID_TO_SHS_TRACK: Record<string, string> = {
  "shs-core": "Core",
  "stem-strand": "STEM",
  "abm-strand": "ABM",
  "humss-strand": "HUMSS",
  "gas-strand": "GAS",
  "arts-design-track": "Arts & Design",
  "sports-track": "Sports",
  "tvl-track": "TVL",
};

/**
 * Returns ALL canonical subjects for a DepEd track enriched with official DepEd MELCs counts
 * and live lesson counts (respecting per-subject overrides when supplied).
 */
export function getTrackCanonicalSubjects(
  trackId: string,
  targetLessons = 8,
  overrides: Record<string, number> = {}
): TrackCanonicalSubjectItem[] {
  if (trackId === "junior-high-core") {
    return JHS_SUBJECTS.map(([abbr, name]) => {
      const defaultSlug = buildJhsSlug(abbr, "Grade 7", "Quarter 1");
      let totalMelcs = 0;
      for (const grade of ["Grade 7", "Grade 8", "Grade 9", "Grade 10"] as const) {
        for (const term of ["Quarter 1", "Quarter 2", "Quarter 3", "Quarter 4"] as const) {
          totalMelcs += getMelcsForSubject(buildJhsSlug(abbr, grade, term)).length;
        }
      }
      const existing = TRACKS_DATA["junior-high-core"]?.featuredSubjects.find(
        (f) => f.slug === defaultSlug
      );
      return {
        slug: defaultSlug,
        code: `JHS-${abbr}`,
        title: `${name} (Grades 7–10)`,
        grade: "Grades 7–10",
        term: "Quarters 1–4",
        melcCount: totalMelcs,
        modules: overrides[defaultSlug] ?? targetLessons,
        description:
          existing?.description ||
          `${name} across Grades 7–10 covering ${totalMelcs} official competencies.`,
      };
    });
  }

  const shsTrackName = TRACK_ID_TO_SHS_TRACK[trackId];
  if (!shsTrackName) return [];

  const trackSubjects = CANONICAL_SUBJECTS.filter(
    (s) => s.level === "Senior High School" && s.track === shsTrackName
  );
  const existingFeatured = TRACKS_DATA[trackId]?.featuredSubjects ?? [];

  return trackSubjects.map((s) => {
    const melcs = getMelcsForSubject(s.slug);
    const match = existingFeatured.find(
      (f) => f.slug === s.slug || f.title.toLowerCase() === s.name.toLowerCase()
    );
    const topCompetency = melcs[0]?.competency;
    return {
      slug: s.slug,
      code: s.code,
      title: s.name,
      grade: s.grade,
      term: s.term,
      melcCount: melcs.length,
      modules: overrides[s.slug] ?? targetLessons,
      description:
        match?.description ||
        (topCompetency
          ? topCompetency
          : `${s.name} (${s.grade} • ${s.term})`),
    };
  });
}
