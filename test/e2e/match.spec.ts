// Evidence that the engine's match cases hold from the client side: what a
// player sees of the match, read from the client's own view. Each test is a
// story: one or more games of play-match (or play-final-answer) that show
// several cases, named by all their IDs, with the output attached. The sizes
// are those of the spec: 10 items, a Final Answer Set of 2, 3 players with 2.
//
// Not reachable from a client, and covered by the engine tests: O1 to O4
// (positions under the fixed random states, and their statistics), F9 to F11,
// W3, W4, U8 and U9 (internal functions), V6 (two deals that differ in one
// Player Set), V7 and V18 (copies), V9 and V14 (made-up actions), V12 (only
// the animated terminal shows who acted before you), V15 to V17 (the client
// does not print the allowed moves), V19 (the random state) and P1 to P17
// (asserts that a correct game never breaks).
import { expect, test } from "@playwright/test";

import {
  dealOf,
  playGames,
  playOnTheClock,
  specMatch,
  specSizes,
  thirdShowsYourGuess,
} from "./games.ts";
import { firstMatch } from "./run-cli.ts";
import { itemAt } from "../support/item-at.ts";

const P = specSizes();
const match = (seed: string, position: string) => specMatch(seed, position);

test.describe("match: views", () => {
  test("F1 F12 V1 V10 a new match: your seat, your set, and the main actions", async () => {
    const [complete, finalAnswers] = await playGames([
      { args: match("259", "1") },
      {
        args: ["play-final-answer", "--seed", "259", ...P, "--position", "1"],
      },
    ]);
    expect(complete).toContain("You are player 1 of 3.");
    expect(complete).toContain("Your Player Set: ");
    expect(complete).toContain("Your turn (guess <items>, or answer <items>)");
    // Before your first move: no turn is finished, and the Final Answer Set
    // has 2 items but stays hidden (the game stops with no move typed).
    const start = complete.slice(0, complete.indexOf("Your turn"));
    expect(start).toContain("2 of them form the Final Answer Set");
    expect(start).not.toMatch(/^Player \d/m);
    expect(complete).not.toContain("Final Answer Set: ");
    expect(finalAnswers).toContain("Your turn (answer <items>)");
    expect(finalAnswers).not.toContain("guess <items>");
  });

  test("V2 V11 V13 a guess, seen by the guesser, the one who skipped and the one who showed", async () => {
    const { game, shown } = await thirdShowsYourGuess();
    // Seed 11: player 1 guesses 6 5; player 2 holds neither, player 3 holds 5.
    const [skipped, showed, guessed] = await playGames([
      { args: match("11", "2"), input: "skip\n" },
      { args: match("11", "3"), input: "5\n" },
      game,
    ]);
    expect(skipped).toContain("Player 1 guesses 6 5. You have to respond.");
    expect(skipped).toMatch(
      /^Player 1 guesses 6 5: player 2 skips, player 3 shows an item$/m,
    );
    expect(showed).toMatch(/^Player 1 guesses 6 5: .*player 3 shows 5$/m);
    expect(guessed).toContain(`: player 2 skips, player 3 shows ${shown}`);
  });

  test("V3 an incorrect Final Answer of another player, while the match goes on", async () => {
    // Seed 259: player 1 answers wrong first, and then you must act. Player 1
    // itself never acts again, so only the engine tests show its own view.
    const [eliminated, lost] = await playGames([
      {
        args: ["play-final-answer", "--seed", "259", ...P, "--position", "2"],
      },
      { args: match("259", "3") },
    ]);
    expect(eliminated).toMatch(/^Player 1 answers 5 3: Eliminated$/m);
    expect(eliminated).toContain("Your turn (answer <items>)");
    expect(lost).toMatch(/^Player 1 answers 10 8: Lost$/m);
    expect(lost).toContain("Player 2 guesses 2 8. You have to respond.");
    for (const stdout of [eliminated, lost]) {
      expect(stdout).not.toContain("Final Answer Set: ");
    }
  });

  test("V4 V5 a Final Answer, seen by every player", async () => {
    const { finalAnswerSet, held } = await dealOf(match("259", "1"));
    const [lost, won] = await playGames([
      {
        args: match("259", "1"),
        input: `answer ${itemAt(held, 1).join(" ")}\n`,
      },
      {
        args: match("259", "1"),
        input: `answer ${finalAnswerSet.join(" ")}\n`,
      },
    ]);
    expect(lost).toMatch(/^Player 1 answers [\d ]+: Lost$/m);
    expect(lost).toMatch(/^Player 2 answers [\d ]+: Lost$/m);
    const set = `Final Answer Set: ${finalAnswerSet.join(" ")}`;
    expect(lost.indexOf(set)).toBeGreaterThan(lost.indexOf("Player 2 answers"));
    expect(won).toContain(set);
  });

  test("V8 a lost turn is seen by every player", async () => {
    // Seed 11: after your lost turn player 2 guesses, and player 3 shows an
    // item, which you, player 1, see as hidden.
    const stdout = await playOnTheClock(
      [...match("11", "1"), "--turn-time", "1"],
      [{ after: "You have 1 seconds.", wait: 2000, line: "guess 1 2" }],
    );
    const lost = "Player 1 ran out of time and lost the turn.\n";
    expect(stdout).toContain(lost);
    const next = stdout.slice(stdout.indexOf(lost) + lost.length);
    expect(firstMatch(next, /^Player \d.*$/m)).toBe(
      "Player 2 guesses 6 5: player 3 shows an item",
    );
  });
});
