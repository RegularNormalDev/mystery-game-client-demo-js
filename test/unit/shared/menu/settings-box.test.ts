import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { settingsBox } from "../../../../src/shared/menu/settings-box.ts";

describe("settingsBox", () => {
  test("groups the rows, lines the values up and draws a box", () => {
    const rows = [
      { name: "global", label: "Global Item Set", value: "10" },
      { name: "players", label: "Players", value: "4" },
      { name: "position", label: "Position", value: "random" },
      { name: "seed", label: "Seed", value: "random" },
      { name: "debug", label: "Debug", value: "off" },
    ];
    assert.deepEqual(settingsBox(rows), [
      "┌─ Game ──────────────────┐",
      "│ Global Item Set  10     │",
      "│ Players          4      │",
      "├─ You ───────────────────┤",
      "│ Position         random │",
      "├─ Run ───────────────────┤",
      "│ Seed             random │",
      "│ Debug            off    │",
      "└─────────────────────────┘",
    ]);
  });

  test("leaves out a group without settings", () => {
    const lines = settingsBox([{ name: "seed", label: "Seed", value: "7" }]);
    assert.equal(lines.length, 3);
    assert.ok(lines[0]?.startsWith("┌─ Run "));
  });

  test("every line has the same width", () => {
    const lines = settingsBox([
      { name: "turn-time", label: "Turn time", value: "turbo · 15 seconds" },
      { name: "global", label: "Global Item Set", value: "10" },
    ]);
    assert.equal(new Set(lines.map((line) => line.length)).size, 1);
  });
});
