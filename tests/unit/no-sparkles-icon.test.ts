import fs from "fs";
import path from "path";

function walkFiles(dir: string, acc: string[] = []): string[] {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, acc);
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      acc.push(full);
    }
  }
  return acc;
}

describe("Site-Wide Zero Sparkles Icon Policy (FR-012 / SC-010)", () => {
  it("contains zero imports or JSX references to Sparkles across app/, features/, and shared/", () => {
    const roots = ["app", "features", "shared"];
    const offenders: Array<{ file: string; line: number; text: string }> = [];

    for (const root of roots) {
      const files = walkFiles(path.join(process.cwd(), root));
      for (const file of files) {
        const content = fs.readFileSync(file, "utf-8");
        if (!/\bSparkles\b/.test(content)) continue;
        const lines = content.split(/\r?\n/);
        lines.forEach((line, idx) => {
          if (/\bSparkles\b/.test(line)) {
            offenders.push({
              file: path.relative(process.cwd(), file),
              line: idx + 1,
              text: line.trim(),
            });
          }
        });
      }
    }

    expect(offenders).toEqual([]);
  });
});
