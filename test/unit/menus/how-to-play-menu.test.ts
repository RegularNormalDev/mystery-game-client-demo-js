import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { runHowToPlay } from "../../../src/menus/how-to-play-menu.ts";
import { BACK, EXIT } from "../../../src/shared/menu/menu-widget.ts";
import { FakeKeyTerminal } from "../../support/fake-key-terminal.ts";
import { makeContext } from "../../support/menu-session.ts";
import { itemAt } from "../../support/item-at.ts";
import type { Key } from "../../../src/shared/terminal/key-reader.ts";

const session = { makeContext };

describe("How to play", () => {
  test("shows the overview, the settings box, Settings first and the three actions", async () => {
    const terminal = new FakeKeyTerminal(["escape"]);
    assert.equal(await runHowToPlay(terminal, session), BACK);
    const first = itemAt(terminal.frames, 0);
    assert.equal(first[0], "How to play");
    assert.ok(first.some((line) => line.includes("Final Answer Set")));
    assert.ok(first.some((line) => line.startsWith("┌─ Game")));
    assert.ok(first.some((line) => /^│ Position +random/.test(line)));
    const items = first.filter((line) => /^(> | {2})[A-Z]/.test(line));
    assert.deepEqual(items, [
      "> Settings",
      "  Final Answer",
      "  Guess",
      "  Guessing Response",
      "  Back to main menu",
    ]);
    assert.ok(
      first.includes(
        "Sizes, your seat and the seed, shared by the three practices below.",
      ),
    );
  });

  test("invalid shared settings say why under the box, and stay editable", async () => {
    const terminal = new FakeKeyTerminal([
      "enter",
      "down",
      "1",
      "escape",
      "escape",
    ]);
    await runHowToPlay(terminal, session);
    const reason = "Cannot play: at least 2 players are needed";
    const first = itemAt(terminal.frames, 0);
    assert.equal(first.includes(reason), false);
    const settings = terminal.frames.filter(([title]) =>
      title?.includes("settings"),
    );
    assert.ok(settings.at(-1)?.includes(reason));
    assert.ok(
      itemAt(terminal.frames, terminal.frames.length - 1).includes(reason),
    );
  });

  test("the hint changes as Down moves to another action", async () => {
    const terminal = new FakeKeyTerminal(["down", "down", "escape"]);
    await runHowToPlay(terminal, session);
    assert.ok(
      itemAt(terminal.frames, 1).includes(
        "Name the hidden Final Answer Set: right wins, wrong eliminates you.",
      ),
    );
    assert.ok(
      itemAt(terminal.frames, 2).includes(
        "Ask about some items: the other players show one they hold, or skip.",
      ),
    );
  });

  test("Settings change the box, and every practice uses them", async () => {
    const terminal = new FakeKeyTerminal(
      [
        "enter", // Settings
        "right", // Global Item Set 11
        "escape", // back to How to play
        "down",
        "down", // Guess
        "enter", // starts at once
        "escape", // returns from the end
        "interrupt",
      ],
      ["guess 1 2 3"],
    );
    assert.equal(await runHowToPlay(terminal, session), EXIT);
    const box = itemAt(terminal.frames, -1).find((line) =>
      line.startsWith("│ Global Item Set"),
    );
    assert.match(box ?? "", /Global Item Set +11/);
    assert.ok(
      terminal.lines.some((line) =>
        line.startsWith("Repeat: mystery play-guess --global 11"),
      ),
    );
  });

  test("a practice starts at once, with its welcome, and Back returns here", async () => {
    const terminal = new FakeKeyTerminal(
      ["down", "down", "enter", "escape", "escape"],
      ["guess 1 2 3"],
    );
    assert.equal(await runHowToPlay(terminal, session), BACK);
    assert.ok(
      terminal.lines.some((line) => line.startsWith("Practice the guess")),
    );
    assert.equal(itemAt(terminal.frames, -1)[0], "How to play");
  });

  test("Guessing Response refuses position 1 with the reason", async () => {
    const terminal = new FakeKeyTerminal(
      [
        "enter", // Settings
        ...Array<Key>(4).fill("down"), // Position
        "1",
        "escape",
        ...Array<Key>(3).fill("down"), // Guessing Response
        "enter",
        "escape",
        "interrupt",
      ],
      [],
    );
    await runHowToPlay(terminal, session);
    assert.ok(
      terminal.lines.includes(
        "Cannot play: player 1 guesses in this practice, so your position is 2 or more",
      ),
    );
  });

  test("Ctrl+C in a practice leaves the program", async () => {
    const terminal = new FakeKeyTerminal(
      ["down", "enter", "interrupt"],
      ["answer 4 5 6"],
    );
    assert.equal(await runHowToPlay(terminal, session), EXIT);
  });
});
