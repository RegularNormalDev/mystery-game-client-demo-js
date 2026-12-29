// The core in a browser, bundled as an app would bundle it: whole games in
// Chromium, compared with the same games in Node.
import { fileURLToPath } from "node:url";

import { expect, test } from "@playwright/test";
import { build } from "esbuild";

import { playGames } from "../support/core-games.ts";
import type { Page } from "@playwright/test";
import type { PlayedGame } from "../support/core-games.ts";

const GAMES_FILE = fileURLToPath(
  new URL("../support/core-games.ts", import.meta.url),
);
const SEEDS = 25;

/** @returns The games and everything they import, as one script. */
async function bundleForBrowser(): Promise<string> {
  const { outputFiles } = await build({
    entryPoints: [GAMES_FILE],
    bundle: true,
    write: false,
    platform: "browser",
    format: "iife",
    globalName: "app",
    logLevel: "silent",
  });
  return outputFiles.map((file) => file.text).join("\n");
}

/** An empty page with only the bundle in it. */
async function openApp(page: Page): Promise<void> {
  await page.addScriptTag({ content: await bundleForBrowser() });
}

/** Every kind of answer and event, so the comparison leaves none out. */
function kindsIn(games: readonly PlayedGame[]): readonly string[] {
  const statuses = games.flatMap(({ results }) =>
    results.map(({ status }) => status),
  );
  const events = games.flatMap(({ last }) =>
    last.events.map(({ type }) => type),
  );
  return [...new Set([...statuses, ...events])].sort();
}

test.describe("the core in a browser", () => {
  test("the same seeds give the same whole games as in Node", async ({
    page,
  }) => {
    await openApp(page);
    const inBrowser = await page.evaluate<readonly string[]>(
      `app.playGames(${SEEDS}).map((game) => JSON.stringify(game))`,
    );
    const inNode = playGames(SEEDS);
    expect(inBrowser).toEqual(inNode.map((game) => JSON.stringify(game)));
    expect(inNode).toHaveLength(SEEDS * 12);
    expect(inNode.every(({ last }) => last.facts.isGameOver)).toBe(true);
    expect(kindsIn(inNode)).toEqual([
      "Accepted",
      "Answered",
      "Guessed",
      "NobodyShowed",
      "RanOutOfTime",
      "Refused",
      "Showed",
      "Skipped",
      "TooLate",
    ]);
  });

  test("the texts load too, so an app can reuse the wording", async ({
    page,
  }) => {
    await openApp(page);
    const line = await page.evaluate<string>(
      `app.text("finalAnswer.winner", { position: 2 })`,
    );
    expect(line).toBe("Winner: player 2");
  });
});
