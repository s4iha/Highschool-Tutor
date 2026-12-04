// Conditional DOM matchers so node-environment unit & integration suites
// run cleanly alongside jsdom React component suites.
if (typeof window !== "undefined") {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require("@testing-library/jest-dom");
}
