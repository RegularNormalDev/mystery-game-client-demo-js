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
  GameSettings,
  TurnEvent,
} from "../core/client-core.ts";
import type { SetSizes } from "mystery-game-engine";

import { finalAnswerGameOf } from "../shared/game/client-games.ts";
import { formatItems } from "../shared/view/formatting.ts";
import { actionReader } from "../shared/game/read-items.ts";
import { playGuided } from "../shared/game/guided-play.ts";
import type { GuidedGame } from "../shared/game/guided-play.ts";
import { exampleItems, welcomeMystery } from "../shared/game/introduction.ts";
import {
  askUntilRead,
  outOfTimeLine,
  reportWinner,
} from "../shared/game/session-game.ts";
import { entryAt } from "../shared/entry-at.ts";
import { verdictStep } from "../shared/game/turn-report.ts";
import { text } from "../shared/view/texts.ts";
import type { CommandContext } from "../program/commands.ts";
import type { CommandOptions } from "../shared/command-line/arguments.ts";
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
): Promise<boolean> {
  const allowance = context.animation.allowance(options.players);
  const settings = finalAnswerGameOf(options, allowance);
  return playGuided(finalAnswerOf(settings, context), context);
}

function finalAnswerOf(
  settings: GameSettings,
  context: CommandContext,
): GuidedGame {
  return {
    settings,
    welcome: welcomeLines,
    guidance: {
      askMove: (_facts, timer) => askForAnswer(context, timer),
      invalidKey: "finalAnswer.invalid",
      remindShown: false,
      reportTurn: reportAnswer,
    },
    stoppedKey: "finalAnswer.noAnswer",
    finish: ({ facts }, context) => reportWinner(facts, context),
  };
}

/** The mystery, and how to give the Final Answer. */
function welcomeLines(sizes: SetSizes): readonly string[] {
  const size = sizes.finalAnswerSetSize;
  return [
    welcomeMystery(sizes),
    ...text("finalAnswer.welcome", {
      size,
      example: exampleItems(size),
    }).split("\n"),
  ];
}

/** Null when input ended, TIME_UP when the countdown ran out. */
function askForAnswer(
  context: CommandContext,
  timer?: Timer,
): Promise<unknown> {
  return askUntilRead(
    context,
    text("finalAnswer.prompt"),
    text("finalAnswer.notAnAnswer"),
    actionReader(FinalAnswerAction),
    timer,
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
