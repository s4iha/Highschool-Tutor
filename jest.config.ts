/* eslint-disable @typescript-eslint/no-require-imports */
const nextJest = require("next/jest");

const createJestConfig = nextJest({
  dir: "./",
});

const sharedModuleNameMapper = {
  "^@/(.*)$": "<rootDir>/$1",
};

const sharedIgnore = [
  "<rootDir>/.next/",
  "<rootDir>/node_modules/",
  "<rootDir>/tests/e2e/",
];

/** @type {import('jest').Config} */
module.exports = async () => {
  const baseUnitConfig = await createJestConfig({
    displayName: "unit",
    testEnvironment: "node",
    setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
    moduleNameMapper: sharedModuleNameMapper,
    modulePathIgnorePatterns: ["<rootDir>/.next/"],
    testPathIgnorePatterns: sharedIgnore,
    testMatch: [
      "<rootDir>/tests/unit/**/*.test.{ts,tsx}",
      "<rootDir>/__tests__/**/*.test.{ts,tsx}",
    ],
  })();

  const baseIntegrationConfig = await createJestConfig({
    displayName: "integration",
    testEnvironment: "node",
    setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
    moduleNameMapper: sharedModuleNameMapper,
    modulePathIgnorePatterns: ["<rootDir>/.next/"],
    testPathIgnorePatterns: sharedIgnore,
    testMatch: ["<rootDir>/tests/integration/**/*.integration.test.{ts,tsx}"],
  })();

  return {
    projects: [baseUnitConfig, baseIntegrationConfig],
  };
};
