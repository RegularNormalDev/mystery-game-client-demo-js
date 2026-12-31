import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { validateSeed } from "mystery-game-engine";

import { drawShortSeed, seedOf } from "../../../../src/shared/game/seed.ts";

const VALID = { status: "Valid" };

describe("seedOf", () => {
  test("fills a short seed up with zeros, always in the same way", () => {
    assert.equal(seedOf("7"), `${"0".repeat(63)}7`);
    assert.equal(seedOf("007"), seedOf("7"));
    assert.deepEqual(validateSeed(seedOf("7")), VALID);
  });

  test("keeps a full seed as it was typed, so the game repeats", () => {
    const full = "0123456789abcdef".repeat(4);
    assert.equal(seedOf(full), full);
  });

  test("passes on a seed the engine will refuse, so the engine says why", () => {
    for (const refused of ["abc", "1".repeat(65)]) {
      assert.equal(seedOf(refused), refused);
      assert.notDeepEqual(validateSeed(refused), VALID);
    }
  });

  test("draws a full seed the engine accepts when none was typed", () => {
    const seeds = Array.from({ length: 20 }, () => seedOf(undefined));
    for (const seed of seeds) {
      assert.deepEqual(validateSeed(seed), VALID);
    }
    assert.equal(new Set(seeds).size, seeds.length);
  });
});

describe("drawShortSeed", () => {
  test("is short enough to type again, and the engine accepts it", () => {
    for (let draw = 0; draw < 200; draw += 1) {
      const seed = drawShortSeed();
      assert.match(seed, /^[1-9]\d{0,5}$/);
      assert.deepEqual(validateSeed(seedOf(seed)), VALID);
    }
  });
});
