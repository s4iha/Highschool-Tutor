import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  {
    files: ["prisma/*.ts", "scripts/*.ts"],
    ignores: [
      "scripts/build-melcs-index.ts",
      "scripts/pregenerate-melcs-lessons.ts",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@/*",
                "../lib/*",
                "../features/*",
                "../app/*",
                "../shared/*",
                "../providers/*",
              ],
              message:
                "Production container scripts must be self-contained. Standalone Docker runner containers do not copy app source directories; use ./_prisma, ./_rbac, or node_modules directly.",
            },
          ],
        },
      ],
    },
  },
]);

export default eslintConfig;
