// Plays the steps of a journey one after the other. It stops at the first thing it cannot do as written, and
// says which step that was. It never tries something else instead.
import type { ReplayStep } from '@straight-audit/core';
import { type Guest, typedFor } from './guest.ts';
import type { Aimed, Pressed } from './press.ts';
import type { Tab } from './tab.ts';
import type { Watcher } from './watcher.ts';

export const REASONS = ['not-found', 'pays', 'host', 'phone-code', 'no-answer', 'too-long'] as const;
export interface Stop {
  /** Counted from 0. */
  readonly step: number;
  readonly reason: (typeof REASONS)[number];
  /** The words or the host that made it stop, when there are any. Text from a page. */
  readonly what: string;
}

/** The product never goes past a phone code. Only a test on a shop of its own may say otherwise. */
export type AtPhoneCode = 'stop' | 'go-on';

export interface Player {
  readonly tab: Tab;
  readonly watcher: Watcher;
  readonly guest: Guest;
  readonly site: string;
  readonly atPhoneCode: AtPhoneCode;
  /** Waits between two actions, as a person would. */
  readonly pause: () => Promise<void>;
}

const HALT = (step: number, reason: Stop['reason'], what = ''): Stop => ({ step, reason, what });

const press = async (player: Player, step: Aimed, index: number): Promise<Stop | null> => {
  const { tab, watcher, guest } = player;
  await player.pause();
  const found = await tab.find(step.target);
  if (!found) return HALT(index, 'not-found');
  // The page as it is when the shopper decides. Something may have changed since the last look.
  await watcher.look(index);
  if (step.do === 'fill') watcher.type(typedFor(guest, step.guest));
  const pressed: Pressed | null = await tab.press(found, step).catch(() => null);
  if (!pressed) return HALT(index, 'no-answer');
  if (!pressed.done) return HALT(index, 'pays', pressed.refused);
  watcher.note(step, found.by, pressed);
  return null;
};

const playStep = async (player: Player, step: ReplayStep, index: number): Promise<Stop | null> => {
  const { tab, watcher, site } = player;
  if (step.do === 'open') {
    if (index > 0) await player.pause();
    watcher.arrive();
    await tab.open(new URL(step.path, site).href);
  } else {
    const stop = await press(player, step, index);
    if (stop) return stop;
  }
  await tab.settle();
  const host = tab.refusedHost();
  if (host !== null) return HALT(index, 'host', host);
  await watcher.look(index + 1);
  return watcher.book.isFull() ? HALT(index, 'too-long') : null;
};

const isAtCode = ({ watcher, atPhoneCode }: Player) => atPhoneCode === 'stop' && watcher.last()?.stage === 'otp';

/** Null when every step was played. */
export const play = async (player: Player, steps: readonly ReplayStep[]): Promise<Stop | null> => {
  for (const [index, step] of steps.entries()) {
    const stop = isAtCode(player)
      ? HALT(index, 'phone-code')
      : await playStep(player, step, index).catch(broken(index));
    if (stop) return stop;
  }
  // The last step has no next one before which a late change would be seen, such as a fee for the chosen way to pay.
  await player.tab.linger();
  await player.watcher.look(steps.length).catch(() => undefined);
  return null;
};

/** A page that cannot be read at all ends the journey, and not the whole run. */
const broken = (index: number) => (error: Error) => HALT(index, 'no-answer', error.name);
