# Playing the game in your own app

`mystery-game-client/core` plays a game, for one person or several, with bots in the other seats, and prints nothing. Your app draws the screen and passes on what the person chooses. It runs in a browser, a web view and Node.

## Link it

This repository is not on npm. Add it to your app's repository as a submodule that follows `main`, inside the app's folder, and link it as a package:

```sh
git submodule add -b main https://github.com/RegularNormalDev/mystery-game-client-demo-js.git client-demo
git submodule update --init --recursive
npm install ./client-demo
```

The second command also brings the engine, which npm links by itself. After cloning your app somewhere else, run it before `npm install`.

The package is TypeScript source, with no build step, so your app needs a tool that reads TypeScript, such as Vite or esbuild. If your app type-checks with `tsc`, set `"moduleResolution": "bundler"` (or `"nodenext"`), `"allowImportingTsExtensions": true` and `"noEmit": true`, with `"ES2023"` or later in `"lib"`. Leave `noUnusedParameters` off, which a new Vite app turns on: it would also check the engine's source, and fail there.

## Play a game

```ts
import {
  GuessAction,
  MoveStatus,
  isInvalid,
  lookAtGame,
  matchGame,
  sendClientMove,
  startClientGame,
} from "mystery-game-client/core";
import type { GameUpdate } from "mystery-game-client/core";

const secondsNow = () => Date.now() / 1000;

/** Secret and random, because every random choice of the game follows from it. */
function newSeed(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

const sizes = {
  globalSize: 10,
  finalAnswerSetSize: 3,
  playerCount: 4,
  playerSetSize: 1,
};
const blocks = { position: null, turnTime: 60, responseTime: 30 };
const playerId = crypto.randomUUID();

const game = startClientGame(
  matchGame(playerId, sizes, blocks),
  playerId,
  secondsNow(),
  newSeed(),
);
if (isInvalid(game)) {
  throw new Error(game.reason); // such as "at least 2 players are needed"
}

function draw({ facts, newEvents }: GameUpdate): void {
  console.log(facts.playerSet, newEvents);
}

draw(lookAtGame(game, secondsNow()));

/** Call it when the person makes a guess. */
export function guess(items: readonly number[]): void {
  if (isInvalid(game)) return;
  const move = { kind: GuessAction, move: items };
  const result = sendClientMove(game, move, secondsNow());
  if (result.status === MoveStatus.Refused) {
    console.log(result.reason); // nothing changed: ask again
    return;
  }
  draw(result.update); // Accepted, or TooLate
}
```

For one person there are four games: `matchGame` is the complete one, `finalAnswerGame` has only Final Answers, and `guessGame` and `guessingResponseGame` are tutorials of one turn. In `guessingResponseGame` the person responds from position 2 (`FIRST_RESPONDER_POSITION`), or from a later one that you pass as its third argument; position 1 (`GUESSER_POSITION`) is the bot's guess. The seed is a text of 64 characters, each one from `0` to `9` or from `a` to `f`. The same seed, settings and moves give the same game. In a test, a short one is easier to read: `"7".padStart(64, "0")`. Never use one in a real game, because it is easy to guess.

## The welcome

Before the game starts, `gameSetSizesOf(settings)` gives how many items each set will have, for a text that explains the game: `globalSize`, `finalAnswerSetSize`, `playerCount`, `playerSetSize` and `remainingItemSetSize`, the items that nobody holds. Settings the engine refuses give `Invalid` with its reason instead, so check it with `isInvalid`:

```ts
const setSizes = gameSetSizesOf(matchGame(playerId, sizes, blocks));
if (!isInvalid(setSizes)) {
  console.log(setSizes.remainingItemSetSize); // 3
}
```

## Moves

The bots play at once, so with one person it is always their turn, until `facts.isGameOver`. With several people, somebody must act when `facts.positionsToAct` has their `facts.position`. `facts.guessToRespondTo` says which move is needed:

- **It is null:** a main action, `{ kind: GuessAction, move: items }` or `{ kind: FinalAnswerAction, move: items }`, with `facts.finalAnswerSetSize` items.
- **It is a guess:** a response. `facts.allowedMoves` has every one the engine accepts, ready to send: `{ type: ResponseType.Show, item }` for each item that can be shown, or `{ type: ResponseType.Skip }`.

`sendClientMove` answers with a `status`:

- `Accepted`: `update` is the game after the move, and after the bots played.
- `Refused`: `reason` is the engine's, in English. Nothing changed.
- `TooLate`: the turn the person saw is over, because its time ended or they were away, so the move was not sent. `update` is the game now.

## What to show

An update has three parts:

- `facts`: the game as it is now. It has only what this person may know, such as `playerSet`, `shownToYou`, `players` with their status, and at the end `winner` and `finalAnswerSet`.
- `events`: everything that happened, in order. Use it to draw the whole game again.
- `newEvents`: the last of them, those no update gave before. Use it to animate.

Each event has a `type`:

- `Guessed`, with `position` and `items`. The responses follow it.
- `Skipped`, with `position`.
- `Showed`, with `position` and `item`, which is `Hidden` when the person may not know it.
- `NobodyShowed`: every other player skipped.
- `Answered`, with `position`, `items` and the `outcome`, `Won` or `Lost`.
- `RanOutOfTime`, with `position`: the time of a main turn ended.
- `WasAway`, with `position`: a main turn passed because its player was away.

`endsTurn(event)` says whether the turn ends with it. A guess may still be open when the person must respond: its other events come in the next update.

`game.session` holds every hidden set. Never show it.

## Time limits

Times are in seconds, on the clock you pass as `now`. `facts.timeEndsAt` is null without a limit. Draw the countdown with `secondsLeft(facts.timeEndsAt, now)`, and call `lookAtGame` when it reaches 0: the engine then plays the turn, and the update says what happened. If your app animates what the bots did, the clock runs meanwhile, so choose a longer limit.

An app that plays for several people also needs a timer, because nobody may be looking when a time ends: call `tickGame(game, now)`, for example every second. When it gives `true`, something changed, so look at the game again for everyone.

## Several people

`groupGame` is the complete game for several people. Bots play the positions that are left:

```ts
const settings = groupGame(["ana", "eva"], sizes, {
  positions: null, // or one for each person
  turnTime: 60,
  responseTime: 30,
});
const anaGame = startClientGame(settings, "ana", secondsNow(), newSeed());
if (!isInvalid(anaGame)) {
  const evaGame = joinClientGame(anaGame, "eva", secondsNow());
}
```

Each person has their own game to look at and to send moves with, and all of them play the same one. After a move, look at the game of every person. Somebody who reloads the app joins again: their first update has every event so far.

## Pause, away players and bots

Each of these takes the game of anybody in it, and answers `Valid`, or `Invalid` with the engine's reason:

- `pauseGame(game, now)` and `resumeGame(game, now)`: nobody can act during a pause. `facts.isPaused` says so, and `facts.remainingTime` how many seconds are left for whoever must act.
- `markPlayerAway(game, playerId, now)` and `markPlayerPresent(game, playerId, now)`: the main turns of who is away pass at once, and the engine responds for them. When everyone is away, the game pauses by itself, and goes on only with `resumeGame`.
- `replacePlayerWithBot(game, playerId, now)` and `reclaimPlayerSeat(game, playerId, now)`: a bot plays the seat until its player takes it back.

`facts.seatStates` has one state for each position: `Present`, `Away` or `Bot`. A player who must act loses that turn as soon as they are marked as away. To decide first what to do, pause the game before.

## A table: when a player goes away

An app with several people can leave this to a table. It says who sits where, pauses the game while something is decided, and lets it go on:

```ts
const table = openTable(anaGame, { voteTime: 30 }, now);
if (!isInvalid(table)) {
  playerLeft(table, "eva", now); // the connection of eva is lost
  tableFacts(table, now).vote; // the others vote on what to do
  castVote(table, "ana", { vote: 1, choice: AwayChoice.Bot }, now);
  playerIsBack(table, "eva", now); // also when a bot had their seat
}
```

- `voteTime` is the seconds of each vote. With null nobody votes: the turns of who left pass, until they are back.
- The choices are `Wait` (the game stays paused), `PassTurns` and `Bot`. The one with the most votes wins; with a tie or no votes, the turns pass.
- Everyone present votes, also who is eliminated. A vote ends when all of them have voted, when its time ends, or when the player is back. If a second player leaves meanwhile, a vote about them follows.
- Waiting has no limit: `endWait(table, playerId, now)` ends it, and the turns of the player pass.
- `pauseTable(table, now)` and `resumeTable(table, now)` pause the game for any other reason. A saved game that came back needs `resumeTable` too.
- Call `tickTable(table, now)` every second, instead of `tickGame`. When it gives `true`, something changed for everyone.

`table.people` has everyone's own `game`, to look at and to send moves with. With a table, use its functions and not the ones of the section before, so that a vote and a pause do not get in each other's way.

## On several machines

One machine, the host, plays the game of a table. The others, the guests, only get what their player may see. The core writes and reads the messages, and your app carries them, for example over a WebSocket or WebRTC, as JSON.

On the host:

```ts
// After the start, and after every call that changed something.
send(updateLetters(table, now));

// When a message comes. Your app knows from the connection who sent it.
send(receiveFromGuest(table, "eva", JSON.parse(text), now));

function send(letters: readonly Letter[]): void {
  for (const { playerId, message } of letters) {
    connections.get(playerId)?.send(JSON.stringify(message));
  }
}
```

On a guest:

```ts
const guest = openGuest();

function onMessage(text: string): void {
  const news = receiveFromHost(guest, JSON.parse(text), secondsNow());
  if (news?.type === HostMessageType.Update) {
    draw(news.update); // the same update as in a game on this machine
    drawVote(news.table.vote);
  } else if (news !== null) {
    showProblem(news.status, news.reason); // the last message changed nothing
  }
}

// What the person chose, with the facts they saw.
socket.send(
  JSON.stringify(mainActionMessage(facts, ActionName.Guess, [1, 2, 3])),
);
```

- `responseMessage(facts, response)` answers a guess, and `voteMessage(vote.number, choice)` votes.
- The host's own person can play in the same way, with messages that never leave the machine.
- An update has the whole game, so after a lost connection the next one is enough. A guest that starts again calls `openGuest`.
- Machines do not have the same clock. A message says how many seconds are left, and `receiveFromHost` gives the times on the guest's clock.
- `receiveFromGuest` checks everything it gets, and answers `Refused` with the engine's reason, `TooLate` or `NotUnderstood`. A move counts only for the turn its person saw.
- Positions stand for people in the messages, never player IDs. Your app sends the names.

Your app still does the connections, who each player is, removing somebody, and keeping saved games.

## Save a game and show it again

`saveClientGame(game, now)` gives a `SavedGame`, plain data that you can write with `JSON.stringify`. `restoreClientGame(saved, playerId, now)` brings the game back, here or on another machine. An unfinished game comes back paused: let the others join, and call `resumeGame`.

Its `log` shows a game again. `replaySteps(log)` says how many steps it has, and `lookAtReplay(log, playerNumber, step)` gives an update after each one, from 0, the start. The player number is the place in the player IDs of the settings, from 1, because a log has no IDs.

A saved game and its log hold the seed and every hidden set. Show them to nobody before the game is over.

## The wording of the terminal

Every sentence of the terminal client is in English in `mystery-game-client/texts`, if you want to reuse one:

```ts
import { text } from "mystery-game-client/texts";

text("finalAnswer.winner", { position: 2 }); // "Winner: player 2"
```

The keys are in `src/shared/view/texts.en.json`. They follow the terminal, so they can change with it.

## Limits

- The machine that plays the game holds every hidden set, also with several people. That is fine between friends; strangers need a server that no player controls.
- An app imports only `mystery-game-client/core` and `mystery-game-client/texts`.
