import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { playGuess } from "../../../src/guess/play-guess.ts";
import { defaultOptions } from "../../../src/shared/command-line/arguments.ts";
import { FakeTerminal } from "../../support/fake-terminal.ts";
import { makeContext } from "../../support/menu-session.ts";
import { AlwaysLowest } from "mystery-game-engine";
import type { CommandOptions } from "../../../src/shared/command-line/arguments.ts";
import type { Answer } from "../../../src/shared/terminal/key-terminal.ts";

// With the lowest values: the Final Answer Set is 1, player 1 holds 2 and
// player 2 holds 3.
const smallest = {
  global: 3,
  players: 2,
  "final-answer-set": 1,
  "player-set": 1,
};

async function play(
  replies: readonly Answer[],
  options: Partial<CommandOptions> = smallest,
) {
  const terminal = new FakeTerminal(replies);
  const context = makeContext(AlwaysLowest, terminal);
  await playGuess({ ...defaultOptions(), ...options }, context);
  return terminal;
}

describe("play-guess", () => {
  test("welcomes first, says the seat, then reminds the sets before asking", async () => {
    const { lines } = await play([]);
    assert.deepEqual(lines, [
      "A mystery hides in the Global Item Set of 3 items: 1 of them form the Final Answer Set, which nobody holds.",
      "2 players each hold some of the other items. Guess to make them show you what they hold, and narrow the mystery down.",
      "Practice the guess: you are player 1, and this game has one turn, yours.",
      "On your turn, type guess followed by the items, 1 of them, such as guess 1.",
      "The other players respond in turn: the first who holds a guessed item shows it, and only you see it.",
      "Then every set is shown, so you can check what you learned.",
      "",
      "You are player 1 of 2.",
      "",
      "Global Item Set: 1 2 3",
      "Your Player Set: 2",
      "Shown to you: nothing yet",
      "",
      "No guess: the game stopped.",
    ]);
  });

  test("the prompt shows how to type the guess, as in the match", async () => {
    const { prompts } = await play(["guess 3"]);
    assert.deepEqual(prompts, ["Your turn (guess <items>): "]);
  });

  test("the turn and the end are paragraphs of their own", async () => {
    const { lines } = await play(["guess 3"]);
    const turnAt = lines.indexOf("Player 1 guesses 3: player 2 shows 3");
    assert.equal(lines[turnAt - 1], "");
    assert.equal(lines[turnAt + 1], "");
    assert.equal(lines[turnAt + 2], "Final Answer Set: 1");
  });

  test("the client sees the item a bot shows", async () => {
    const { lines } = await play(["guess 3"]);
    assert.ok(lines.includes("Player 1 guesses 3: player 2 shows 3"));
    assert.ok(lines.includes("Final Answer Set: 1"));
    assert.ok(lines.includes("Player 2 set: 3"));
    assert.equal(lines.at(-1), "Shown: 3 by player 2");
  });

  test("nothing is shown when every bot skips", async () => {
    const { lines } = await play(["guess 1"]);
    assert.ok(lines.includes("Player 1 guesses 1: player 2 skips"));
    assert.equal(lines.at(-1), "Shown: nothing, every player skipped");
  });

  test("only position 1 is a seat of the guess", async () => {
    const { lines, prompts } = await play([], { ...smallest, position: 2 });
    assert.deepEqual(lines, [
      "Cannot play: this practice starts with your guess, so your position is 1",
    ]);
    assert.equal(prompts.length, 0);
    const first = await play(["guess 3"], { ...smallest, position: 1 });
    assert.ok(first.lines.includes("You are player 1 of 2."));
  });

  test("a guess the engine refuses is explained and asked again", async () => {
    const { lines, prompts } = await play(["guess 9", "guess", "guess 3"]);
    assert.ok(
      lines.includes(
        "Invalid guess: item is not in the global item set. Try again.",
      ),
    );
    assert.ok(
      lines.includes("Invalid guess: guess must not be empty. Try again."),
    );
    assert.equal(prompts.length, 3);
  });

  test("only the word guess and items are a guess", async () => {
    const { lines, prompts } = await play([
      "three",
      "3",
      "answer 3",
      "guess three",
      "guess 3",
    ]);
    const hints = lines.filter((line) => line === "Enter: guess <items>.");
    assert.equal(hints.length, 4);
    assert.equal(prompts.length, 5);
    assert.ok(lines.includes("Player 1 guesses 3: player 2 shows 3"));
  });

  test("sizes the engine rejects are not played", async () => {
    const { lines, prompts } = await play([], { ...smallest, players: 1 });
    assert.deepEqual(lines, ["Cannot play: at least 2 players are needed"]);
    assert.equal(prompts.length, 0);
  });
});
