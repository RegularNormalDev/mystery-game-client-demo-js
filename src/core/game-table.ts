// The people who play one game together, and what happens when one of them
// goes away: their turns pass, or first the others vote. While they vote or
// wait the game is paused, so nobody loses time. A second player who goes away
// during a vote gets a vote of their own after it. The app says who left and
// who is back, and the engine decides what each call does to the game.
import { SeatState, isInvalid } from "mystery-game-engine";
import type { Check, Invalid, PlayerId } from "mystery-game-engine";

import { AwayChoice, mostVoted } from "./away-vote.ts";
import { gameOf, viewOf } from "./client-game.ts";
import {
  markPlayerAway,
  markPlayerPresent,
  pauseGame,
  reclaimPlayerSeat,
  replacePlayerWithBot,
  resumeGame,
  tickGame,
} from "./game-control.ts";
import type { AwayChoiceName } from "./away-vote.ts";
import type { ClientGame } from "./client-game.ts";

/** One person at the table, there or away. */
export type TablePerson = {
  readonly playerId: PlayerId;
  readonly position: number;
  /** To look at the game and to send moves, as this person. */
  readonly game: ClientGame;
};

type OpenVote = {
  /** 1 for the first vote of the table, so a late ballot never counts later. */
  readonly number: number;
  readonly about: TablePerson;
  readonly endsAt: number;
  readonly ballots: Map<PlayerId, AwayChoiceName>;
};

/** What a vote decided. */
export type VoteResult = {
  readonly number: number;
  /** Of the player who went away. */
  readonly position: number;
  readonly choice: AwayChoiceName;
};

/** The functions of this file change it. */
export type GameTable = {
  /** In the order of the player IDs of the settings. */
  readonly people: readonly TablePerson[];
  /** Any person's game, for what is the same for everyone. */
  readonly game: ClientGame;
  readonly voteTime: number | null;
  votesOpened: number;
  vote: OpenVote | null;
  lastResult: VoteResult | null;
  /** Who went away during the vote about somebody else, in order. */
  votesToHold: readonly TablePerson[];
  /** Who the others chose to wait for. */
  awaited: readonly TablePerson[];
  isPausedByApp: boolean;
};

export type TableRules = {
  /** Seconds for each vote, or null: nobody votes, and the turns pass. */
  readonly voteTime: number | null;
};

/** What everyone at the table may know, besides the game. */
export type TableFacts = {
  readonly vote: {
    readonly number: number;
    /** Of the player who went away. */
    readonly position: number;
    readonly endsAt: number;
    /** Everyone present, also who is eliminated. */
    readonly voters: readonly number[];
    /** Who has voted already, but not what. */
    readonly voted: readonly number[];
  } | null;
  /** The last vote that ended, or null. */
  readonly lastResult: VoteResult | null;
  /** The positions the game waits for. */
  readonly waitingFor: readonly number[];
  readonly isPausedByApp: boolean;
};

export const BallotStatus = Object.freeze({
  Counted: "Counted",
  /** That vote is over, or there never was one. */
  NoSuchVote: "NoSuchVote",
  /** Only who is present votes. */
  NotAVoter: "NotAVoter",
} as const);

export type BallotStatusName = (typeof BallotStatus)[keyof typeof BallotStatus];

/**
 * @example
 * const table = openTable(startClientGame(settings, "ana", now, seed), { voteTime: 30 }, now);
 *
 * @param game Of any player: a new one, or one that was saved. A game that is
 *   paused, as a saved one is, stays so until resumeTable.
 * @returns The reason why there is no game, when there is none.
 */
export function openTable(
  game: ClientGame | Invalid,
  { voteTime }: TableRules,
  now: number,
): GameTable | Invalid {
  if (isInvalid(game)) {
    return game;
  }
  return {
    people: peopleOf(game, now),
    game,
    voteTime,
    votesOpened: 0,
    vote: null,
    lastResult: null,
    votesToHold: [],
    awaited: [],
    isPausedByApp: viewOf(game, now).isPaused,
  };
}

/**
 * This player does not play now. The others vote on what to do, when the table
 * has a time to vote; else the turns of the player pass.
 *
 * @example
 * playerLeft(table, "eva", now).status; // "Valid"
 *
 * @returns Invalid with the engine's reason, such as for an eliminated player:
 *   they have no turns to pass, so nothing changes.
 */
export function playerLeft(
  table: GameTable,
  playerId: PlayerId,
  now: number,
): Check {
  tickTable(table, now);
  if (table.voteTime === null) {
    return markPlayerAway(table.game, playerId, now);
  }
  // The pause comes first: in a running game a player who must act would lose
  // that turn before anybody votes.
  pauseGame(table.game, now);
  const answer = markPlayerAway(table.game, playerId, now);
  if (!isInvalid(answer)) {
    const left = table.people.filter((one) => one.playerId === playerId);
    table.votesToHold = [...table.votesToHold, ...left];
  }
  goOn(table, now);
  return answer;
}

/**
 * This player plays again, also when a bot had their seat. The vote about
 * them, or the wait for them, is over.
 *
 * @example
 * playerIsBack(table, "eva", now).status; // "Valid"
 *
 * @returns Invalid with the engine's reason, such as for a player who never
 *   went away.
 */
export function playerIsBack(
  table: GameTable,
  playerId: PlayerId,
  now: number,
): Check {
  tickTable(table, now);
  const answer = takeSeat(table, playerId, now);
  if (isInvalid(answer)) {
    return answer;
  }
  const isOther = (one: TablePerson) => one.playerId !== playerId;
  table.votesToHold = table.votesToHold.filter(isOther);
  table.awaited = table.awaited.filter(isOther);
  if (table.vote?.about.playerId === playerId) {
    table.vote = null;
  }
  goOn(table, now);
  return answer;
}

/**
 * One person's vote. A second one takes the place of the first. The vote ends
 * when everyone present has voted, or when its time ends.
 *
 * @example
 * castVote(table, "ana", { vote: 1, choice: AwayChoice.Bot }, now); // "Counted"
 *
 * @param ballot With the number of the vote, as tableFacts gives it.
 */
export function castVote(
  table: GameTable,
  playerId: PlayerId,
  ballot: { readonly vote: number; readonly choice: AwayChoiceName },
  now: number,
): BallotStatusName {
  tickTable(table, now);
  if (table.vote?.number !== ballot.vote) {
    return BallotStatus.NoSuchVote;
  }
  if (!votersOf(table, now).some((one) => one.playerId === playerId)) {
    return BallotStatus.NotAVoter;
  }
  table.vote.ballots.set(playerId, ballot.choice);
  goOn(table, now);
  return BallotStatus.Counted;
}

/**
 * Stops waiting for a player: their turns pass from now on.
 *
 * @example
 * endWait(table, "eva", now); // true
 *
 * @returns False when the table does not wait for them.
 */
export function endWait(
  table: GameTable,
  playerId: PlayerId,
  now: number,
): boolean {
  tickTable(table, now);
  const others = table.awaited.filter((one) => one.playerId !== playerId);
  if (others.length === table.awaited.length) {
    return false;
  }
  table.awaited = others;
  goOn(table, now);
  return true;
}

/**
 * Pauses the game for any other reason, until resumeTable. A vote can go on
 * meanwhile.
 *
 * @example
 * pauseTable(table, now); // true
 *
 * @returns False when it is paused like this already, or the game is over.
 */
export function pauseTable(table: GameTable, now: number): boolean {
  tickTable(table, now);
  pauseGame(table.game, now);
  if (table.isPausedByApp || !viewOf(table.game, now).isPaused) {
    return false;
  }
  table.isPausedByApp = true;
  return true;
}

/**
 * Ends the pause of pauseTable, or the one of a saved game. The game goes on
 * when nobody votes or waits.
 *
 * @example
 * resumeTable(table, now); // true
 *
 * @returns False when there is no such pause.
 */
export function resumeTable(table: GameTable, now: number): boolean {
  tickTable(table, now);
  if (!table.isPausedByApp) {
    return false;
  }
  table.isPausedByApp = false;
  goOn(table, now);
  return true;
}

/**
 * Ends what has no time left: a vote, or somebody's turn. Call it often, such
 * as every second.
 *
 * @example
 * tickTable(table, now); // false: nothing ended
 *
 * @returns True when something changed for everyone.
 */
export function tickTable(table: GameTable, now: number): boolean {
  const { vote } = table;
  if (vote !== null) {
    goOn(table, now);
  }
  const hasGameChanged = tickGame(table.game, now);
  return hasGameChanged || vote !== table.vote;
}

/**
 * @example
 * tableFacts(table, now).vote?.position; // 2: the others vote about player 2
 */
export function tableFacts(table: GameTable, now: number): TableFacts {
  const { vote, lastResult, awaited, isPausedByApp } = table;
  const voters = votersOf(table, now);
  return {
    vote: vote && {
      number: vote.number,
      position: vote.about.position,
      endsAt: vote.endsAt,
      voters: positionsOf(voters),
      voted: positionsOf(
        voters.filter(({ playerId }) => vote.ballots.has(playerId)),
      ),
    },
    lastResult,
    waitingFor: positionsOf(awaited),
    isPausedByApp,
  };
}

/** Ends and opens votes, and lets the game go on when nothing stops it. */
function goOn(table: GameTable, now: number): void {
  if (table.vote !== null && isVoteOver(table, table.vote, now)) {
    applyVote(table, table.vote, now);
  }
  if (table.vote === null && table.votesToHold.length > 0) {
    openNextVote(table, now);
    goOn(table, now); // over at once when nobody is there to vote
    return;
  }
  if (!isStopped(table)) {
    // Refused when the game is not paused, or when everyone is away. Then it
    // goes on when somebody is back.
    resumeGame(table.game, now);
  }
}

function isStopped({ vote, awaited, isPausedByApp }: GameTable): boolean {
  return vote !== null || awaited.length > 0 || isPausedByApp;
}

function openNextVote(table: GameTable, now: number): void {
  const [about, ...later] = table.votesToHold;
  if (about === undefined || table.voteTime === null) {
    return;
  }
  table.votesToHold = later;
  table.votesOpened += 1;
  table.vote = {
    number: table.votesOpened,
    about,
    endsAt: now + table.voteTime,
    ballots: new Map(),
  };
}

function isVoteOver(
  table: GameTable,
  { endsAt, ballots }: OpenVote,
  now: number,
): boolean {
  return (
    now >= endsAt ||
    votersOf(table, now).every(({ playerId }) => ballots.has(playerId))
  );
}

/** The vote of somebody who went away since then does not count. */
function applyVote(
  table: GameTable,
  { number, about, ballots }: OpenVote,
  now: number,
): void {
  const votes = votersOf(table, now).flatMap(
    ({ playerId }) => ballots.get(playerId) ?? [],
  );
  const choice = mostVoted(votes);
  table.vote = null;
  table.lastResult = { number, position: about.position, choice };
  if (choice === AwayChoice.Wait) {
    table.awaited = [...table.awaited, about];
  }
  if (choice === AwayChoice.Bot) {
    replacePlayerWithBot(table.game, about.playerId, now);
  }
}

function takeSeat(table: GameTable, playerId: PlayerId, now: number): Check {
  const person = table.people.find((one) => one.playerId === playerId);
  return person !== undefined &&
    seatStateOf(table, person, now) === SeatState.Bot
    ? reclaimPlayerSeat(table.game, playerId, now)
    : markPlayerPresent(table.game, playerId, now);
}

/** Everyone present, also who is eliminated. */
function votersOf(table: GameTable, now: number): readonly TablePerson[] {
  return table.people.filter(
    (person) => seatStateOf(table, person, now) === SeatState.Present,
  );
}

function seatStateOf(
  { game }: GameTable,
  { position }: TablePerson,
  now: number,
): string | undefined {
  return viewOf(game, now).seatStates.find((seat) => seat.position === position)
    ?.state;
}

function positionsOf(people: readonly TablePerson[]): readonly number[] {
  return people.map(({ position }) => position);
}

function peopleOf(game: ClientGame, now: number): readonly TablePerson[] {
  return game.session.settings.playerIds.map((playerId) => {
    const own = gameOf(game.session, playerId, now);
    if (isInvalid(own)) {
      throw new Error(`a player of the game has no view: ${own.reason}`);
    }
    const { position } = viewOf(own, now).player;
    return { playerId, position, game: own };
  });
}
