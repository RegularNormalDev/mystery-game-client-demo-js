import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  GLOBAL_FIELD,
  PLAYERS_FIELD,
  SEED_FIELD,
  PLAYER_SET_FIELD,
  formatRepeatCommand,
  runFlowScreen,
} from "../../../../src/shared/menu/flow-screen.ts";
import { BACK, EXIT } from "../../../../src/shared/menu/menu-widget.ts";
import { FakeKeyTerminal } from "../../../support/fake-key-terminal.ts";
import type { CommandOptions } from "../../../../src/shared/command-line/arguments.ts";
import type {
  FlowScreen,
  Session,
} from "../../../../src/shared/menu/flow-screen.ts";
import { entryAt } from "../../../../src/shared/entry-at.ts";
import { makeContext } from "../../../support/menu-session.ts";

function setUp(): {
  readonly flow: FlowScreen;
  readonly played: readonly CommandOptions[];
  readonly session: Session;
} {
  const played: CommandOptions[] = [];
  const flow: FlowScreen = {
    command: "play-demo",
    title: "Play demo",
    fields: [GLOBAL_FIELD, PLAYERS_FIELD, SEED_FIELD],
    play: async (options) => {
      played.push(options);
      return true;
    },
  };
  return { flow, played, session: { makeContext } };
}

describe("runFlowScreen", () => {
  test("Play uses the default settings and draws a seed", async () => {
    const { flow, played, session } = setUp();
    const terminal = new FakeKeyTerminal(["enter", "enter", "escape"]);
    assert.equal(await runFlowScreen(terminal, flow, session), BACK);
    assert.equal(played.length, 1);
    assert.equal(entryAt(played, 0).global, 10);
    assert.equal(entryAt(played, 0).players, 4);
    assert.equal(Number.isInteger(entryAt(played, 0).seed), true);
  });

  test("every Back item names where it goes", async () => {
    const { flow, session } = setUp();
    const terminal = new FakeKeyTerminal(["down", "enter", "escape", "escape"]);
    await runFlowScreen(terminal, flow, session);
    const screens = terminal.frames.map((frame) => frame.join("\n"));
    assert.ok(screens.some((screen) => screen.includes("  Back to main menu")));
    assert.ok(screens.some((screen) => screen.includes("  Back to Play demo")));
  });

  test("Back names the screen it came from", async () => {
    const { flow, session } = setUp();
    const terminal = new FakeKeyTerminal(["escape"]);
    await runFlowScreen(terminal, flow, session, "How to play");
    assert.ok(entryAt(terminal.frames, 0).includes("  Back to How to play"));
  });

  test("the about lines come first, then the settings", async () => {
    const { flow, session } = setUp();
    const terminal = new FakeKeyTerminal(["escape"]);
    const explained = { ...flow, about: ["What it is.", "How to play it."] };
    await runFlowScreen(terminal, explained, session);
    assert.deepEqual(entryAt(terminal.frames, 0).slice(0, 7), [
      "Play demo",
      "",
      "What it is.",
      "How to play it.",
      "",
      "┌─ Game ──────────────────┐",
      "│ Global Item Set  10     │",
    ]);
  });

  test("shows the settings as a box under the title, by group", async () => {
    const { flow, session } = setUp();
    const terminal = new FakeKeyTerminal(["escape"]);
    await runFlowScreen(terminal, flow, session);
    assert.deepEqual(entryAt(terminal.frames, 0).slice(0, 10), [
      "Play demo",
      "",
      "┌─ Game ──────────────────┐",
      "│ Global Item Set  10     │",
      "│ Players          4      │",
      "├─ Run ───────────────────┤",
      "│ Seed             random │",
      "└─────────────────────────┘",
      "",
      "> Ready",
    ]);
  });

  test("Ready says in its hint that it plays with these settings", async () => {
    const { flow, session } = setUp();
    const terminal = new FakeKeyTerminal(["escape"]);
    await runFlowScreen(terminal, flow, session);
    assert.ok(entryAt(terminal.frames, 0).includes("Play with these settings"));
  });

  test("the Settings screen only goes back: it has no Play action", async () => {
    const { flow, session } = setUp();
    const terminal = new FakeKeyTerminal(["down", "enter", "escape", "escape"]);
    await runFlowScreen(terminal, flow, session);
    const settings = terminal.frames.filter(
      ([title]) => title === "Play demo: settings",
    );
    assert.ok(entryAt(settings, 0).includes("  Back to Play demo"));
    assert.equal(
      settings.some((frame) =>
        frame.some((line) => line.includes("Play with these settings")),
      ),
      false,
    );
  });

  test("changed settings are used, and kept for the next game", async () => {
    const { flow, played, session } = setUp();
    const keys = [
      "down",
      "enter", // Settings
      "right",
      "down",
      "left", // Global 11, Players 3
      "down",
      "7", // Seed 7
      "escape", // Back to the flow menu
      "enter", // Ready
      "enter", // Back to the menu after reading the end
      "enter", // Ready again, with the same settings
      "enter",
      "escape",
    ];
    await runFlowScreen(new FakeKeyTerminal(keys), flow, session);
    assert.deepEqual(
      played.map(({ global, players, seed }) => [global, players, seed]),
      [
        [11, 3, 7],
        [11, 3, 7],
      ],
    );
  });

  test("after a game, the screen waits for Enter before the menu comes back", async () => {
    const { flow, played, session } = setUp();
    const terminal = new FakeKeyTerminal(["enter", "x", "enter", "escape"]);
    assert.equal(await runFlowScreen(terminal, flow, session), BACK);
    assert.equal(played.length, 1);
    const wait = terminal.lines.indexOf("Press Enter to return to the menu.");
    assert.ok(wait > 0);
    assert.match(entryAt(terminal.lines, wait - 2), /^Repeat: /);
    assert.equal(terminal.frames.length, 2);
  });

  test("Ctrl+C while waiting leaves the program", async () => {
    const { flow, session } = setUp();
    const terminal = new FakeKeyTerminal(["enter", "interrupt"]);
    assert.equal(await runFlowScreen(terminal, flow, session), EXIT);
  });

  test("prints the command that repeats the game", async () => {
    const { flow, session } = setUp();
    const keys = [
      "down",
      "enter",
      "down",
      "down",
      "7",
      "escape",
      "enter",
      "escape",
    ];
    const terminal = new FakeKeyTerminal(keys);
    await runFlowScreen(terminal, flow, session);
    assert.ok(
      terminal.lines.includes(
        "Repeat: mystery play-demo --global 10 --players 4 --seed 7",
      ),
    );
  });

  test("the game and the Repeat line stand apart from the screens", async () => {
    const { flow, session } = setUp();
    const playing: FlowScreen = {
      ...flow,
      play: async (_options, { terminal }) => {
        terminal.print("Cannot play: no");
        return true;
      },
    };
    const terminal = new FakeKeyTerminal(["enter", "escape"]);
    await runFlowScreen(terminal, playing, session);
    const at = terminal.lines.indexOf("Cannot play: no");
    assert.deepEqual(terminal.lines.slice(at - 1, at + 4), [
      "",
      "Cannot play: no",
      "",
      terminal.lines[at + 2],
      "",
    ]);
    assert.match(entryAt(terminal.lines, at + 2), /^Repeat: mystery play-demo/);
  });

  test("a refused game prints only why, then waits for Enter: no Repeat line", async () => {
    const { flow, session } = setUp();
    const refusing: FlowScreen = {
      ...flow,
      play: async (_options, { terminal }) => {
        terminal.print("Cannot play: no");
        return false;
      },
    };
    const terminal = new FakeKeyTerminal(["enter", "enter", "escape"]);
    assert.equal(await runFlowScreen(terminal, refusing, session), BACK);
    const at = terminal.lines.indexOf("Cannot play: no");
    assert.deepEqual(terminal.lines.slice(at - 1, at + 3), [
      "",
      "Cannot play: no",
      "",
      "Press Enter to return to the menu.",
    ]);
    assert.equal(
      terminal.lines.some((line) => line.startsWith("Repeat:")),
      false,
    );
    assert.equal(terminal.frames.length, 2);
  });

  test("an invalid size still reaches the play function", async () => {
    const { flow, played, session } = setUp();
    const keys = ["down", "enter", "down", "1", "escape", "enter", "escape"];
    await runFlowScreen(new FakeKeyTerminal(keys), flow, session);
    assert.equal(entryAt(played, 0).players, 1);
  });

  test("Ctrl+C exits from any screen", async () => {
    const { flow, session } = setUp();
    assert.equal(
      await runFlowScreen(new FakeKeyTerminal(["interrupt"]), flow, session),
      EXIT,
    );
    const inSettings = new FakeKeyTerminal(["down", "enter", "interrupt"]);
    assert.equal(await runFlowScreen(inSettings, flow, session), EXIT);
  });
});

describe("the notice of settings the engine would refuse", () => {
  const refusing = (): { flow: FlowScreen; session: Session } => ({
    flow: {
      ...setUp().flow,
      refusal: ({ players }) =>
        players < 2 ? "at least 2 players are needed" : null,
    },
    session: { makeContext, paintError: (line) => `<${line}>` },
  });

  test("valid settings show no line", async () => {
    const { flow, session } = refusing();
    const terminal = new FakeKeyTerminal(["escape"]);
    await runFlowScreen(terminal, flow, session);
    assert.equal(
      entryAt(terminal.frames, 0).some((line) => line.includes("Cannot play")),
      false,
    );
  });

  test("an invalid setting shows the reason under the box, painted as an error, as it is typed", async () => {
    const { flow, session } = refusing();
    // Settings > Players (one row down) typed 1 > Esc
    const keys = ["down", "enter", "down", "1", "escape", "escape"] as const;
    const terminal = new FakeKeyTerminal([...keys]);
    await runFlowScreen(terminal, flow, session);
    const line = "<Cannot play: at least 2 players are needed>";
    const settings = terminal.frames.filter(
      ([title]) => title === "Play demo: settings",
    );
    assert.ok(entryAt(settings, 0).includes(line) === false);
    assert.ok(settings.at(-1)?.includes(line));
    const menu = terminal.frames.filter(([title]) => title === "Play demo");
    const box = entryAt(menu, menu.length - 1);
    assert.equal(box[box.indexOf(line) - 1], "");
    assert.equal(box[box.indexOf(line) - 2], "└─────────────────────────┘");
  });
});

describe("the hints of the settings", () => {
  test("Settings explain the highlighted setting, and follow Down", async () => {
    const { flow, session } = setUp();
    const withSets = { ...flow, fields: [GLOBAL_FIELD, PLAYER_SET_FIELD] };
    const keys = ["down", "enter", "down", "escape", "escape"];
    const terminal = new FakeKeyTerminal(keys);
    await runFlowScreen(terminal, withSets, session);
    const settings = terminal.frames.filter(
      ([title]) => title === "Play demo: settings",
    );
    assert.ok(
      entryAt(settings, 0).includes(
        "How many items the game has, numbered from 1.",
      ),
    );
    assert.ok(
      entryAt(settings, 1).includes(
        "How many items each player holds; at least 1.",
      ),
    );
  });

  test("every shared setting has a hint", () => {
    for (const field of [GLOBAL_FIELD, PLAYERS_FIELD, SEED_FIELD]) {
      assert.equal(typeof field.hint, "string", field.name);
    }
  });
});

describe("formatRepeatCommand", () => {
  test("names the command and each option", () => {
    assert.equal(
      formatRepeatCommand("play-final-answer", ["global", "seed"], {
        global: 10,
        seed: 3,
      }),
      "mystery play-final-answer --global 10 --seed 3",
    );
  });

  test("leaves out an option left empty, such as a random position", () => {
    assert.equal(
      formatRepeatCommand("play-match", ["position", "seed"], {
        position: undefined,
        seed: 3,
      }),
      "mystery play-match --seed 3",
    );
  });
});
