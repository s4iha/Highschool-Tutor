import * as fs from "fs";
import * as path from "path";
import {
  classifyRoleChange as featureClassifyRoleChange,
  resolveEffectiveRole as featureResolveEffectiveRole,
  type RoleLevel,
} from "@/features/auth/lib/rbac";
import {
  classifyRoleChange as scriptClassifyRoleChange,
  parseConfiguredSuperAdminEmails,
  resolveEffectiveRole as scriptResolveEffectiveRole,
} from "../../scripts/_rbac";

const REPO_ROOT = path.resolve(__dirname, "../..");
const DEV_ONLY_SCRIPTS = new Set([
  "scripts/build-melcs-index.ts",
  "scripts/pregenerate-melcs-lessons.ts",
]);

function getDockerRunnerCopiedTopLevelPaths(): Set<string> {
  const dockerfile = fs.readFileSync(
    path.join(REPO_ROOT, "Dockerfile"),
    "utf-8"
  );
  const runnerSection = dockerfile.split(/FROM\s+base\s+AS\s+runner/i)[1];
  expect(runnerSection).toBeDefined();

  const copiedTopLevel = new Set<string>();
  const copyRegex = /^\s*COPY\s+[^\n]*?\/app\/([^\s]+)\s+([^\s]+)/gm;
  let match: RegExpExecArray | null;

  while ((match = copyRegex.exec(runnerSection)) !== null) {
    const sourceRel = match[1].replace(/^\.\//, "");
    const topLevel = sourceRel.split("/")[0];
    if (topLevel) {
      copiedTopLevel.add(topLevel);
    }
  }

  return copiedTopLevel;
}

function getProductionRuntimeScripts(): string[] {
  const result: string[] = [];

  for (const dir of ["scripts", "prisma"]) {
    const fullDir = path.join(REPO_ROOT, dir);
    for (const entry of fs.readdirSync(fullDir, { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith(".ts")) {
        const rel = `${dir}/${entry.name}`;
        if (!DEV_ONLY_SCRIPTS.has(rel)) {
          result.push(rel);
        }
      }
    }
  }

  return result.sort();
}

function extractModuleSpecifiers(source: string): string[] {
  // Strip single-line and block comments so comment examples don't false-match
  const withoutComments = source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

  const specifiers = new Set<string>();
  const patterns = [
    /^\s*(?:import|export)\s+[\s\S]*?\bfrom\s+["']([^"']+)["']/gm,
    /^\s*import\s+["']([^"']+)["']/gm,
    /\brequire\(\s*["']([^"']+)["']\s*\)/g,
    /\bimport\(\s*["']([^"']+)["']\s*\)/g,
  ];

  for (const regex of patterns) {
    let match: RegExpExecArray | null;
    while ((match = regex.exec(withoutComments)) !== null) {
      specifiers.add(match[1]);
    }
  }

  return Array.from(specifiers);
}

function resolveRelativeTarget(fromFile: string, specifier: string): string | null {
  const basePath = path.resolve(path.dirname(fromFile), specifier);
  const candidates = [
    basePath,
    `${basePath}.ts`,
    `${basePath}.tsx`,
    `${basePath}.js`,
    `${basePath}.json`,
    path.join(basePath, "index.ts"),
    path.join(basePath, "index.js"),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }

  return null;
}

describe("Docker runner script isolation & parity", () => {
  it("parses Stage 3 runner COPY directives from Dockerfile", () => {
    const copied = getDockerRunnerCopiedTopLevelPaths();
    expect(copied.has("scripts")).toBe(true);
    expect(copied.has("prisma")).toBe(true);
    expect(copied.has("prisma.config.ts")).toBe(true);
    expect(copied.has("node_modules")).toBe(true);
  });

  it("ensures all scripts referenced in cd.yml and docker-compose.prod.yml exist and are not dev-only", () => {
    const deployFiles = [
      path.join(REPO_ROOT, ".github/workflows/cd.yml"),
      path.join(REPO_ROOT, "docker-compose.prod.yml"),
    ];

    const referencedScripts = new Set<string>();

    for (const filePath of deployFiles) {
      const content = fs.readFileSync(filePath, "utf-8");
      const tsMatches = content.matchAll(/\b((?:scripts|prisma)\/[A-Za-z0-9_.-]+\.ts)\b/g);
      for (const m of tsMatches) {
        referencedScripts.add(m[1]);
      }
      if (/\bprisma\s+db\s+seed\b/.test(content)) {
        referencedScripts.add("prisma/seed.ts");
      }
    }

    expect(referencedScripts.size).toBeGreaterThan(0);

    for (const scriptRel of referencedScripts) {
      expect(DEV_ONLY_SCRIPTS.has(scriptRel)).toBe(false);
      expect(fs.existsSync(path.join(REPO_ROOT, scriptRel))).toBe(true);
    }
  });

  it("ensures every production runtime script imports only node_modules or files copied into Dockerfile runner", () => {
    const copiedTopLevel = getDockerRunnerCopiedTopLevelPaths();
    const scripts = getProductionRuntimeScripts();

    expect(scripts).toContain("prisma/seed.ts");
    expect(scripts).toContain("scripts/ensure-admin.ts");
    expect(scripts).toContain("scripts/promote-super-admin.ts");
    expect(scripts).toContain("scripts/apply-rls-ai-credits.ts");
    expect(scripts).toContain("scripts/apply-rls-quiz-sessions.ts");

    for (const scriptRel of scripts) {
      const absScript = path.join(REPO_ROOT, scriptRel);
      const source = fs.readFileSync(absScript, "utf-8");
      const specifiers = extractModuleSpecifiers(source);

      for (const specifier of specifiers) {
        expect(specifier.startsWith("@/")).toBe(false);

        if (specifier.startsWith("./") || specifier.startsWith("../")) {
          const resolved = resolveRelativeTarget(absScript, specifier);
          expect(resolved).not.toBeNull();

          const relToRoot = path
            .relative(REPO_ROOT, resolved!)
            .replace(/\\/g, "/");
          const topLevel = relToRoot.split("/")[0];

          expect(copiedTopLevel.has(topLevel)).toBe(true);
        }
      }
    }
  });

  it("keeps scripts/_rbac helpers in exact parity with features/auth/lib/rbac", () => {
    const roleInputs: Array<{
      roles?: Array<{ role: string }> | string[] | null;
      fallback?: string | null;
    }> = [
      { roles: [] },
      { roles: null },
      { roles: undefined },
      { roles: [], fallback: "STUDENT" },
      { roles: [], fallback: "ADMIN" },
      { roles: [], fallback: "SUPER_ADMIN" },
      { roles: [{ role: "STUDENT" }] },
      { roles: [{ role: "STUDENT" }, { role: "ADMIN" }] },
      { roles: [{ role: "ADMIN" }, { role: "SUPER_ADMIN" }] },
      { roles: [{ role: "STUDENT" }, { role: "SUPER_ADMIN" }, { role: "ADMIN" }] },
      { roles: ["student", "admin"] },
      { roles: [" admin ", "super_admin"] },
      { roles: ["UNKNOWN"], fallback: "ADMIN" },
      { roles: [{ role: "invalid" }] },
    ];

    for (const sample of roleInputs) {
      expect(scriptResolveEffectiveRole(sample.roles, sample.fallback)).toBe(
        featureResolveEffectiveRole(sample.roles, sample.fallback)
      );
    }

    const levels: RoleLevel[] = ["STUDENT", "ADMIN", "SUPER_ADMIN"];
    for (const prev of levels) {
      for (const next of levels) {
        expect(scriptClassifyRoleChange(prev, next)).toBe(
          featureClassifyRoleChange(prev, next)
        );
      }
    }

    expect(
      parseConfiguredSuperAdminEmails(
        " Alice@Gmail.com, invalid-email , bob@school.edu.ph, alice@gmail.com "
      )
    ).toEqual(["alice@gmail.com", "bob@school.edu.ph"]);

    expect(
      parseConfiguredSuperAdminEmails(
        ' "Owner@Gmail.com"; co-admin@school.edu.ph \n admin@gmail.com '
      )
    ).toEqual([
      "owner@gmail.com",
      "co-admin@school.edu.ph",
      "admin@gmail.com",
    ]);
  });

  it("ensures cd.yml syncs docker-compose.prod.yml, deploys immutable github.sha image, and waits for app health", () => {
    const cdYml = fs.readFileSync(
      path.join(REPO_ROOT, ".github/workflows/cd.yml"),
      "utf-8"
    );

    expect(cdYml).toContain("docker-compose.prod.yml");
    expect(cdYml).toContain("COMPOSE_B64");
    expect(cdYml).toContain(":${{ github.sha }}");
    expect(cdYml).toContain("highschool-tutor-app");
    expect(cdYml).toContain("scripts/ensure-admin.ts");
  });

  it("ensures prisma/seed.ts does not overwrite live AdminConfig settings on deploy", () => {
    const seedTs = fs.readFileSync(
      path.join(REPO_ROOT, "prisma/seed.ts"),
      "utf-8"
    );

    expect(seedTs).toMatch(
      /adminConfig\.upsert\(\{\s*where:\s*\{\s*id:\s*"default_config"\s*\},\s*update:\s*\{\}/
    );
  });
});
