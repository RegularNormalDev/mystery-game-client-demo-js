// Which files each kind is. The rules are the ones of the engine's repository.
import { lintRules } from "./engine/eslint.shared.js";

export default [
  ...lintRules({
    sourceFiles: ["{src,bin,web}/**/*.ts"],
    testFiles: ["test/**/*.ts", "playwright.config.ts"],
    ignores: [
      "engine/",
      "**/node_modules/",
      "test-results/",
      "playwright-report/",
      "report/",
      "results/",
    ],
  }),
  {
    // The web server's only output is its structured JSON log.
    files: ["web/server.ts"],
    rules: { "no-console": ["error", { allow: ["log"] }] },
  },
];
