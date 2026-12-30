// What every game the user plays says around its moves, so each flow looks
// like the match: a welcome typed out, the wait for Enter, the seat, and the
// reminder before each prompt.
import {
  isInvalid,
  setSizesOf,
  validateGameSettings,
  validateSeed,
} from "mystery-game-engine";

import type {
  GameSettings,
  PlayerView,
  SessionView,
  SetSizes,
} from "mystery-game-engine";
import { formatItems } from "../view/formatting.ts";
import { itemsOf } from "./read-items.ts";
import { gameBox } from "../menu/game-box.ts";
import type { GameView } from "../menu/game-box.ts";
import { shownByPlayer, shownToYou } from "./match-output.ts";
import { printGlobalItemSet } from "./session-game.ts";
import { text } from "../view/texts.ts";
import type { CommandContext, Terminal } from "../../program/commands.ts";

/**
 * The mystery of a game, in the words of the sizes.
 *
 * @example
 * welcomeMystery(setSizesOf(settings)); // "A mystery hides in the Global Item Set of 10 items: …"
 */
export function welcomeMystery({
  globalSize,
  finalAnswerSetSize,
}: SetSizes): string {
  return text("match.welcomeMystery", {
    global: globalSize,
    finalAnswerSet: finalAnswerSetSize,
  });
}

/**
 * Who holds what, in a game with guesses. The Remaining Item Set is named
 * only when it has items. Its size is what the Player Sets and the Final
 * Answer Set leave of the Global Item Set (D21): the game is not dealt yet, so
 * no item is known.
 *
 * @example
 * welcomePlayers(setSizesOf(settings)); // ["4 players each hold some of the other items. …"]
 */
export function welcomePlayers(sizes: SetSizes): readonly string[] {
  const { globalSize, finalAnswerSetSize, playerCount, playerSetSize } = sizes;
  const remaining =
    globalSize - finalAnswerSetSize - playerCount * playerSetSize;
  const players = playerCount;
  return remaining === 0
    ? [text("match.welcomePlayers", { players })]
    : text("match.welcomeRemaining", { players, remaining }).split("\n");
}

/**
 * Items to type as an example: as many as a move needs.
 *
 * @example
 * exampleItems(3); // "1 2 3"
 */
export function exampleItems(size: number): string {
  return Array.from({ length: Math.max(1, size) }, (_, i) => i + 1).join(" ");
}

/**
 * The welcome, then the wait for Enter, before the game starts: the clock of
 * a first turn starts with it. Settings or a seed the engine refuses get
 * neither; startGame says why.
 *
 * @example
 * if (!(await introduce(welcomeLines, settings, context))) return;
 *
 * @param lines What the flow says, from the sizes of the game.
 * @returns False when the user left instead of starting.
 */
export async function introduce(
  lines: (sizes: SetSizes) => readonly string[],
  settings: GameSettings,
  context: CommandContext,
): Promise<boolean> {
  const checks = [validateGameSettings(settings), validateSeed(context.seed)];
  if (checks.some(isInvalid)) {
    return true;
  }
  const { terminal, animation } = context;
  for (const line of lines(setSizesOf(settings))) {
    await animation.typeLine(terminal, line);
  }
  terminal.print("");
  return readyToStart(context);
}

/**
 * Where a user reads, waits for Enter, so the welcome can be read; a pipe
 * never waits.
 *
 * @returns False on Ctrl+C or the end of input.
 */
async function readyToStart({
  terminal,
  animation,
}: CommandContext): Promise<boolean> {
  if (!animation.lists) {
    return true;
  }
  const reply = await terminal.ask(text("match.pressEnterToStart"));
  terminal.print("");
  return reply !== null;
}

/** The line that says the client's seat. */
export function seatLine({ position, players }: PlayerView): string {
  return text("play.seat", { position, players: players.length });
}

/**
 * What the client would scroll back for, before each prompt: the sets, what
 * was shown to them, and the guess to respond to, if a bot guessed. Where a
 * user reads it is a box, with the items shown player by player; a pipe gets
 * the lines scripts read.
 *
 * @example
 * remind(view, context); // "Global Item Set: 1 2 3 4", "Your Player Set: 2", "Shown to you: nothing yet"
 *
 * @param withShown False in a game without guesses, where nothing is shown.
 */
export function remind(
  view: SessionView,
  context: Pick<CommandContext, "terminal" | "animation">,
  withShown = true,
): void {
  const { terminal, animation } = context;
  if (animation.lists) {
    for (const line of gameBox(
      viewOf(view, withShown),
      animation.colors.strong,
    )) {
      terminal.print(line);
    }
    return;
  }
  remindInLines(view, terminal, withShown);
}

/** What the box says of the game now. */
function viewOf(view: SessionView, withShown: boolean): GameView {
  const { player } = view;
  const { subTurn } = player;
  const asked =
    subTurn === null
      ? null
      : {
          position: subTurn.mainAction.actorPosition,
          items: itemsOf(subTurn.mainMove),
        };
  return {
    globalItems: player.globalItemSet,
    ownItems: player.playerSet,
    shown: withShown ? shownByPlayer(view) : null,
    asked,
  };
}

/** One line for each set, as scripts read them. */
function remindInLines(
  view: SessionView,
  terminal: Terminal,
  withShown: boolean,
): void {
  const { player } = view;
  const shown = shownToYou(view);
  printGlobalItemSet(player, terminal);
  terminal.print(text("play.yourSet", { own: formatItems(player.playerSet) }));
  if (withShown) {
    terminal.print(
      shown.length === 0
        ? text("match.shownNothing")
        : text("match.shownToYou", { shown: shown.join(", ") }),
    );
  }
  printAsked(player.subTurn, terminal);
}

/** @param subTurn Null on the client's own turn. */
function printAsked(subTurn: PlayerView["subTurn"], terminal: Terminal): void {
  if (subTurn === null) {
    return;
  }
  const position = subTurn.mainAction.actorPosition;
  const items = formatItems(itemsOf(subTurn.mainMove));
  terminal.print(text("match.asked", { position, items }));
}
