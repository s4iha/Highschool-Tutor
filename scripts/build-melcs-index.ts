import * as fs from "fs";
import * as path from "path";
import { SUBJECTS } from "../features/curriculum/utils/curriculum-data";
import {
  CURRENT_MELC_VERSION,
  type MelcEntry,
  type MelcIndexFile,
  type MelcSubjectRecord,
} from "../features/curriculum/types/melcs.types";
import {
  GAS_PARENT_MELC_MAP,
  CURATED_DEPED_CG_FALLBACKS,
  buildFallbackEntriesFromScope,
} from "../features/curriculum/utils/melcs-fallback-catalog";

const MELCS_DIR = path.resolve(process.cwd(), "docs/resources/MELCS");
const OUTPUT_PATH = path.resolve(
  process.cwd(),
  "features/curriculum/data/melcs-index.json"
);

function cleanMarkdownCell(raw: string): string {
  return raw
    .replace(/!\[[^\]]*\]\([^)]*\)\d*/g, "")
    .replace(/!\[[^\]]*\]\[[^\]]*\]\d*/g, "")
    .replace(/(\\\*)+/g, "")
    .replace(/\*\*\*/g, "")
    .replace(/\*\*/g, "")
    .replace(/(^|\s)\*(?=\S)/g, "$1")
    .replace(/(?<=\S)\*(\s|$)/g, "$1")
    .replace(/\\([.\-_()*#])/g, "$1")
    .replace(/\*+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeTextKey(str: string): string {
  return cleanMarkdownCell(str)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

interface ParsedSectionRow {
  fileName: string;
  gradeRaw: string;
  subjectRaw: string;
  componentRaw: string;
  quarterRaw: string;
  contentStandard: string;
  performanceStandard: string;
  competency: string;
  duration: string;
  cgCode: string;
}

interface ColumnMap {
  quarter: number;
  content: number;
  performance: number;
  competency: number;
  duration: number;
  code: number;
}

function splitTableCells(line: string): string[] {
  const trimmed = line.trim();
  const withoutOuter = trimmed.replace(/^\|/, "").replace(/\|$/, "");
  return withoutOuter.split("|").map((c) => c.trim());
}

function isSeparatorRow(cells: string[]): boolean {
  return (
    cells.length > 0 &&
    cells.every((c) => /^[:\-\s]*$/.test(c)) &&
    cells.some((c) => c.includes("-"))
  );
}

function detectColumnMap(cells: string[]): ColumnMap | null {
  const norm = cells.map((c) => normalizeTextKey(c));
  const hasMelc = norm.some(
    (c) =>
      c.includes("most essential") ||
      c.includes("learning competencies") ||
      c === "melcs" ||
      c === "melc"
  );
  if (!hasMelc) return null;

  const map: ColumnMap = {
    quarter: -1,
    content: -1,
    performance: -1,
    competency: -1,
    duration: -1,
    code: -1,
  };

  norm.forEach((c, idx) => {
    if (
      map.quarter === -1 &&
      (c.startsWith("quarter") || c.startsWith("qtr") || c.startsWith("semester"))
    ) {
      map.quarter = idx;
    } else if (map.content === -1 && c.includes("content standard")) {
      map.content = idx;
    } else if (map.performance === -1 && c.includes("performance standard")) {
      map.performance = idx;
    } else if (
      map.competency === -1 &&
      (c.includes("most essential") ||
        c.includes("learning competencies") ||
        c === "melcs" ||
        c === "melc")
    ) {
      map.competency = idx;
    } else if (map.duration === -1 && c.includes("duration")) {
      map.duration = idx;
    } else if (
      map.code === -1 &&
      (c.includes("code") || c.includes("k to 12") || c.includes("k 12"))
    ) {
      map.code = idx;
    }
  });

  // Fallback for trailing code column without header label (e.g. DRRR in SHS Core)
  if (map.code === -1 && cells.length >= 5) {
    const lastIdx = cells.length - 1;
    if (norm[lastIdx] === "" && lastIdx !== map.competency && lastIdx !== map.duration) {
      map.code = lastIdx;
    }
  }

  return map.competency !== -1 ? map : null;
}

function parseQuarterNum(raw: string): number | null {
  const t = cleanMarkdownCell(raw).toLowerCase();
  if (!t) return null;
  if (/^(q1|1st|first|1)$/.test(t) || /\b(1st|first)\s*quarter\b/.test(t) || /\bs1\s*q1\b/.test(t)) return 1;
  if (/^(q2|2nd|second|2)$/.test(t) || /\b(2nd|second)\s*quarter\b/.test(t) || /\bs1\s*q2\b/.test(t)) return 2;
  if (/^(q3|3rd|third|3)$/.test(t) || /\b(3rd|third)\s*quarter\b/.test(t) || /\bs2\s*q3\b/.test(t)) return 3;
  if (/^(q4|4th|fourth|4)$/.test(t) || /\b(4th|fourth)\s*quarter\b/.test(t) || /\bs2\s*q4\b/.test(t)) return 4;
  if (/\bquarter\s*1\b/.test(t) || /\b1st\b/.test(t)) return 1;
  if (/\bquarter\s*2\b/.test(t) || /\b2nd\b/.test(t)) return 2;
  if (/\bquarter\s*3\b/.test(t) || /\b3rd\b/.test(t)) return 3;
  if (/\bquarter\s*4\b/.test(t) || /\b4th\b/.test(t)) return 4;
  if (/\b1\s*sem|\bfirst\s*sem|\bs1\b/.test(t)) return 1;
  if (/\b2\s*sem|\bsecond\s*sem|\bs2\b/.test(t)) return 2;
  return null;
}

function parseGradeNumbers(raw: string): number[] {
  const matches = raw.match(/\b(7|8|9|10|11|12)\b/g);
  if (!matches) return [];
  return Array.from(new Set(matches.map((m) => parseInt(m, 10))));
}

function parseMelcsMarkdownFile(filePath: string): ParsedSectionRow[] {
  const fileName = path.basename(filePath);
  const raw = fs.readFileSync(filePath, "utf8");
  const lines = raw.split(/\r?\n/);

  const rows: ParsedSectionRow[] = [];
  let currentGrade = "";
  let currentSubject = "";
  let currentComponent = "";
  let colMap: ColumnMap | null = null;

  let lastQuarter = "";
  let lastContent = "";
  let lastPerformance = "";

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    // Ignore PDF page-break artifact lines
    if (/^!\[/.test(line)) continue;

    const cleanedLine = cleanMarkdownCell(line);

    // Detect Grade Level / Subject / Component headings outside tables
    if (!line.startsWith("|")) {
      const gradeMatch = cleanedLine.match(/^GRADE\s*LEVEL\s*:\s*(.+)$/i);
      if (gradeMatch) {
        currentGrade = gradeMatch[1].trim();
        lastQuarter = "";
        lastContent = "";
        lastPerformance = "";
        continue;
      }

      const subjectMatch = cleanedLine.match(
        /^SUBJECT(?:S|\s+TITLE)?\s*:\s*(.+)$/i
      );
      if (subjectMatch) {
        currentSubject = subjectMatch[1].trim();
        currentComponent = "";
        lastQuarter = "";
        lastContent = "";
        lastPerformance = "";
        continue;
      }

      const componentMatch = cleanedLine.match(/^COMPONENT\s*:\s*(.+)$/i);
      if (componentMatch) {
        currentComponent = componentMatch[1].trim();
        continue;
      }

      continue;
    }

    const cells = splitTableCells(line);
    if (isSeparatorRow(cells)) continue;

    const detectedHeader = detectColumnMap(cells);
    if (detectedHeader) {
      colMap = detectedHeader;
      continue;
    }

    if (!colMap) continue;

    const getCell = (idx: number) =>
      idx >= 0 && idx < cells.length ? cleanMarkdownCell(cells[idx]) : "";

    const rawQ = getCell(colMap.quarter);
    const rawC = getCell(colMap.content);
    const rawP = getCell(colMap.performance);
    const rawM = getCell(colMap.competency);
    const rawD = getCell(colMap.duration);
    const rawCode = getCell(colMap.code);

    // Skip repeated subheaders or purely decorative learner stubs
    const normM = normalizeTextKey(rawM);
    if (
      !rawM ||
      normM === "the learner" ||
      normM === "the learners" ||
      normM === "most essential learning competencies" ||
      normM === "learning competencies"
    ) {
      if (rawQ && rawQ !== lastQuarter) {
        lastQuarter = rawQ;
      }
      if (rawC && normalizeTextKey(rawC) !== "the learner") {
        lastContent = rawC;
      }
      if (rawP && normalizeTextKey(rawP) !== "the learner") {
        lastPerformance = rawP;
      }
      continue;
    }

    if (rawQ) lastQuarter = rawQ;
    if (rawC && normalizeTextKey(rawC) !== "the learner") lastContent = rawC;
    if (rawP && normalizeTextKey(rawP) !== "the learner") lastPerformance = rawP;

    // Clean noisy CG code artifacts (like stray "k " prefixes in DIASS)
    let cleanCode = rawCode.replace(/^k\s+/i, "").trim();
    if (/^(week|q\d)/i.test(cleanCode)) {
      cleanCode = "";
    }

    rows.push({
      fileName,
      gradeRaw: currentGrade,
      subjectRaw: currentSubject,
      componentRaw: currentComponent,
      quarterRaw: lastQuarter,
      contentStandard: lastContent,
      performanceStandard: lastPerformance,
      competency: rawM,
      duration: rawD,
      cgCode: cleanCode,
    });
  }

  return rows;
}

const JHS_FILE_TO_ABBR: Record<string, { abbr: string; component?: string }> = {
  "ARALING PANLIPUNAN MELC .md": { abbr: "AP" },
  "ENGLISH MELC.md": { abbr: "ENG" },
  "ESP MELC .md": { abbr: "ESP" },
  "FILIPINO MELC .md": { abbr: "FIL" },
  "MATHEMATICS MELC.md": { abbr: "MATH" },
  "SCIENCE MELCS.md": { abbr: "SCI" },
  "MUSIC MELC.md": { abbr: "MAPEH", component: "Music" },
  "ARTS MELCS.md": { abbr: "MAPEH", component: "Arts" },
  "PE MELCS.md": { abbr: "MAPEH", component: "Physical Education" },
  "HEALTH MELC.md": { abbr: "MAPEH", component: "Health" },
};

const SHS_SUBJECT_PATTERNS: Array<{ pattern: RegExp; abbrs: string[] }> = [
  { pattern: /^21st century literature/i, abbrs: ["LIT21"] },
  { pattern: /^contemporary philippine arts/i, abbrs: ["CONTEMPARTS"] },
  { pattern: /^disaster readiness and risk reduction/i, abbrs: ["DRRR"] },
  { pattern: /^earth and life science/i, abbrs: ["EARTHLIFE"] },
  { pattern: /^earth science$/i, abbrs: ["EARTHSCI"] },
  { pattern: /^general mathematics/i, abbrs: ["GENMATH"] },
  { pattern: /^introduction to the philosophy/i, abbrs: ["PHILOSOPHY"] },
  { pattern: /^komunikasyon at pananaliksik/i, abbrs: ["KOMFIL"] },
  { pattern: /^media and information literacy/i, abbrs: ["MIL"] },
  { pattern: /^oral communication/i, abbrs: ["ORALCOMM"] },
  { pattern: /^pagbasa at pagsusuri/i, abbrs: ["PAGBASA"] },
  { pattern: /^personal development/i, abbrs: ["PERDEV"] },
  { pattern: /^physical science/i, abbrs: ["PHYSSCI"] },
  { pattern: /^reading and writing/i, abbrs: ["READWRITE"] },
  { pattern: /^statistics and probability/i, abbrs: ["STATPROB"] },
  { pattern: /^understanding culture/i, abbrs: ["UCSP"] },
  { pattern: /^empowerment technologies/i, abbrs: ["ETECH"] },
  { pattern: /^english for academic and professional purposes/i, abbrs: ["EAPP"] },
  { pattern: /^entrepreneurship/i, abbrs: ["ENTREP"] },
  { pattern: /^filipino sa piling larang.*akademik/i, abbrs: ["FILPIL"] },
  { pattern: /^inquiries,?\s*investigations/i, abbrs: ["3IS"] },
  { pattern: /^practical research 1/i, abbrs: ["PRACRES1"] },
  { pattern: /^practical research 2/i, abbrs: ["PRACRES2"] },
  { pattern: /^applied economics/i, abbrs: ["ABMECO"] },
  { pattern: /^business ethics/i, abbrs: ["ABMETHICS"] },
  { pattern: /^business finance/i, abbrs: ["BUSFIN"] },
  { pattern: /^business mathematics/i, abbrs: ["BUSMATH"] },
  { pattern: /^fundamentals of accountancy.*1/i, abbrs: ["FABM1"] },
  { pattern: /^fundamentals of accountancy.*2/i, abbrs: ["FABM2"] },
  { pattern: /^organization and management/i, abbrs: ["ORGMAN"] },
  { pattern: /^principles of marketing/i, abbrs: ["PRINMKT"] },
  { pattern: /^community engagement/i, abbrs: ["COMMENG"] },
  { pattern: /^creative nonfiction/i, abbrs: ["CREATNONFIC"] },
  { pattern: /^creative writing|malikhaing pagsulat/i, abbrs: ["CREATWRITE"] },
  { pattern: /^culminating activity/i, abbrs: ["HUMSSCULM"] },
  { pattern: /^disciplines and ideas in the applied social sciences/i, abbrs: ["DIASS"] },
  { pattern: /^disciplines and ideas in the social sciences/i, abbrs: ["DISS"] },
  { pattern: /^introduction of world religions/i, abbrs: ["WORLDREL"] },
  { pattern: /^philippine politics and governance/i, abbrs: ["POLGOV"] },
  { pattern: /^trends,?\s*networks/i, abbrs: ["TRENDS21"] },
  { pattern: /^basic calculus/i, abbrs: ["BASCALC"] },
  { pattern: /^biology i$/i, abbrs: ["BIO1"] },
  { pattern: /^biology ii$/i, abbrs: ["BIO2"] },
  { pattern: /^general chemistry i$/i, abbrs: ["CHEM1"] },
  { pattern: /^general chemistry 2$/i, abbrs: ["CHEM2"] },
  { pattern: /^general physics 1$/i, abbrs: ["PHYS1"] },
  { pattern: /^general physics 2$/i, abbrs: ["PHYS2"] },
  // Arts and Design Track
  { pattern: /^creative industries 1/i, abbrs: ["AD-CI1"] },
  { pattern: /^creative industries ii/i, abbrs: ["AD-CI2"] },
  { pattern: /^physical and personal development in the arts/i, abbrs: ["AD-PPD"] },
  { pattern: /^developing filipino identity in the arts/i, abbrs: ["AD-DFI"] },
  { pattern: /^integrating elements and principles/i, abbrs: ["AD-IEP"] },
  { pattern: /^leadership and management in different arts/i, abbrs: ["AD-LM"] },
  { pattern: /^apprenticeship and exploration in the performing arts/i, abbrs: ["AD-APP"] },
  { pattern: /^production in the performing arts/i, abbrs: ["AD-EXHIBIT"] },
  // Sports Track
  { pattern: /^safety and first aid/i, abbrs: ["SP-SFA"] },
  { pattern: /^sports track:\s*human movement/i, abbrs: ["SP-HM"] },
  { pattern: /^fundamentals of coaching/i, abbrs: ["SP-FC"] },
  { pattern: /^sports officiating/i, abbrs: ["SP-SOAM"] },
  { pattern: /^psychosocial aspects of sports/i, abbrs: ["SP-PASE"] },
  { pattern: /^sports track:\s*practicum/i, abbrs: ["SP-PRAC"] },
];

const EPP_TVL_SUBJECT_MAP: Array<{ pattern: RegExp; tvlAbbrs: string[]; component: string }> = [
  { pattern: /^caregiving$/i, tvlAbbrs: ["TVL-CARE"], component: "Home Economics: Caregiving" },
  { pattern: /^cookery$/i, tvlAbbrs: ["TVL-COOK1"], component: "Home Economics: Cookery" },
  { pattern: /^front office services$/i, tvlAbbrs: ["TVL-FRONT"], component: "Home Economics: Front Office" },
  { pattern: /^food processing/i, tvlAbbrs: ["TVL-FOODPROC"], component: "Agri-Fishery Arts: Food Processing" },
  { pattern: /^carpentry$/i, tvlAbbrs: ["TVL-CARPENTRY"], component: "Industrial Arts: Carpentry" },
  { pattern: /^smaw$/i, tvlAbbrs: ["TVL-SMAW"], component: "Industrial Arts: SMAW" },
  { pattern: /^automotive/i, tvlAbbrs: ["TVL-AUTO"], component: "Industrial Arts: Automotive" },
  { pattern: /^electrical installation/i, tvlAbbrs: ["TVL-EIM"], component: "Industrial Arts: EIM" },
  { pattern: /^electronic product assembly/i, tvlAbbrs: ["TVL-EPAS"], component: "Industrial Arts: EPAS" },
  { pattern: /computer systems servicing/i, tvlAbbrs: ["TVL-CSS1", "TVL-CSS2"], component: "ICT: Computer Systems Servicing" },
  { pattern: /technical drafting/i, tvlAbbrs: ["TVL-DRAFT"], component: "ICT: Technical Drafting" },
];

function rowMatchesShsSubject(row: ParsedSectionRow): string[] {
  const subj = cleanMarkdownCell(row.subjectRaw);
  const comp = cleanMarkdownCell(row.componentRaw);

  if (/^physical education\s*&\s*health$/i.test(subj)) {
    const grades = parseGradeNumbers(row.gradeRaw);
    const q = parseQuarterNum(row.quarterRaw);
    if (grades.includes(11)) {
      return q === 2 || q === 4 ? ["PEH2"] : ["PEH1"];
    }
    if (grades.includes(12)) {
      return q === 4 ? ["PEH4"] : ["PEH3"];
    }
    return ["PEH1", "PEH2", "PEH3", "PEH4"];
  }

  for (const item of SHS_SUBJECT_PATTERNS) {
    if (item.pattern.test(subj)) {
      return item.abbrs;
    }
  }

  for (const tvl of EPP_TVL_SUBJECT_MAP) {
    if (tvl.pattern.test(subj) || tvl.pattern.test(comp)) {
      return tvl.tvlAbbrs;
    }
  }

  return [];
}

function main() {
  if (!fs.existsSync(MELCS_DIR)) {
    console.error(`MELCS directory not found: ${MELCS_DIR}`);
    process.exit(1);
  }

  const files = fs
    .readdirSync(MELCS_DIR)
    .filter((f) => f.toLowerCase().endsWith(".md"))
    .sort();

  const allParsedRows: ParsedSectionRow[] = [];
  for (const file of files) {
    const fullPath = path.join(MELCS_DIR, file);
    const parsed = parseMelcsMarkdownFile(fullPath);
    allParsedRows.push(...parsed);
  }

  // Filter canonical subjects (exclude legacy -t1/-t2/-t3 trimester duplicates)
  const canonicalSubjects = SUBJECTS.filter(
    (s) => !/^g(7|8|9|10)-t(1|2|3)-/.test(s.slug)
  );

  // Buckets by canonical slug
  const buckets = new Map<string, { entries: MelcEntry[]; files: Set<string> }>();
  for (const s of canonicalSubjects) {
    buckets.set(s.slug, { entries: [], files: new Set() });
  }

  // Build quick lookup for SHS abbr -> canonical slug(s)
  const shsSlugsByAbbr = new Map<string, string[]>();
  for (const s of canonicalSubjects) {
    if (s.level === "Senior High School") {
      const abbr = s.code.split("-").slice(2).join("-");
      const arr = shsSlugsByAbbr.get(abbr) ?? [];
      arr.push(s.slug);
      shsSlugsByAbbr.set(abbr, arr);
    }
  }

  // Distribute parsed rows into canonical subject buckets
  for (const row of allParsedRows) {
    // 1. JHS Core + MAPEH files
    const jhsMeta = JHS_FILE_TO_ABBR[row.fileName];
    if (jhsMeta) {
      const grades = parseGradeNumbers(row.gradeRaw);
      const q = parseQuarterNum(row.quarterRaw) ?? 1;
      for (const g of grades) {
        if (g < 7 || g > 10) continue;
        const slug = `g${g}-q${q}-${jhsMeta.abbr.toLowerCase()}`;
        const bucket = buckets.get(slug);
        if (bucket) {
          bucket.files.add(row.fileName);
          bucket.entries.push({
            id: `${slug}-${bucket.entries.length + 1}`,
            subjectKey: slug,
            gradeLevel: `Grade ${g}`,
            quarter: `Quarter ${q}`,
            component: jhsMeta.component,
            contentStandard: row.contentStandard,
            performanceStandard: row.performanceStandard,
            competency: row.competency,
            duration: row.duration || undefined,
            cgCode: row.cgCode || undefined,
          });
        }
      }
      continue;
    }

    // 2. EPP_TLE file -> distribute across JHS TLE (Grades 7-10 Q1-Q4) AND matching TVL SHS subjects
    if (row.fileName === "EPP_TLE MELC.md") {
      const grades = parseGradeNumbers(row.gradeRaw);
      const compLabel =
        row.componentRaw && row.subjectRaw
          ? `${row.componentRaw}: ${row.subjectRaw}`
          : row.subjectRaw || row.componentRaw || "TLE";

      // Assign JHS Grade 7/8 exploratory to Q1-Q4 and Grade 9/10 specialization to Q1-Q4
      const targetJhsGrades = grades.filter((g) => g >= 7 && g <= 10);
      const qNum = parseQuarterNum(row.quarterRaw);

      for (const g of targetJhsGrades) {
        // Exploratory 7/8 modules cover all 4 quarters grouped by component/subject
        const componentUpper = (row.componentRaw || "").toUpperCase();
        const assignedQ =
          qNum ??
          (componentUpper.includes("HOME ECONOMICS")
            ? 1
            : componentUpper.includes("AGRI")
            ? 2
            : componentUpper.includes("INDUSTRIAL")
            ? 3
            : 4);
        const slug = `g${g}-q${assignedQ}-tle`;
        const bucket = buckets.get(slug);
        if (bucket) {
          bucket.files.add(row.fileName);
          bucket.entries.push({
            id: `${slug}-${bucket.entries.length + 1}`,
            subjectKey: slug,
            gradeLevel: `Grade ${g}`,
            quarter: `Quarter ${assignedQ}`,
            component: compLabel,
            contentStandard: row.contentStandard,
            performanceStandard: row.performanceStandard,
            competency: row.competency,
            duration: row.duration || undefined,
            cgCode: row.cgCode || undefined,
          });
        }
      }

      // Also match any SHS TVL subjects
      const matchedTvlAbbrs = rowMatchesShsSubject(row);
      for (const abbr of matchedTvlAbbrs) {
        const slugs = shsSlugsByAbbr.get(abbr) ?? [];
        for (const slug of slugs) {
          const bucket = buckets.get(slug);
          if (bucket) {
            bucket.files.add(row.fileName);
            const subjDef = canonicalSubjects.find((s) => s.slug === slug);
            bucket.entries.push({
              id: `${slug}-${bucket.entries.length + 1}`,
              subjectKey: slug,
              gradeLevel: subjDef?.grade || "Grade 11/12",
              quarter: subjDef?.term || "Semester 1",
              component: compLabel,
              contentStandard: row.contentStandard,
              performanceStandard: row.performanceStandard,
              competency: row.competency,
              duration: row.duration || undefined,
              cgCode: row.cgCode || undefined,
            });
          }
        }
      }
      continue;
    }

    // 3. SHS files (Core, Applied, Specialized, Arts & Design, Sports)
    const matchedAbbrs = rowMatchesShsSubject(row);
    for (const abbr of matchedAbbrs) {
      const slugs = shsSlugsByAbbr.get(abbr) ?? [];
      for (const slug of slugs) {
        const bucket = buckets.get(slug);
        if (bucket) {
          bucket.files.add(row.fileName);
          const subjDef = canonicalSubjects.find((s) => s.slug === slug);
          bucket.entries.push({
            id: `${slug}-${bucket.entries.length + 1}`,
            subjectKey: slug,
            gradeLevel: subjDef?.grade || row.gradeRaw || "Grade 11/12",
            quarter: row.quarterRaw || subjDef?.term || "Semester 1",
            contentStandard: row.contentStandard,
            performanceStandard: row.performanceStandard,
            competency: row.competency,
            duration: row.duration || undefined,
            cgCode: row.cgCode || undefined,
          });
        }
      }
    }
  }

  // Ensure JHS TLE Grade 9/10 Quarters 2-4 also receive specialization modules if only Q1 was filled
  for (const g of [9, 10]) {
    const q1 = buckets.get(`g${g}-q1-tle`);
    if (q1 && q1.entries.length >= 4) {
      const all910 = [...q1.entries];
      const chunk = Math.ceil(all910.length / 4);
      for (let q = 1; q <= 4; q++) {
        const b = buckets.get(`g${g}-q${q}-tle`);
        if (b && (q === 1 || b.entries.length === 0)) {
          const slice = all910.slice((q - 1) * chunk, q * chunk);
          b.entries = slice.map((e, idx) => ({
            ...e,
            id: `g${g}-q${q}-tle-${idx + 1}`,
            subjectKey: `g${g}-q${q}-tle`,
            quarter: `Quarter ${q}`,
          }));
          b.files.add("EPP_TLE MELC.md");
        }
      }
    }
  }

  // Build final index records, applying parent GAS mapping and curated DepEd CG fallbacks
  const subjectsRecord: Record<string, MelcSubjectRecord> = {};
  let fileCount = 0;
  let parentMapCount = 0;
  let fallbackCount = 0;
  let totalEntries = 0;
  const zeroEntrySlugs: string[] = [];

  for (const subj of canonicalSubjects) {
    const bucket = buckets.get(subj.slug);

    if (bucket && bucket.entries.length > 0) {
      subjectsRecord[subj.slug] = {
        subjectKey: subj.slug,
        subjectName: subj.name,
        gradeLevel: subj.grade,
        quarter: subj.term,
        source: "deped-melcs-file",
        sourceFile: Array.from(bucket.files).join(", "),
        entries: bucket.entries,
      };
      fileCount++;
      totalEntries += bucket.entries.length;
      continue;
    }

    // Check composite GAS parent-strand mapping
    const parentSlugs = GAS_PARENT_MELC_MAP[subj.slug];
    if (parentSlugs && parentSlugs.length > 0) {
      const mappedEntries: MelcEntry[] = [];
      const sourceFiles = new Set<string>();
      for (const pSlug of parentSlugs) {
        const pBucket = buckets.get(pSlug);
        const pSubj = subjectsRecord[pSlug];
        const sourceList = pSubj?.entries ?? pBucket?.entries ?? [];
        if (pSubj?.sourceFile) sourceFiles.add(pSubj.sourceFile);
        for (const e of sourceList) {
          mappedEntries.push({
            ...e,
            id: `${subj.slug}-pm-${mappedEntries.length + 1}`,
            subjectKey: subj.slug,
            gradeLevel: subj.grade,
            quarter: subj.term,
          });
        }
      }
      if (mappedEntries.length > 0) {
        subjectsRecord[subj.slug] = {
          subjectKey: subj.slug,
          subjectName: subj.name,
          gradeLevel: subj.grade,
          quarter: subj.term,
          source: "parent-melcs-map",
          sourceFile: Array.from(sourceFiles).join(", ") || undefined,
          entries: mappedEntries,
        };
        parentMapCount++;
        totalEntries += mappedEntries.length;
        continue;
      }
    }

    // Curated DepEd CG / TESDA fallback or scope-derived fallback
    const curated = CURATED_DEPED_CG_FALLBACKS[subj.slug];
    const fallbackEntries =
      curated && curated.length > 0 ? curated : buildFallbackEntriesFromScope(subj);

    if (fallbackEntries.length === 0) {
      zeroEntrySlugs.push(subj.slug);
    }

    subjectsRecord[subj.slug] = {
      subjectKey: subj.slug,
      subjectName: subj.name,
      gradeLevel: subj.grade,
      quarter: subj.term,
      source: "deped-cg-fallback",
      entries: fallbackEntries,
    };
    fallbackCount++;
    totalEntries += fallbackEntries.length;
  }

  const indexFile: MelcIndexFile = {
    version: CURRENT_MELC_VERSION,
    generatedAt: new Date().toISOString(),
    totalSubjects: canonicalSubjects.length,
    totalEntries,
    subjects: subjectsRecord,
  };

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(indexFile, null, 2), "utf8");

  console.log("=== DepEd MELCs Index Build Summary ===");
  console.log(`Parsed raw rows from 16 files : ${allParsedRows.length}`);
  console.log(`Canonical subjects indexed     : ${canonicalSubjects.length}`);
  console.log(`  - Direct MELCS markdown files: ${fileCount}`);
  console.log(`  - Parent GAS MELCS mapping   : ${parentMapCount}`);
  console.log(`  - Curated DepEd CG fallback  : ${fallbackCount}`);
  console.log(`Total indexed MELC entries     : ${totalEntries}`);
  console.log(`Output written to              : ${OUTPUT_PATH}`);

  if (zeroEntrySlugs.length > 0) {
    console.error(`ERROR: Subjects with 0 MELCs: ${zeroEntrySlugs.join(", ")}`);
    process.exit(1);
  }
}

main();
