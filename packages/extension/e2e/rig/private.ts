// Looks for a person in everything the extension keeps: words, stores, the console and pictures.
import { expect } from '@playwright/test';
import { type Journey, type PackData, refIn } from '@straight-audit/core';
import { openPicture, type PictureReader } from './reader.ts';
import type { Recorder } from './recorder.ts';

/** Every line of the shop and of the extension that reached a console. */
export const listenTo = ({ context, worker }: Recorder): readonly string[] => {
  const lines: string[] = [];
  for (const source of [context, worker]) source.on('console', (message) => lines.push(message.text()));
  return lines;
};

/** The pictures are taken out, because their letters can spell anything. They are read one by one below. */
export const expectNobodyInWords = (texts: Readonly<Record<string, unknown>>, tells: RegExp) => {
  for (const [place, kept] of Object.entries(texts))
    expect(JSON.stringify(kept).replace(/"webp":"[^"]*"/g, ''), place).not.toMatch(tells);
};

/** What the shop itself writes on a page. A picture without any of it was not read, so it proves nothing. */
const SHOP = /kapas|total|bag|pay|address|club|month|phone|otp/i;

/** Reads each stored picture and looks at the pixels that should be covered. Gives back what kinds of page they show. */
export const expectNobodyInPictures = async (
  { page }: Recorder,
  reader: PictureReader,
  { pack, journey }: { readonly pack: PackData; readonly journey: Journey | undefined },
  tells: RegExp,
): Promise<readonly string[]> => {
  const { purpose, observations } = journey ?? { purpose: 'purchase', observations: [] };
  const pictured = observations.flatMap(({ shot, stage }) => (shot ? [{ shot, stage }] : []));
  for (const { shot, stage } of pictured) {
    const webp = pack.shots.find(({ id }) => id === refIn(purpose, shot.id))?.webp;
    if (!webp) throw new Error(`The picture of ${stage} is missing.`);
    const { png, spread } = await openPicture(page, webp, shot.painted);
    expect(spread, stage).toBeLessThan(24);
    const words = await reader.wordsIn(png);
    expect(words, stage).not.toMatch(tells);
    expect(words, stage).toMatch(SHOP);
  }
  return pictured.map(({ stage }) => stage);
};
