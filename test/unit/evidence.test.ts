// Every case of the prototype has client evidence, or a reason in
// evidence/modules.json why no client can reach it. It only reads names: the
// end-to-end tests say whether the evidence is good.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";

import { buildMatrix } from "../../engine/scripts/review-evidence/matrix.ts";
import type { ModuleConfig } from "../../engine/scripts/review-evidence/matrix.ts";

const read = (path: string) => readFileSync(path, "utf8");
const { modules }: { readonly modules: readonly ModuleConfig[] } = JSON.parse(
  read("evidence/modules.json"),
);

describe("evidence of the prototype's cases", () => {
  for (const module of buildMatrix(modules, read)) {
    test(`${module.name}: each case is shown, or has a reason`, () => {
      const cases = new Set(module.cases.map(({ id }) => id));
      const oldReasons = Object.keys(module.unreachable).filter(
        (id) => !cases.has(id),
      );
      assert.deepEqual(module.missingClient ?? [], []);
      assert.deepEqual(module.unknownClientIds, []);
      assert.deepEqual(oldReasons, []);
    });
  }
});
