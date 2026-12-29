// Which files each kind is. The rules are the ones of the engine's repository.
import globals from "globals";

import { lintRules } from "./engine/eslint.shared.js";

const CORE_IMPORTS =
  "The core also runs in a browser: it imports only the engine and its own files.";
/** What Node has and a browser lacks, such as process and Buffer. */
const NODE_ONLY_GLOBALS = Object.keys(globals.node).filter(
  (name) => !Object.hasOwn(globals.browser, name),
);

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
  {
    // An app plays with the core in its own page, so nothing of Node or of the
    // terminal may come in. Everything else is refused, not only a list of
    // names, so a new folder or package is refused too.
    files: ["src/core/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^(?!mystery-game-engine$|\\./[a-z-]+\\.ts$)",
              message: CORE_IMPORTS,
            },
          ],
        },
      ],
      "no-restricted-syntax": [
        "error",
        { selector: "ImportExpression", message: CORE_IMPORTS },
      ],
      "no-restricted-globals": ["error", ...NODE_ONLY_GLOBALS],
    },
  },
];
