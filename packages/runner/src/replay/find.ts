// Finds the control a step names: by role and name, then by its words, then by its path. One and only one
// has to fit. When none does, or when several do, the runner stops and does not guess.
import type { Target } from '@straight-audit/core';
import type { Frame, Locator } from 'playwright';

export type FoundBy = 'name' | 'text' | 'path';
export interface Found {
  readonly control: Locator;
  readonly frame: Frame;
  readonly by: FoundBy;
}

type Role = Parameters<Frame['getByRole']>[0];
const ROLE = /^[a-z]+$/;

const waysTo = (frame: Frame, { role, name, text, css }: Target): (readonly [FoundBy, Locator])[] => [
  ...(ROLE.test(role) && name !== ''
    ? ([['name', frame.getByRole(role as Role, { name, exact: true })]] as const)
    : []),
  ...(text === '' ? [] : ([['text', frame.getByText(text, { exact: true })]] as const)),
  ...(css === '' ? [] : ([['path', frame.locator(`css=${css}`)]] as const)),
];

/** A box drawn by its label cannot be seen itself, so it is taken when it is the only one of its name. */
const theOnly = async (frame: Frame, all: Locator, { css }: Target): Promise<Locator | null> => {
  const visible = all.filter({ visible: true });
  const count = await visible.count();
  if (count === 1) return visible;
  if (count === 0) return (await all.count()) === 1 && (await all.evaluate(isLabelled)) ? all : null;
  if (css === '') return null;
  const both = visible.and(frame.locator(`css=${css}`));
  return (await both.count()) === 1 ? both : null;
};

const isLabelled = (element: Element) => element instanceof HTMLInputElement && (element.labels?.length ?? 0) > 0;

const findIn = async (frame: Frame, target: Target): Promise<Found | null> => {
  for (const [by, all] of waysTo(frame, target)) {
    // A path that is no selector, or a page that is just leaving, finds nothing.
    const control = await theOnly(frame, all, target).catch(() => null);
    if (control) return { control, frame, by };
  }
  return null;
};

/** The first frame is where the shopper is. The others follow in the order given. */
export const findControl = async (frames: readonly Frame[], target: Target): Promise<Found | null> => {
  for (const frame of frames) {
    const found = await findIn(frame, target);
    if (found) return found;
  }
  return null;
};
