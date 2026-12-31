// What a menu session gives a flow screen in tests: the seed of the engine,
// and a clock that stands still.
import { FakeClock } from "./fake-clock.ts";
import { seedOf } from "../../src/shared/game/seed.ts";
import { NO_ANIMATION } from "../../src/shared/view/animation.ts";
import type { CommandContext, Terminal } from "../../src/program/commands.ts";

/** @param seed As typed: a short one is filled up, as the program does. */
export function makeContext(seed: string, terminal: Terminal): CommandContext {
  return {
    terminal,
    seed: seedOf(seed),
    debugLog: () => {},
    now: new FakeClock().now,
    animation: NO_ANIMATION,
  };
}
