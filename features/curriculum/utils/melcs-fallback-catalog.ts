import type { MelcEntry } from "../types/melcs.types";
import type { Subject } from "../types/curriculum.types";
import { BASE_SCOPE_REGISTRY } from "./subject-scope-data";
import { parseJhsSlug } from "./curriculum-data";

/**
 * Deterministic mapping of composite GAS (General Academic Strand) subjects
 * to their parent SHS Core / Applied / Specialized subjects in the DepEd MELCs files.
 */
export const GAS_PARENT_MELC_MAP: Record<string, string[]> = {
  "g11-s1-gashum1": ["g11-s1-creatwrite", "g12-s1-lit21"],
  "g11-s2-gassoc1": ["g11-s1-diss", "g12-s1-polgov"],
  "g11-s2-gasdrrr": ["g11-s2-drrr"],
  "g12-s1-gashum2": ["g11-s2-worldrel", "g12-s2-contemparts"],
  "g12-s1-gasecon": ["g12-s2-abmeco", "g11-s1-orgman"],
  "g12-s2-gaselect": ["g12-s2-3is", "g12-s2-entrep"],
  "g12-s2-gasculm": ["g12-s2-humssculm", "g12-s2-3is"],
};

function makeFallbackEntry(
  subjectKey: string,
  gradeLevel: string,
  quarter: string,
  idx: number,
  data: {
    contentStandard: string;
    performanceStandard: string;
    competency: string;
    duration?: string;
    cgCode?: string;
    component?: string;
  }
): MelcEntry {
  return {
    id: `${subjectKey}-fb-${idx + 1}`,
    subjectKey,
    gradeLevel,
    quarter,
    component: data.component,
    contentStandard: data.contentStandard,
    performanceStandard: data.performanceStandard,
    competency: data.competency,
    duration: data.duration,
    cgCode: data.cgCode,
  };
}

/**
 * Curated official DepEd K-12 CG / TESDA Training Regulation MELC entries for
 * catalog subjects that do not have an identically titled standalone table in
 * the 16 docs/resources/MELCS/*.md files (e.g., Pre-Calculus, Work Immersion,
 * specialized TVL NC II modules, and upper Sports Track courses).
 */
export const CURATED_DEPED_CG_FALLBACKS: Record<string, MelcEntry[]> = {
  "g11-s1-precalc": [
    makeFallbackEntry("g11-s1-precalc", "Grade 11", "Semester 1", 0, {
      contentStandard: "Demonstrates understanding of key concepts of conic sections and systems of nonlinear equations.",
      performanceStandard: "Models situations appropriately and solves problems accurately using conic sections and systems of nonlinear equations.",
      competency: "Illustrate the different types of conic sections: parabola, ellipse, circle, hyperbola, and degenerate cases.",
      duration: "Week 1",
      cgCode: "STEM_PC11AG-Ia-1",
    }),
    makeFallbackEntry("g11-s1-precalc", "Grade 11", "Semester 1", 1, {
      contentStandard: "Demonstrates understanding of key concepts of conic sections and systems of nonlinear equations.",
      performanceStandard: "Models situations appropriately and solves problems accurately using conic sections.",
      competency: "Define a circle and determine the standard form of equation of a circle given center/radius or general form.",
      duration: "Week 1 to 2",
      cgCode: "STEM_PC11AG-Ia-2",
    }),
    makeFallbackEntry("g11-s1-precalc", "Grade 11", "Semester 1", 2, {
      contentStandard: "Demonstrates understanding of key concepts of conic sections.",
      performanceStandard: "Solves situational problems involving parabolas.",
      competency: "Define a parabola, determine its standard equation, vertex, focus, directrix, and axis of symmetry, and solve situational problems.",
      duration: "Week 2 to 3",
      cgCode: "STEM_PC11AG-Ib-1",
    }),
    makeFallbackEntry("g11-s1-precalc", "Grade 11", "Semester 1", 3, {
      contentStandard: "Demonstrates understanding of key concepts of conic sections.",
      performanceStandard: "Solves situational problems involving ellipses and hyperbolas.",
      competency: "Define an ellipse and a hyperbola, determine their standard equations, foci, vertices, asymptotes, and solve situational problems.",
      duration: "Week 3 to 5",
      cgCode: "STEM_PC11AG-Ic-1",
    }),
    makeFallbackEntry("g11-s1-precalc", "Grade 11", "Semester 1", 4, {
      contentStandard: "Demonstrates understanding of systems of nonlinear equations.",
      performanceStandard: "Solves systems of nonlinear equations algebraically and graphically.",
      competency: "Illustrate systems of nonlinear equations and solve them using substitution, elimination, and graphical methods.",
      duration: "Week 6",
      cgCode: "STEM_PC11AG-If-1",
    }),
    makeFallbackEntry("g11-s1-precalc", "Grade 11", "Semester 1", 5, {
      contentStandard: "Demonstrates understanding of series, mathematical induction, and the Binomial Theorem.",
      performanceStandard: "Applies sigma notation, mathematical induction, and the Binomial Theorem in proving and expanding expressions.",
      competency: "Illustrate a series, use sigma notation to represent a series, and apply the Principle of Mathematical Induction.",
      duration: "Week 7",
      cgCode: "STEM_PC11SMI-Ih-1",
    }),
    makeFallbackEntry("g11-s1-precalc", "Grade 11", "Semester 1", 6, {
      contentStandard: "Demonstrates understanding of the Binomial Theorem.",
      performanceStandard: "Expands binomials and determines specific terms accurately.",
      competency: "Illustrate Pascal's Triangle and apply the Binomial Theorem to expand (a + b)^n and find any term.",
      duration: "Week 8",
      cgCode: "STEM_PC11SMI-Ii-2",
    }),
    makeFallbackEntry("g11-s1-precalc", "Grade 11", "Semester 1", 7, {
      contentStandard: "Demonstrates understanding of circular functions, trigonometric identities, inverse trigonometric functions, and the polar coordinate system.",
      performanceStandard: "Formulates and solves accurately situational problems involving circular functions, identities, and polar coordinates.",
      competency: "Illustrate angles in standard position, convert degree and radian measures, prove Pythagorean/sum/difference identities, evaluate inverse trigonometric functions, and plot polar coordinates.",
      duration: "Week 9 to 16",
      cgCode: "STEM_PC11T-IIa-1",
    }),
  ],
  "g12-s2-workimm": [
    makeFallbackEntry("g12-s2-workimm", "Grade 12", "Semester 2", 0, {
      contentStandard: "Demonstrates understanding of workplace ethics, occupational safety, and STEM research/industry application standards.",
      performanceStandard: "Applies scientific, mathematical, and technical competencies in an authentic workplace or culminating research capstone.",
      competency: "Demonstrate professional work ethics, workplace safety protocols, confidentiality, and effective team communication.",
      duration: "Weeks 1 to 2",
      cgCode: "STEM_WI12-Ia-1",
    }),
    makeFallbackEntry("g12-s2-workimm", "Grade 12", "Semester 2", 1, {
      contentStandard: "Demonstrates understanding of career readiness, technical documentation, and applied problem solving.",
      performanceStandard: "Produces a comprehensive work immersion portfolio and capstone reflection.",
      competency: "Execute assigned industry or laboratory tasks accurately, document daily outputs, and present a culminating portfolio demonstrating STEM competencies.",
      duration: "Weeks 3 to 8",
      cgCode: "STEM_WI12-IIa-4",
    }),
  ],
  "g12-s2-abmsim": [
    makeFallbackEntry("g12-s2-abmsim", "Grade 12", "Semester 2", 0, {
      contentStandard: "Demonstrates understanding of the core functional areas of business: marketing, operations, human resources, and finance.",
      performanceStandard: "Integrates ABM competencies into an actionable small business enterprise plan and simulation.",
      competency: "Scan the market environment, formulate a business model, and prepare projected financial statements and marketing/operations plans.",
      duration: "Weeks 1 to 4",
      cgCode: "ABM_BES12-Ia-c-1",
    }),
    makeFallbackEntry("g12-s2-abmsim", "Grade 12", "Semester 2", 1, {
      contentStandard: "Demonstrates understanding of enterprise execution, financial tracking, and ethical business stewardship.",
      performanceStandard: "Simulates or operates a micro-enterprise and evaluates profitability and social responsibility.",
      competency: "Execute business simulation operations, record transactions accurately, analyze financial performance ratios, and present an enterprise audit.",
      duration: "Weeks 5 to 8",
      cgCode: "ABM_BES12-Id-h-6",
    }),
  ],
  "g12-s2-tvl-imm": [
    makeFallbackEntry("g12-s2-tvl-imm", "Grade 12", "Semester 2", 0, {
      contentStandard: "Demonstrates understanding of workplace orientation, occupational safety and health (OSH), and industry ethics.",
      performanceStandard: "Complies strictly with workplace safety, PPE, and professional conduct standards.",
      competency: "Apply workplace OSH procedures, hazard identification, and professional work ethics during TVL industry immersion.",
      duration: "Weeks 1 to 2",
      cgCode: "TVL_WI12-Ia-1",
    }),
    makeFallbackEntry("g12-s2-tvl-imm", "Grade 12", "Semester 2", 1, {
      contentStandard: "Demonstrates understanding of TESDA NC II technical task execution and quality assurance.",
      performanceStandard: "Performs supervised technical-vocational operations meeting industry standards.",
      competency: "Operate specialized tools and equipment properly and execute assigned technical services accurately.",
      duration: "Weeks 3 to 6",
      cgCode: "TVL_WI12-Ib-2",
    }),
    makeFallbackEntry("g12-s2-tvl-imm", "Grade 12", "Semester 2", 2, {
      contentStandard: "Demonstrates understanding of workplace communication, teamwork, and portfolio reflection.",
      performanceStandard: "Documents industry outputs and evaluates readiness for employment or entrepreneurship.",
      competency: "Compile a daily work immersion logbook, reflect on technical growth, and present a culminating competency portfolio.",
      duration: "Weeks 7 to 8",
      cgCode: "TVL_WI12-Ic-3",
    }),
  ],
  "g12-s1-sp-fsrl": [
    makeFallbackEntry("g12-s1-sp-fsrl", "Grade 12", "Semester 1", 0, {
      contentStandard: "Demonstrates understanding of leadership styles, ethics, and group dynamics in sports and recreation.",
      performanceStandard: "Demonstrates effective leadership and communication in organizing team activities.",
      competency: "Explain principles and styles of fitness, sports, and recreation leadership and ethical team management.",
      duration: "Weeks 1 to 2",
      cgCode: "SP_FSRL12-Ia-1",
    }),
    makeFallbackEntry("g12-s1-sp-fsrl", "Grade 12", "Semester 1", 1, {
      contentStandard: "Demonstrates understanding of community fitness needs assessment and inclusive program planning.",
      performanceStandard: "Designs safe, inclusive fitness and community recreation programs.",
      competency: "Assess community recreation needs, manage risk and logistics, and design structured sports and recreation events.",
      duration: "Weeks 3 to 5",
      cgCode: "SP_FSRL12-Ib-2",
    }),
    makeFallbackEntry("g12-s1-sp-fsrl", "Grade 12", "Semester 1", 2, {
      contentStandard: "Demonstrates understanding of event facilitation and post-program evaluation.",
      performanceStandard: "Leads and evaluates a community fitness or recreation program.",
      competency: "Facilitate a community sports or recreation activity and evaluate participant safety, engagement, and program outcomes.",
      duration: "Weeks 6 to 8",
      cgCode: "SP_FSRL12-Ic-3",
    }),
  ],
  "g12-s2-sp-ftep": [
    makeFallbackEntry("g12-s2-sp-ftep", "Grade 12", "Semester 2", 0, {
      contentStandard: "Demonstrates understanding of pre-participation health screening and standardized fitness testing protocols.",
      performanceStandard: "Administers valid health-related and skill-related fitness assessments safely.",
      competency: "Conduct pre-exercise health screening (PAR-Q) and administer standardized cardiovascular, strength, flexibility, and agility tests.",
      duration: "Weeks 1 to 3",
      cgCode: "SP_FTEP12-Ia-1",
    }),
    makeFallbackEntry("g12-s2-sp-ftep", "Grade 12", "Semester 2", 1, {
      contentStandard: "Demonstrates understanding of FITT principles, progressive overload, and specificity.",
      performanceStandard: "Interprets fitness data to prescribe tailored exercise programs.",
      competency: "Analyze baseline fitness test metrics and design individualized FITT-based exercise programs for varied populations.",
      duration: "Weeks 4 to 6",
      cgCode: "SP_FTEP12-Ib-2",
    }),
    makeFallbackEntry("g12-s2-sp-ftep", "Grade 12", "Semester 2", 2, {
      contentStandard: "Demonstrates understanding of periodization, recovery, and program monitoring.",
      performanceStandard: "Monitors training load and adjusts exercise prescriptions safely.",
      competency: "Monitor physiological responses to training and adjust exercise volume and intensity across macrocycles and microcycles.",
      duration: "Weeks 7 to 8",
      cgCode: "SP_FTEP12-Ic-3",
    }),
  ],
  "g12-s2-sp-appr": [
    makeFallbackEntry("g12-s2-sp-appr", "Grade 12", "Semester 2", 0, {
      contentStandard: "Demonstrates understanding of off-campus sports workplace standards, safety, and athlete welfare.",
      performanceStandard: "Follows host organization protocols, child protection, and safety policies.",
      competency: "Observe professional ethics, safety protocols, and host facility guidelines during off-campus sports apprenticeship.",
      duration: "Weeks 1 to 2",
      cgCode: "SP_APPR12-Ia-1",
    }),
    makeFallbackEntry("g12-s2-sp-appr", "Grade 12", "Semester 2", 1, {
      contentStandard: "Demonstrates understanding of coaching assistance, officiating, and sports facility operations.",
      performanceStandard: "Executes off-campus coaching or event management tasks under mentor supervision.",
      competency: "Assist in training session delivery, officiating, or sports facility operations and evaluate performance with a field mentor.",
      duration: "Weeks 3 to 8",
      cgCode: "SP_APPR12-Ib-2",
    }),
  ],
  "g11-s1-tvl-agri1": [
    makeFallbackEntry("g11-s1-tvl-agri1", "Grade 11", "Semester 1", 0, {
      contentStandard: "Demonstrates understanding of agricultural tools, implements, and nursery preparation (TESDA ACP NC II).",
      performanceStandard: "Prepares nursery facilities, growing media, and tools safely.",
      competency: "Select and maintain agricultural tools/equipment and prepare nursery beds, seedboxes, and growing media.",
      duration: "Weeks 1 to 4",
      cgCode: "AFA_ACP11-Ia-1",
    }),
    makeFallbackEntry("g11-s1-tvl-agri1", "Grade 11", "Semester 1", 1, {
      contentStandard: "Demonstrates understanding of land preparation, seed selection, and planting methods.",
      performanceStandard: "Performs proper tillage, seed testing, and transplanting techniques.",
      competency: "Perform land clearing, plowing, harrowing, seed germination testing, and direct seeding or transplanting.",
      duration: "Weeks 5 to 8",
      cgCode: "AFA_ACP11-Ib-2",
    }),
    makeFallbackEntry("g11-s1-tvl-agri1", "Grade 11", "Semester 1", 2, {
      contentStandard: "Demonstrates understanding of crop care, irrigation, fertilization, and Integrated Pest Management (IPM).",
      performanceStandard: "Applies Good Agricultural Practices (GAP) in maintaining growing crops.",
      competency: "Carry out irrigation, organic/inorganic fertilization, weeding, and safe Integrated Pest Management (IPM).",
      duration: "Weeks 9 to 12",
      cgCode: "AFA_ACP11-Ic-3",
    }),
    makeFallbackEntry("g11-s1-tvl-agri1", "Grade 11", "Semester 1", 3, {
      contentStandard: "Demonstrates understanding of maturity indices, harvesting, and post-harvest handling.",
      performanceStandard: "Harvests and grades crops minimizing post-harvest losses.",
      competency: "Determine crop maturity indices, perform proper harvesting, and execute sorting, grading, and post-harvest storage.",
      duration: "Weeks 13 to 16",
      cgCode: "AFA_ACP11-Id-4",
    }),
  ],
  "g11-s2-tvl-animal": [
    makeFallbackEntry("g11-s2-tvl-animal", "Grade 11", "Semester 2", 0, {
      contentStandard: "Demonstrates understanding of poultry and swine housing design, equipment, and sanitation.",
      performanceStandard: "Prepares clean, well-ventilated housing and brooding facilities.",
      competency: "Maintain poultry and swine housing, feeders, waterers, and brooding equipment following biosecurity standards.",
      duration: "Weeks 1 to 4",
      cgCode: "AFA_AP11-Ia-1",
    }),
    makeFallbackEntry("g11-s2-tvl-animal", "Grade 11", "Semester 2", 1, {
      contentStandard: "Demonstrates understanding of stock selection, brooding, and growing management.",
      performanceStandard: "Selects healthy stocks and regulates brooding temperature and lighting.",
      competency: "Select quality day-old chicks or piglets, perform brooding management, and monitor growth stages.",
      duration: "Weeks 5 to 8",
      cgCode: "AFA_AP11-Ib-2",
    }),
    makeFallbackEntry("g11-s2-tvl-animal", "Grade 11", "Semester 2", 2, {
      contentStandard: "Demonstrates understanding of animal nutrition, feed formulation, and herd health.",
      performanceStandard: "Implements feeding schedules and disease prevention protocols.",
      competency: "Compute feed rations, execute feeding programs, administer basic herd health/vaccination schedules, and maintain production records.",
      duration: "Weeks 9 to 16",
      cgCode: "AFA_AP11-Ic-3",
    }),
  ],
  "g12-s1-tvl-aqua": [
    makeFallbackEntry("g12-s1-tvl-aqua", "Grade 12", "Semester 1", 0, {
      contentStandard: "Demonstrates understanding of aquaculture pond/cage site selection, preparation, and liming.",
      performanceStandard: "Prepares aquaculture ponds, tanks, or cages for stocking.",
      competency: "Prepare aquaculture grow-out facilities including draining, drying, predator eradication, liming, and fertilization.",
      duration: "Weeks 1 to 4",
      cgCode: "AFA_AQ12-Ia-1",
    }),
    makeFallbackEntry("g12-s1-tvl-aqua", "Grade 12", "Semester 1", 1, {
      contentStandard: "Demonstrates understanding of water quality parameters and stocking density.",
      performanceStandard: "Monitors and maintains optimal dissolved oxygen, pH, salinity, and temperature.",
      competency: "Acclimatize and stock fingerlings properly and monitor water quality parameters regularly.",
      duration: "Weeks 5 to 10",
      cgCode: "AFA_AQ12-Ib-2",
    }),
    makeFallbackEntry("g12-s1-tvl-aqua", "Grade 12", "Semester 1", 2, {
      contentStandard: "Demonstrates understanding of fish nutrition, feeding computation, and harvesting.",
      performanceStandard: "Executes feeding rates and safe harvesting/post-harvest handling.",
      competency: "Compute daily feed rations based on average body weight (ABW), manage fish health, and perform safe harvesting and icing.",
      duration: "Weeks 11 to 16",
      cgCode: "AFA_AQ12-Ic-3",
    }),
  ],
  "g11-s2-tvl-bread": [
    makeFallbackEntry("g11-s2-tvl-bread", "Grade 11", "Semester 2", 0, {
      contentStandard: "Demonstrates understanding of baking ingredients, baker's percentages, and equipment (TESDA BPP NC II).",
      performanceStandard: "Measures and prepares baking ingredients and ovens accurately.",
      competency: "Select, measure, and weigh baking ingredients accurately and operate bakery tools and ovens safely.",
      duration: "Weeks 1 to 4",
      cgCode: "HE_BPP11-Ia-1",
    }),
    makeFallbackEntry("g11-s2-tvl-bread", "Grade 11", "Semester 2", 1, {
      contentStandard: "Demonstrates understanding of yeast bread and pastry production methods.",
      performanceStandard: "Prepares and bakes breads and pastries to industry quality standards.",
      competency: "Prepare, knead, ferment, shape, and bake yeast breads and laminated/shortcrust pastries.",
      duration: "Weeks 5 to 10",
      cgCode: "HE_BPP11-Ib-2",
    }),
    makeFallbackEntry("g11-s2-tvl-bread", "Grade 11", "Semester 2", 2, {
      contentStandard: "Demonstrates understanding of gateaux, tortes, cakes, petit fours, and food safety.",
      performanceStandard: "Prepares, decorates, and stores cakes and petit fours hygienically.",
      competency: "Prepare sponge/butter cakes, frostings, and petit fours and apply proper packaging, labeling, and food storage.",
      duration: "Weeks 11 to 16",
      cgCode: "HE_BPP11-Ic-3",
    }),
  ],
  "g12-s1-tvl-fbs": [
    makeFallbackEntry("g12-s1-tvl-fbs", "Grade 12", "Semester 1", 0, {
      contentStandard: "Demonstrates understanding of dining room preparation, table appointments, and napkin folding (TESDA FBS NC II).",
      performanceStandard: "Sets up dining areas and table settings accurately.",
      competency: "Prepare dining rooms, polish tableware, fold napkins, and set up formal and casual table appointments.",
      duration: "Weeks 1 to 4",
      cgCode: "HE_FBS12-Ia-1",
    }),
    makeFallbackEntry("g12-s1-tvl-fbs", "Grade 12", "Semester 1", 1, {
      contentStandard: "Demonstrates understanding of guest reception, menu knowledge, and order taking.",
      performanceStandard: "Welcomes guests warmly and records food/beverage orders accurately.",
      competency: "Welcome and seat guests, present menus, recommend pairings, and take food and beverage orders accurately.",
      duration: "Weeks 5 to 10",
      cgCode: "HE_FBS12-Ib-2",
    }),
    makeFallbackEntry("g12-s1-tvl-fbs", "Grade 12", "Semester 1", 2, {
      contentStandard: "Demonstrates understanding of table service sequence, room service, and complaint resolution.",
      performanceStandard: "Delivers professional table service and resolves guest concerns gracefully.",
      competency: "Serve food and beverage orders, provide room service, process billing, and handle guest complaints professionally.",
      duration: "Weeks 11 to 16",
      cgCode: "HE_FBS12-Ic-3",
    }),
  ],
  "g12-s2-tvl-tour": [
    makeFallbackEntry("g12-s2-tvl-tour", "Grade 12", "Semester 2", 0, {
      contentStandard: "Demonstrates understanding of Philippine tourism geography, destinations, and cultural heritage.",
      performanceStandard: "Identifies key tourism products and regional attractions.",
      competency: "Operate tourism information systems and match Philippine destinations and cultural attractions to traveler profiles.",
      duration: "Weeks 1 to 6",
      cgCode: "HE_TPS12-Ia-1",
    }),
    makeFallbackEntry("g12-s2-tvl-tour", "Grade 12", "Semester 2", 1, {
      contentStandard: "Demonstrates understanding of tourism marketing, itinerary design, and sustainable promotion.",
      performanceStandard: "Creates effective tourism promotion materials and tour packages.",
      competency: "Develop sustainable tour itineraries, prepare promotional collaterals, and apply ethical tourism customer service.",
      duration: "Weeks 7 to 16",
      cgCode: "HE_TPS12-Ib-2",
    }),
  ],
  "g12-s2-tvl-house": [
    makeFallbackEntry("g12-s2-tvl-house", "Grade 12", "Semester 2", 0, {
      contentStandard: "Demonstrates understanding of housekeeping services, guest room cleaning, and bed making (TESDA NC II).",
      performanceStandard: "Prepares guest rooms to hotel sanitation and presentation standards.",
      competency: "Prepare housekeeping carts, clean and sanitize guest rooms and bathrooms, and perform standard bed making.",
      duration: "Weeks 1 to 6",
      cgCode: "HE_HSK12-Ia-1",
    }),
    makeFallbackEntry("g12-s2-tvl-house", "Grade 12", "Semester 2", 1, {
      contentStandard: "Demonstrates understanding of public area cleaning, laundry/valet service, and lost-and-found procedures.",
      performanceStandard: "Maintains public areas and handles guest laundry safely.",
      competency: "Clean public hospitality areas, launder and press linens/guest garments safely, and deliver valet and housekeeping requests.",
      duration: "Weeks 7 to 16",
      cgCode: "HE_HSK12-Ib-2",
    }),
  ],
  "g12-s1-tvl-anim": [
    makeFallbackEntry("g12-s1-tvl-anim", "Grade 12", "Semester 1", 0, {
      contentStandard: "Demonstrates understanding of the 12 principles of animation, storyboarding, and model sheets (TESDA NC II).",
      performanceStandard: "Produces clean-up drawings aligned with character model sheets.",
      competency: "Apply the 12 principles of animation, interpret exposure sheets, and produce clean-up key drawings.",
      duration: "Weeks 1 to 6",
      cgCode: "ICT_ANIM12-Ia-1",
    }),
    makeFallbackEntry("g12-s1-tvl-anim", "Grade 12", "Semester 1", 1, {
      contentStandard: "Demonstrates understanding of traditional/digital in-betweening, timing charts, and compositing.",
      performanceStandard: "Creates smooth in-between frames and exports digital 2D animation sequences.",
      competency: "Create in-between drawings adhering to timing charts, apply digital ink-and-paint, and export rendered animation sequences.",
      duration: "Weeks 7 to 16",
      cgCode: "ICT_ANIM12-Ib-2",
    }),
  ],
  "g12-s2-tvl-prog": [
    makeFallbackEntry("g12-s2-tvl-prog", "Grade 12", "Semester 2", 0, {
      contentStandard: "Demonstrates understanding of problem analysis, algorithms, flowcharts, and core programming syntax.",
      performanceStandard: "Translates computational problems into structured algorithms and clean code.",
      competency: "Design algorithms using pseudocode/flowcharts and implement control structures, functions, and arrays.",
      duration: "Weeks 1 to 5",
      cgCode: "ICT_PROG12-Ia-1",
    }),
    makeFallbackEntry("g12-s2-tvl-prog", "Grade 12", "Semester 2", 1, {
      contentStandard: "Demonstrates understanding of object-oriented programming (OOP) principles and data structures.",
      performanceStandard: "Builds modular OOP applications with encapsulation, inheritance, and polymorphism.",
      competency: "Implement classes, interfaces, collections, and exception handling in modular software applications.",
      duration: "Weeks 6 to 10",
      cgCode: "ICT_PROG12-Ib-2",
    }),
    makeFallbackEntry("g12-s2-tvl-prog", "Grade 12", "Semester 2", 2, {
      contentStandard: "Demonstrates understanding of relational databases, UI integration, and software testing.",
      performanceStandard: "Connects applications to persistent storage and validates correctness via tests.",
      competency: "Design normalized relational schemas, execute CRUD operations securely, and perform unit/integration testing and debugging.",
      duration: "Weeks 11 to 16",
      cgCode: "ICT_PROG12-Ic-3",
    }),
  ],
};

/**
 * Generates deterministic, non-empty fallback MelcEntry records from the subject's
 * DepEd scope metadata if no explicit MELC file table or curated fallback exists.
 */
export function buildFallbackEntriesFromScope(subject: Subject): MelcEntry[] {
  const parsedJhs = parseJhsSlug(subject.slug);
  const baseKey = parsedJhs.isJhs
    ? parsedJhs.abbr
    : subject.code.split("-").slice(2).join("-") || subject.code;

  const scope = BASE_SCOPE_REGISTRY[baseKey];
  const competencies = scope?.competencies ?? [
    `Demonstrate understanding of core principles and standards in ${subject.name}`,
    `Apply structured analytical methods and problem solving in ${subject.name}`,
    `Evaluate real-world Philippine contexts and outputs in ${subject.name}`,
  ];
  const description =
    scope?.description ??
    `Core DepEd K-12 and MATATAG curriculum standards for ${subject.name}.`;

  return competencies.map((comp, idx) =>
    makeFallbackEntry(subject.slug, subject.grade, subject.term, idx, {
      contentStandard: description,
      performanceStandard: `Applies ${subject.name} competencies to authentic assessments and real-world tasks.`,
      competency: comp,
      duration: `Weeks ${idx * 2 + 1}-${idx * 2 + 2}`,
      cgCode: `${baseKey}-${idx + 1}`,
    })
  );
}
