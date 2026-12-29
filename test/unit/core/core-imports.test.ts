// The lint rule that keeps the core ready for a browser, tried on code that
// breaks it: a rule that never fails would not be noticed.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { ESLint } from "eslint";

const RESTRICTIONS = [
  "no-restricted-imports",
  "no-restricted-syntax",
  "no-restricted-globals",
];
const eslint = new ESLint();

/** @returns The restrictions this code breaks. */
async function brokenBy(
  code: string,
  filePath = "src/core/tried-out.ts",
): Promise<readonly (string | null)[]> {
  const results = await eslint.lintText(`${code}\n`, { filePath });
  return results
    .flatMap(({ messages }) => messages.map(({ ruleId }) => ruleId))
    .filter((ruleId) => ruleId === null || RESTRICTIONS.includes(ruleId));
}

describe("a file of the core", () => {
  for (const [what, code] of [
    ["Node", 'export { readFileSync } from "node:fs";'],
    ["Node without its prefix", 'export { readFileSync } from "fs";'],
    ["a type of Node", 'export type { Readable } from "node:stream";'],
    [
      "the terminal",
      'export { TIME_UP } from "../shared/terminal/key-terminal.ts";',
    ],
    ["the texts", 'export { text } from "../shared/view/texts.ts";'],
    [
      "a type of the program",
      'export type { CommandContext } from "../program/commands.ts";',
    ],
    ["another package", 'export { WebSocket } from "ws";'],
    [
      "the files of the engine",
      'export { copyOf } from "mystery-game-engine/src/shared/copy.ts";',
    ],
  ] as const) {
    test(`may not import ${what}`, async () => {
      assert.deepEqual(await brokenBy(code), ["no-restricted-imports"]);
    });
  }

  test("may not import anything later, while it runs", async () => {
    const code = 'export const later = import("node:fs");';
    assert.deepEqual(await brokenBy(code), ["no-restricted-syntax"]);
  });

  test("may not use what only Node has", async () => {
    const code = "export const seed = process.env.SEED;";
    assert.deepEqual(await brokenBy(code), ["no-restricted-globals"]);
  });

  test("may import the engine and its own files", async () => {
    const code = [
      'export { Hidden } from "mystery-game-engine";',
      'export { secondsLeft } from "./game-facts.ts";',
    ].join("\n");
    assert.deepEqual(await brokenBy(code), []);
  });

  test("is the only one with these limits", async () => {
    const code = 'export { readFileSync } from "node:fs";';
    assert.deepEqual(await brokenBy(code, "src/program/tried-out.ts"), []);
  });
});
