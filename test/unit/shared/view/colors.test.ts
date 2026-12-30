import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  COLORS,
  NO_COLORS,
  printError,
  printWarning,
} from "../../../../src/shared/view/colors.ts";
import {
  NO_ANIMATION,
  createAnimationSetting,
} from "../../../../src/shared/view/animation.ts";
import { FakeTerminal } from "../../../support/fake-terminal.ts";

describe("colors", () => {
  test("an error is bold red and a warning orange, each reset after", () => {
    assert.equal(
      COLORS.error("Cannot play"),
      "\u001b[1;31mCannot play\u001b[0m",
    );
    assert.equal(
      COLORS.warning("Time is up"),
      "\u001b[38;5;208mTime is up\u001b[0m",
    );
  });

  test("without color the line is as it is", () => {
    assert.equal(NO_COLORS.error("Cannot play"), "Cannot play");
    assert.equal(NO_COLORS.warning("Time is up"), "Time is up");
  });

  test("a pipe and a script never get an escape code", () => {
    const terminal = new FakeTerminal([]);
    printError({ terminal, animation: NO_ANIMATION }, "Cannot play: no");
    printWarning({ terminal, animation: NO_ANIMATION }, "Time is up.");
    assert.deepEqual(terminal.lines, ["Cannot play: no", "Time is up."]);
  });

  test("where a user reads, the lines are painted unless Color is off", () => {
    const setting = createAnimationSetting(0);
    const terminal = new FakeTerminal([]);
    printError({ terminal, animation: setting.current() }, "Cannot play: no");
    setting.setColor(false);
    printError({ terminal, animation: setting.current() }, "Cannot play: no");
    assert.deepEqual(terminal.lines, [
      "\u001b[1;31mCannot play: no\u001b[0m",
      "Cannot play: no",
    ]);
  });

  test("strong words are bold with color, and plain without", () => {
    assert.equal(COLORS.strong("4 · 7"), "\u001b[1m4 · 7\u001b[0m");
    assert.equal(NO_COLORS.strong("4 · 7"), "4 · 7");
  });
});
