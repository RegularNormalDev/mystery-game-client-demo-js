// Drives the browser terminal the way a user does: click, type, Enter.
// The typed shell is at /?mode=shell; plain / is the arrow-key menu.
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** Both off by default, so the tests stay fast. */
type TerminalOptions = {
  /** A speed (fast, normal, slow) to pace the games as a user sees them. */
  readonly animation?: string;
  /** The emoji markers. */
  readonly emoji?: boolean;
  /** The color of errors and warnings. */
  readonly color?: boolean;
};

function onOff(on: boolean): string {
  return on ? "on" : "off";
}

/**
 * Opens the page and waits for the shell prompt.
 */
export async function openTerminal(
  page: Page,
  { animation, emoji, color }: TerminalOptions = {},
): Promise<void> {
  const speed = animation === undefined ? "" : `&animation=${animation}`;
  const marks = emoji === undefined ? "" : `&emoji=${onOff(emoji)}`;
  const paint = color === undefined ? "" : `&color=${onOff(color)}`;
  await page.goto(`/?mode=shell${speed}${marks}${paint}`);
  await expect(page.locator("#transcript")).toContainText("mystery> ");
  await page.locator("#terminal").click();
}

export async function typeLine(page: Page, line: string): Promise<void> {
  await page.keyboard.type(line);
  await page.keyboard.press("Enter");
}
