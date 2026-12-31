// The same CLI through the browser terminal, the page Playwright MCP drives:
// the arrow-key menu at /, and the typed shell at /?mode=shell.
import { expect, test } from "@playwright/test";

import { openTerminal, typeLine } from "./terminal-page.ts";
import type { Page } from "@playwright/test";

/** @param keys Key names, pressed one after the other. */
async function pressKeys(
  page: Page,
  ...keys: readonly string[]
): Promise<void> {
  for (const key of keys) {
    await page.keyboard.press(key);
  }
}

/** Types a play command, then presses Enter after its welcome. */
async function startGame(page: Page, command: string): Promise<void> {
  await typeLine(page, command);
  await expectTranscript(page, "Press Enter to start.");
  await page.keyboard.press("Enter");
}

function expectTranscript(
  page: Page,
  text: string | RegExp,
  options?: { readonly timeout?: number },
): Promise<void> {
  return expect(page.locator("#transcript")).toContainText(text, options);
}

/** Everything the terminal shows. */
async function shownText(page: Page): Promise<string> {
  return (await page.locator("#transcript").textContent()) ?? "";
}

test.describe("typed shell", () => {
  test.beforeEach(async ({ page }) => openTerminal(page));

  test("help lists the commands", async ({ page }) => {
    await typeLine(page, "help");
    await expectTranscript(page, "scenario  Run one scenario");
  });

  test("invalid settings show the engine's reason", async ({ page }) => {
    await typeLine(page, "scenario --global 5 --final-answer-set 5");
    await expectTranscript(page, "Reason: not enough items for every set");
  });

  test("a guessing response round ends with what was shown", async ({
    page,
  }) => {
    await startGame(page, "play-guessing-response --seed 5");
    await expectTranscript(page, "Your response");
    await typeLine(page, "2");
    await expectTranscript(page, "Shown: 2 by player 2");
  });

  test("a guess ends with what was shown", async ({ page }) => {
    await startGame(page, "play-guess --seed 62");
    await expectTranscript(page, "Your turn (guess <items>)");
    await typeLine(page, "guess 1 2 3");
    await expectTranscript(page, /Shown: /);
  });

  test("a match is played turn by turn", async ({ page }) => {
    await startGame(page, "play-match --seed 62 --players 2");
    await expectTranscript(page, "Your turn");
    await typeLine(page, "answer 1 2 3");
    await expectTranscript(page, /Winner: player \d/);
  });

  test("a move typed after the time limit is not sent", async ({ page }) => {
    await startGame(page, "play-match --seed 259 --position 1 --turn-time 1");
    await expectTranscript(page, "You have 1 seconds.");
    // The time limit is 1 second, counted by the CLI: type only after it.
    const askedAt = Date.now();
    await expect
      .poll(() => Date.now() - askedAt, { intervals: [250] })
      .toBeGreaterThan(1500);
    await typeLine(page, "answer 1 2 3");
    await expectTranscript(
      page,
      "Time is up: your move came too late and was not sent.",
    );
    await expectTranscript(page, "Player 1 ran out of time and lost the turn.");
  });

  test("a played match ends with one winner", async ({ page }) => {
    await startGame(page, "play-final-answer --seed 259");
    await expectTranscript(page, "Your turn (answer <items>)");
    await typeLine(page, "answer 4 5 6");
    await expectTranscript(page, /Winner: player \d/);
    await expect(page.locator(".xterm-rows")).toContainText("Winner: player");
  });
});

// The only browser tests with animation on: the rest run without it, fast.
// The only browser tests with animation or emoji on: the rest run without,
// fast, and read the one-line turns.
test.describe("animation", () => {
  test("the time counts down on the prompt, and at 0 the match goes on", async ({
    page,
  }) => {
    await openTerminal(page, { animation: "fast" });
    const match =
      "play-match --seed 259 --players 2 --position 1 --turn-time 2";
    await startGame(page, match);
    // 2 s, and 4 s the animation may take at Fast with 2 players.
    await expectTranscript(page, /\[[56]s\] Your turn/);
    await expectTranscript(page, /\[[12]s\] Your turn/, { timeout: 10_000 });
    await expectTranscript(page, "Time is up.");
    await expectTranscript(page, "Player 1 ran out of time and lost the turn.");
  });

  // Player 2 holds 3, so it shows it; then its Final Answer is wrong.
  const MATCH = "play-match --seed 62 --players 2 --position 1";

  test("each response is revealed after a spinner, with emoji", async ({
    page,
  }) => {
    await openTerminal(page, { animation: "fast", emoji: true });
    await startGame(page, MATCH);
    await expectTranscript(page, "Your turn");
    await typeLine(page, "guess 1 2 3");
    await expectTranscript(page, "Player 2 is thinking");
    await expectTranscript(page, "\u{1F0CF} Player 2 shows 3");
    await expectTranscript(page, "\u{1F4A5} Lost");
    await expectTranscript(page, "Winner: player 1");
    await expect(page.locator("#transcript")).not.toContainText("is thinking");
  });

  test("the responses before yours come before your prompt", async ({
    page,
  }) => {
    await openTerminal(page, { animation: "fast", emoji: false });
    // Player 1 guesses 4 8 10 and player 2 skips; then you, at 3, respond.
    await startGame(page, "play-match --seed 1 --players 3 --position 3");
    await expectTranscript(page, "Your response");
    const transcript = await shownText(page);
    const prompt = transcript.lastIndexOf("Your response");
    const before = transcript.slice(0, prompt);
    expect(before).toContain("Player 1 guesses 4 8 10\n\n");
    expect(before).toContain("· Player 2 skips");
    await typeLine(page, "skip");
    await expectTranscript(page, "· You skip");
  });

  test("with animation off, the list comes at once, emoji and all", async ({
    page,
  }) => {
    await openTerminal(page, { animation: "off", emoji: true });
    await startGame(page, MATCH);
    await expectTranscript(page, "Your turn");
    await typeLine(page, "guess 1 2 3");
    await expectTranscript(page, "Player 1 guesses 1 2 3");
    await expectTranscript(page, "\u{1F0CF} Player 2 shows 3");
    await expectTranscript(page, "\u{1F4A5} Lost");
    const shown = await shownText(page);
    expect(shown).not.toContain("is thinking");
    expect(shown).not.toContain("is deciding");
  });

  test("with emoji off, the reveal uses plain markers", async ({ page }) => {
    await openTerminal(page, { animation: "fast", emoji: false });
    await startGame(page, MATCH);
    await expectTranscript(page, "Your turn");
    await typeLine(page, "guess 1 2 3");
    await expectTranscript(page, "◆ Player 2 shows 3");
    await expectTranscript(page, "x Lost");
  });
});

test.describe("menu", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expectTranscript(page, "What do you want to do?");
    await page.locator("#terminal").click();
  });

  test("shows what the client is and the home menu", async ({ page }) => {
    const transcript = page.locator("#transcript");
    await expect(transcript).toContainText("Mystery game client");
    await expect(transcript).toContainText("> Play");
    await expect(transcript).toContainText("  How to play");
    await expect(transcript).toContainText("  Command line (type commands)");
  });

  test("Play opens the complete game with its explanation", async ({
    page,
  }) => {
    await pressKeys(page, "Enter");
    await expectTranscript(page, "Play match");
    await expectTranscript(page, "The complete game");
  });

  test("Settings explain the highlighted setting", async ({ page }) => {
    // Play > Settings: Global Item Set first, then Position four rows down.
    await pressKeys(page, "Enter", "ArrowDown", "Enter");
    await expectTranscript(
      page,
      "How many items the game has, numbered from 1.",
    );
    await pressKeys(page, "ArrowDown", "ArrowDown", "ArrowDown", "ArrowDown");
    await expectTranscript(
      page,
      "Your seat in the turn order; random lets the engine draw it.",
    );
  });

  test("the time presets stay linked: the turn is never below the response", async ({
    page,
  }) => {
    // Play > Settings, down to Response time: Fast. The turn stays Off.
    await pressKeys(page, "Enter", "ArrowDown", "Enter");
    await pressKeys(page, ...Array(6).fill("ArrowDown"));
    await pressKeys(page, "ArrowRight", "ArrowRight", "ArrowRight");
    await expectTranscript(page, /> Response time +< fast · 30 seconds >/);
    await expectTranscript(page, /Turn time +off · no limit/);
    // Turn time from Off down to Turbo pulls the response down with it.
    await pressKeys(page, "ArrowUp", ...Array(4).fill("ArrowRight"));
    await expectTranscript(page, /> Turn time +< turbo · 15 seconds >/);
    await expectTranscript(page, /Response time +turbo · 15 seconds/);
  });

  test("How to play explains the game, Settings first, and each action as it is chosen", async ({
    page,
  }) => {
    await pressKeys(page, "ArrowDown", "Enter");
    await expectTranscript(page, "Practice one action at a time here");
    await expectTranscript(page, /│ Global Item Set +10 +│/);
    await expectTranscript(
      page,
      "Sizes, your seat and the seed, shared by the three practices below.",
    );
    await pressKeys(page, "ArrowDown");
    await expectTranscript(
      page,
      "Name the hidden Final Answer Set: right wins, wrong eliminates you.",
    );
    await pressKeys(page, "ArrowDown");
    await expectTranscript(
      page,
      "Ask about some items: the other players show one they hold, or skip.",
    );
    await pressKeys(page, "Enter");
    await expectTranscript(page, "Practice the guess");
    await expectTranscript(page, "Press Enter to start.");
  });

  test("How to play, Final Answer plays a final answer match", async ({
    page,
  }) => {
    await pressKeys(page, "ArrowDown", "Enter", "Enter");
    // Settings > Position (four rows down) 1: on a drawn seat the bots may
    // finish first.
    await pressKeys(page, ...Array(4).fill("ArrowDown"));
    await page.keyboard.type("1");
    await pressKeys(page, "Escape", "ArrowDown", "Enter");
    await expectTranscript(page, "Practice the Final Answer");
    await expectTranscript(page, "Press Enter to start.");
    await pressKeys(page, "Enter");
    await expectTranscript(page, "Your turn (answer <items>)");
    await typeLine(page, "answer 4 5 6");
    await expectTranscript(page, /Winner: player \d/);
    await expectTranscript(page, "Repeat: mystery play-final-answer");
  });

  test("the arrows change a setting that the three practices share", async ({
    page,
  }) => {
    const transcript = page.locator("#transcript");
    await pressKeys(page, "ArrowDown", "Enter", "Enter");
    await expect(transcript).toContainText("How to play: settings");
    await pressKeys(page, "ArrowDown", "ArrowDown", "ArrowDown", "ArrowRight");
    await expect(transcript).toContainText("> Player Set  < 2 >");
    await pressKeys(page, "Escape");
    await expect(transcript).toContainText(/│ Player Set +2 +│/);
  });

  test("an invalid size shows the engine's reason", async ({ page }) => {
    const transcript = page.locator("#transcript");
    await pressKeys(page, "ArrowDown", "Enter", "Enter", "ArrowDown");
    await page.keyboard.type("1");
    await pressKeys(page, "Escape", "ArrowDown", "Enter");
    await expect(transcript).toContainText(
      "Cannot play: at least 2 players are needed",
    );
  });

  test("Guessing Response refuses position 1", async ({ page }) => {
    const transcript = page.locator("#transcript");
    await pressKeys(page, "ArrowDown", "Enter", "Enter");
    await pressKeys(page, ...Array(4).fill("ArrowDown"));
    await page.keyboard.type("1");
    await pressKeys(page, "Escape", "ArrowDown", "ArrowDown", "ArrowDown");
    await pressKeys(page, "Enter");
    await expect(transcript).toContainText(
      "Cannot play: player 1 guesses in this practice, so your position is 2 or more",
    );
  });

  test("the Guess practice plays a guess", async ({ page }) => {
    await pressKeys(page, "ArrowDown", "Enter", "ArrowDown", "ArrowDown");
    await pressKeys(page, "Enter");
    await expectTranscript(page, "Press Enter to start.");
    await pressKeys(page, "Enter");
    await expectTranscript(page, "Your turn (guess <items>)");
    await typeLine(page, "guess 1 2 3");
    await expectTranscript(page, "Repeat: mystery play-guess --global 10");
  });

  test("the view before the prompt is a box in the menu", async ({ page }) => {
    await pressKeys(page, "ArrowDown", "Enter", "ArrowDown", "ArrowDown");
    await pressKeys(page, "Enter");
    await pressKeys(page, "Enter");
    await expectTranscript(page, "Your turn (guess <items>)");
    await expectTranscript(page, "┌─ Your view");
    await expectTranscript(page, "│ Global Item Set");
    await expectTranscript(page, "│ Shown to you  nothing yet");
  });

  test("Debug is off until turned on in Settings", async ({ page }) => {
    const transcript = page.locator("#transcript");
    await pressKeys(page, "ArrowDown", "Enter", "Enter");
    await expect(transcript).toContainText(/Debug +off/);
    await pressKeys(page, ...Array(6).fill("ArrowDown"), "ArrowRight");
    await expect(transcript).toContainText(/> Debug +< on >/);
    await pressKeys(page, "Escape", "ArrowDown", "ArrowDown", "Enter");
    await pressKeys(page, "Enter");
    await expect(transcript).toContainText('"event":"play.start"');
  });

  test("Settings choose the animation speed and emoji for the whole run", async ({
    page,
  }) => {
    await pressKeys(page, "ArrowDown", "ArrowDown", "Enter");
    // The tests run with MYSTERY_ANIMATION=off.
    await expectTranscript(page, /> Animation +< off >/);
    await expectTranscript(
      page,
      "How fast games unroll: the pause before each turn and the typing of its lines.",
    );
    await pressKeys(page, "ArrowRight");
    await expectTranscript(page, /> Animation +< slow >/);
    // The tests run with MYSTERY_COLOR=off and MYSTERY_EMOJI=off too.
    await pressKeys(page, "ArrowDown");
    await expectTranscript(page, /> Color +< off >/);
    await expectTranscript(
      page,
      "Color for errors and warnings in the game output; off prints them plain.",
    );
    await pressKeys(page, "ArrowRight", "ArrowDown");
    await expectTranscript(page, /> Emoji +< off >/);
    await pressKeys(page, "ArrowRight");
    await expectTranscript(page, /> Emoji +< on >/);
    await pressKeys(page, "Escape");
    await expectTranscript(page, "What do you want to do?");
  });

  test("Color paints an error bold red, and Off leaves it plain", async ({
    page,
  }) => {
    await openTerminal(page, { color: true });
    await typeLine(page, "play-match --players 1");
    await expectTranscript(page, "Cannot play: at least 2 players are needed");
    // Bold red is drawn in the bright red of the terminal's palette.
    const painted = page.locator(".xterm-rows .xterm-bold.xterm-fg-9");
    await expect(painted).toContainText("Cannot play: at least 2 players");
    await page.goto("/?mode=shell&color=off");
    await expectTranscript(page, "mystery> ");
    await page.locator("#terminal").click();
    await typeLine(page, "play-match --players 1");
    await expectTranscript(page, "Cannot play: at least 2 players are needed");
    await expect(painted).toHaveCount(0);
  });

  test("a refused game prints only why, then waits for Enter", async ({
    page,
  }) => {
    // Play > Settings > Players 1 > Esc > Ready.
    await pressKeys(page, "Enter", "ArrowDown", "Enter", "ArrowDown", "1");
    await pressKeys(page, "Escape");
    // The engine's reason is already under the box, before Ready.
    await expectTranscript(page, "Cannot play: at least 2 players are needed");
    await pressKeys(page, "Enter");
    const wait = "Press Enter to return to the menu.";
    await expectTranscript(page, wait);
    const lines = (await shownText(page)).split("\n");
    const at = lines.findLastIndex((line) =>
      line.startsWith("Cannot play: at least 2 players are needed"),
    );
    expect(lines[at - 1]?.trim()).toBe("");
    expect(lines[at + 1]?.trim()).toBe("");
    expect(lines[at + 2]).toBe(wait);
    expect(lines.join("\n")).not.toContain("Repeat: mystery");
    const menuBack = async () => {
      const shown = await shownText(page);
      return shown.lastIndexOf("Back to main menu") > shown.lastIndexOf(wait);
    };
    expect(await menuBack()).toBe(false);
    await pressKeys(page, "Enter");
    await expect.poll(menuBack).toBe(true);
  });

  test("after a game the menu waits for Enter", async ({ page }) => {
    // Play > Settings > Position 1 > Esc > Ready > Enter to start > answer.
    await pressKeys(page, "Enter", "ArrowDown", "Enter");
    await pressKeys(page, ...Array(4).fill("ArrowDown"));
    await page.keyboard.type("1");
    await pressKeys(page, "Escape", "Enter");
    await expectTranscript(page, "Press Enter to start.");
    await pressKeys(page, "Enter");
    await expectTranscript(page, "Your turn");
    await typeLine(page, "answer 1 2 3");
    const wait = "Press Enter to return to the menu.";
    await expectTranscript(page, wait);
    // Is a menu drawn after the wait line?
    const menuBack = async () => {
      const shown = await shownText(page);
      return shown.lastIndexOf("Back to main menu") > shown.lastIndexOf(wait);
    };
    await pressKeys(page, "ArrowDown");
    expect(await menuBack()).toBe(false);
    await pressKeys(page, "Enter");
    await expect.poll(menuBack).toBe(true);
  });

  test("Command line opens the typed shell", async ({ page }) => {
    await pressKeys(page, "ArrowDown", "ArrowDown", "ArrowDown", "Enter");
    await expectTranscript(page, "mystery> ");
    await typeLine(page, "help");
    await expectTranscript(page, "Commands:");
  });
});
