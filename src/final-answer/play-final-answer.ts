// An interactive final answer game: the client sits where --position says,
// or where the engine draws, and the bots answer at once, at random, until
// somebody wins. The engine decides every outcome; this file only asks and
// reports.
import {
  FinalAnswerAction,
  PlayerStatus,
  TurnEventType,
} from "../core/client-core.ts";
import type {
  AnsweredEvent,
  GameFacts,
  TurnEvent,
} from "../core/client-core.ts";

import { finalAnswerGameOf } from "../shared/game/client-games.ts";
import { formatItems } from "../shared/view/formatting.ts";
import { mainMoveReader } from "../shared/game/read-items.ts";
import {
  askUntilRead,
  newTurnPrinter,
  outOfTimeLine,
  playGame,
  printGlobalItemSet,
  reportWinner,
  startGame,
} from "../shared/game/session-game.ts";
import { entryAt } from "../shared/entry-at.ts";
import { verdictStep } from "../shared/game/turn-report.ts";
import { text } from "../shared/view/texts.ts";
import type { CommandContext, Terminal } from "../program/commands.ts";
import type { CommandOptions } from "../shared/command-line/arguments.ts";
import type { GamePlay } from "../shared/game/session-game.ts";
import type { TurnReport } from "../shared/game/turn-report.ts";
import type { Timer } from "../shared/terminal/key-terminal.ts";

/**
 * @example
 * await playFinalAnswerMatch({ global: 10, "final-answer-set": 3, players: 4,
 *   "player-set": 1 }, context);
 */
export async function playFinalAnswerMatch(
  options: CommandOptions,
  context: CommandContext,
): Promise<void> {
  const { terminal } = context;
  const allowance = context.animation.allowance(options.players);
  const game = startGame(finalAnswerGameOf(options, allowance), context);
  if (game === null) {
    return;
  }
  const end = await playGame(game, context, finalAnswerPlay(context));
  if (end === null) {
    terminal.print(text("finalAnswer.noAnswer"));
    return;
  }
  await reportWinner(end.facts, context);
}

function finalAnswerPlay(context: CommandContext): GamePlay {
  const { terminal } = context;
  return {
    askMove: (_facts, timer) => askForAnswer(terminal, timer),
    showUpdate: newTurnPrinter(
      context,
      (facts) => announceGame(facts, terminal),
      reportAnswer,
    ).showUpdate,
    remind: (facts) => printGlobalItemSet(facts, terminal),
    invalidKey: "finalAnswer.invalid",
  };
}

/** Null when input ended, TIME_UP when the countdown ran out. */
function askForAnswer(terminal: Terminal, timer?: Timer): Promise<unknown> {
  return askUntilRead(
    terminal,
    "finalAnswer.prompt",
    "play.notNumbers",
    mainMoveReader(FinalAnswerAction),
    timer,
  );
}

function announceGame(facts: GameFacts, terminal: Terminal): void {
  terminal.print(
    text("finalAnswer.pick", {
      size: facts.finalAnswerSetSize,
      position: facts.position,
      players: facts.players.length,
    }),
  );
}

/**
 * A Final Answer, and the status it gave its player: Winner or Eliminated,
 * which no later turn changes. With animation, the status is the verdict
 * revealed after the answer.
 */
function reportAnswer(
  events: readonly TurnEvent[],
  facts: GameFacts,
): TurnReport {
  const turn = entryAt(events, 0);
  if (turn.type === TurnEventType.RanOutOfTime) {
    return { line: outOfTimeLine(turn.position), head: null, steps: [] };
  }
  if (turn.type !== TurnEventType.Answered) {
    throw new Error(`expected an answer, got ${JSON.stringify(turn)}`);
  }
  return reportStatus(turn, facts);
}

function reportStatus(
  { position, items: answer }: AnsweredEvent,
  facts: GameFacts,
): TurnReport {
  const { status } = entryAt(facts.players, position - 1);
  const items = formatItems(answer);
  return {
    line: text("finalAnswer.playerAnswers", { position, items, status }),
    head: text("play.answerHead", { position, items }),
    deciding:
      position === facts.position ? null : text("play.deciding", { position }),
    steps: [verdictStep(status === PlayerStatus.Winner, status)],
  };
}
