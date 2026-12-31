import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  anyOf,
  isAnything,
  isFlag,
  isNumber,
  isText,
  listOf,
  oneOf,
  orNull,
  shape,
} from "../../../src/core/message-checks.ts";

describe("the checks of one value", () => {
  test("say what it is", () => {
    assert.deepEqual([7, NaN, Infinity, "7", null].map(isNumber), [
      true,
      false,
      false,
      false,
      false,
    ]);
    assert.deepEqual(["", 7].map(isText), [true, false]);
    assert.deepEqual([false, 0].map(isFlag), [true, false]);
    assert.deepEqual([null, undefined].map(isAnything), [true, false]);
    assert.deepEqual(["a", "c"].map(oneOf(["a", "b"])), [true, false]);
  });
});

describe("the checks made of others", () => {
  test("take null, a list, or one of several", () => {
    assert.deepEqual([null, 1, "1"].map(orNull(isNumber)), [true, true, false]);
    const isEither = anyOf<number | string>(isNumber, isText);
    assert.deepEqual([1, "1", true].map(isEither), [true, true, false]);
    assert.deepEqual([[], [1, 2], [1, "2"], { 0: 1 }].map(listOf(isNumber)), [
      true,
      true,
      false,
      false,
    ]);
  });

  test("an object needs every field as its own", () => {
    const isPlace = shape<{ position: number }>({ position: isNumber });
    const inherited: unknown = Object.create({ position: 1 });
    assert.deepEqual(
      [
        { position: 1 },
        { position: 1, more: "x" },
        { position: "1" },
        {},
        inherited,
        null,
        7,
      ].map(isPlace),
      [true, true, false, false, false, false, false],
    );
  });
});
