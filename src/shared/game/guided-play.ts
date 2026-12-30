// The play of a flow that looks like the match: the seat line first, then
// each turn as a paragraph, the reminder before each prompt, and the turn
// still open revealed before the prompt. The flow gives only what it asks
// and what it refuses.
import type {
  GameSettings,
  PlayedTurn,
  SessionView,
  SetSizes,
} from "mystery-game-engine";

import { introduce, remind, seatLine } from "./introduction.ts";
import { openReport, reportTurn } from "./match-output.ts";
import { newTurnPrinter, playGame, startGame } from "./session-game.ts";
import { printError } from "../view/colors.ts";
import { text } from "../view/texts.ts";
import type { CommandContext } from "../../program/commands.ts";
import type { GamePlay } from "./session-game.ts";
import type { TurnReport } from "./turn-report.ts";
import type { Timer } from "../terminal/key-terminal.ts";

/** What a flow decides of its play. */
export type Guidance = {
  /** The client's next move; null when input ended. */
  readonly askMove: (view: SessionView, timer?: Timer) => Promise<unknown>;
  /** The key of the text for a move the engine refused. */
  readonly invalidKey: string;
  /** Whether the reminder has the items shown to the client: false without guesses. */
  readonly remindShown?: boolean;
  /** How a finished turn reads; the match's by default. */
  readonly reportTurn?: (turn: PlayedTurn, view: SessionView) => TurnReport;
};

/**
 * The play of the game: the seat, the turns, the reminder and the turn still
 * open, as the match shows them.
 */
function guidedPlay(context: CommandContext, guidance: Guidance): GamePlay {
  const { terminal } = context;
  const report = guidance.reportTurn ?? reportTurn;
  const shown = guidance.remindShown ?? true;
  const printer = newTurnPrinter(
    context,
    ({ player }) => terminal.print(seatLine(player)),
    report,
  );
  return {
    askMove: guidance.askMove,
    showView: printer.showView,
    showOpen: (view) => printer.showOpen(openReport(view)),
    remind: (view) => remind(view, context, shown),
    invalidKey: guidance.invalidKey,
  };
}

/** A game of the client, from its welcome to its end. */
export type GuidedGame = {
  readonly settings: GameSettings;
  /** What the flow says before the game, from the sizes. */
  readonly welcome: (sizes: SetSizes) => readonly string[];
  readonly guidance: Guidance;
  /** The key of the text for input that ended before the game did. */
  readonly stoppedKey: string;
  /** Prints the end of a game that was played to the end. */
  readonly finish: (end: SessionView, context: CommandContext) => Promise<void>;
};

/**
 * Plays a game as the match does: the welcome and the wait for Enter, the
 * moves, and the end. The engine's refusal of the settings is the only thing
 * printed when it cannot be played.
 *
 * @returns False when the game was refused and so not played.
 *
 * @example
 * await playGuided({ settings, welcome, guidance, stoppedKey, finish }, context);
 */
export async function playGuided(
  game: GuidedGame,
  context: CommandContext,
): Promise<boolean> {
  if (!(await introduce(game.welcome, game.settings, context))) {
    return true;
  }
  const session = startGame(game.settings, context);
  if (session === null) {
    return false;
  }
  const play = guidedPlay(context, game.guidance);
  const end = await playGame(session, context, play);
  if (end === null) {
    context.terminal.print(text(game.stoppedKey));
    return true;
  }
  await game.finish(end, context);
  return true;
}

/**
 * Prints why the client cannot take the seat the settings ask for.
 *
 * @example
 * refuseSeat(context, "howToPlay.seatRefused.guess"); // "Cannot play: this practice starts with …"
 */
export function refuseSeat(context: CommandContext, reasonKey: string): false {
  const reason = text(reasonKey);
  printError(context, text("play.cannotPlay", { reason }));
  return false;
}
