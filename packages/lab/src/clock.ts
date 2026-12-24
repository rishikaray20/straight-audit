// Countdowns: when each one ends, and how the time left is written.
import type { Countdown } from './shop.ts';
import type { Scene } from './visit.ts';

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** The end time the server knows, or null when only the page's own script decides it. */
export const endOf = (scene: Scene, { ends, lasts }: Countdown) => {
  if (typeof ends === 'function') return ends(scene);
  if (ends === 'fixed') return scene.opened + lasts;
  return ends === 'session' ? scene.visit.since + lasts : null;
};

const two = (count: number) => String(count).padStart(2, '0');

/** Hours, minutes and seconds left, never below zero. */
export const split = (ms: number): [number, number, number] => {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
};

type TextClock = Exclude<Countdown['clock'], 'boxes'>;
const WRITE: Readonly<Record<Extract<TextClock, string>, (left: [number, number, number]) => string>> = {
  colon: ([hours, minutes, seconds]) => `${hours > 0 ? `${two(hours)}:` : ''}${two(minutes)}:${two(seconds)}`,
  words: ([hours, minutes, seconds]) => `${hours}h ${two(minutes)}m ${two(seconds)}s`,
  hindi: ([hours, minutes, seconds]) => `${hours} घंटे ${two(minutes)} मिनट ${two(seconds)} सेकंड`,
};
export const clockText = (clock: TextClock, ms: number) =>
  (typeof clock === 'string' ? WRITE[clock] : clock.write)(split(ms));
export const clockBoxes = (ms: number) => split(ms).map(two);
