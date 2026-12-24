import { assess, type Finding, formatRupees, type Paise } from '@straight-audit/core';
import { describe, expect, test } from 'vitest';
import { assessMadeUp, journeyWith } from '../scenes/journeys.ts';
import { isFrom, sayNumber, sayWhatHappened, tellStory } from '../src/journey/story.ts';

const storyWith = (scripts: number) => {
  const journey = journeyWith(scripts);
  return tellStory(journey, assessMadeUp(journey.observations, scripts));
};
const withFindings = (scripts: number, change: (findings: Finding[]) => Finding[]) => {
  const journey = journeyWith(scripts);
  const assessment = assessMadeUp(journey.observations, scripts);
  return tellStory(journey, { ...assessment, findings: change([...assessment.findings]) });
};

describe('story', () => {
  test('says what was added, by what, and what it came to', () => {
    const story = storyWith(2);
    expect(story.stops.map(({ total }) => total)).toEqual([129900, 139800, 139800, 142700]);
    expect(story.additions).toMatchObject([
      { label: 'Fabric care cover', amount: 9900, script: 'care-upsell.js', stop: 1 },
      { label: 'Platform fee', amount: 2900, script: 'checkout-fees.js', stop: 3 },
    ]);
    expect(story.additions.map(({ says }) => says)).toEqual([
      'Fabric care cover. You did not add it.',
      'Platform fee, first shown at the last step.',
    ]);
    expect(story).toMatchObject({ first: 129900, last: 142700, added: 12800 });
    expect(sayWhatHappened(story, formatRupees)).toBe(
      '\u20b9128 was added after the product page. Two scripts did it.',
    );
  });

  test.each([1, 2, 3, 5])('with %i scripts, taking every layer off leaves the price first shown', (scripts) => {
    const { layers, first, last, bill } = storyWith(scripts);
    expect(layers).toHaveLength(scripts);
    expect(last - layers.reduce((sum, { amount }) => sum + amount, 0)).toBe(first);
    const own = bill.filter((row) => !layers.some((layer) => isFrom(row, layer)));
    expect(own.map(({ label }) => label)).toEqual(['Block print kurta']);
  });

  test('lays the script that came last lowest, next to the page', () => {
    expect(storyWith(2).layers.map(({ name }) => name)).toEqual(['checkout-fees.js', 'care-upsell.js']);
  });

  test('puts everything one script added on one layer', () => {
    const story = withFindings(2, (findings) =>
      findings.map((finding) => ({
        ...finding,
        origin: { from: 'script', chain: [{ url: 'https://shop.example.com/all.js', name: 'all.js', library: false }] },
      })),
    );
    expect(story.layers).toMatchObject([{ name: 'all.js', amount: 12800 }]);
    expect(sayWhatHappened(story, formatRupees)).toContain('One script did it.');
  });

  test('two findings about one row tie one knot, and a finding without an amount ties none', () => {
    const story = withFindings(2, (findings) => [
      ...findings,
      ...findings.map((finding) => ({ ...finding, id: `${finding.id}-again` })),
      ...findings.map((finding) => ({ ...finding, id: `${finding.id}-bare`, measures: [] })),
      ...findings.map((finding) => ({ ...finding, id: `${finding.id}-lost`, at: 'o9' })),
    ]);
    expect(story.additions).toHaveLength(2);
  });

  test('names no script when nobody saw who did it, and takes the label from the record', () => {
    const story = withFindings(1, (findings) =>
      findings.map((finding) => ({ ...finding, words: {}, origin: { from: 'unknown', why: 'no-stack' } })),
    );
    expect(story.additions[0]).toMatchObject({ label: 'Platform fee', script: null });
    expect(story.layers[0]?.name).toBe('No script named');
    expect(sayWhatHappened(story, formatRupees)).toBe('\u20b929 was added after the product page.');
  });

  test('a finding with no label at all still gets its own sentence', () => {
    const story = withFindings(1, (findings) => findings.map((finding) => ({ ...finding, words: {}, records: [] })));
    expect(story.additions[0]?.says).toContain('\u20b929');
  });

  test('an honest shop has nothing to tell', () => {
    const story = storyWith(0);
    expect(story.layers).toEqual([]);
    expect(sayWhatHappened(story, formatRupees)).toBe('Nothing was added after the product page.');
  });

  test('the real ledger alone is enough to follow both charges, from the step each came in at', () => {
    const purchase = journeyWith(2);
    const { findings: _, ...rest } = assess({ purchase, answers: [] });
    const story = tellStory(purchase, { ...rest, findings: [] });
    expect(story.additions).toMatchObject([
      { label: 'Fabric care cover', amount: 9900 as Paise, stop: 1, script: 'care-upsell.js' },
      { label: 'Platform fee', amount: 2900 as Paise, stop: 3, script: 'checkout-fees.js' },
    ]);
    expect(story).toMatchObject({ first: 129900, last: 142700, added: 12800 });
    expect(story.additions[0]?.says).toBe('Fabric care cover. You did not add it.');
    expect(story.additions[1]?.says).toBe('Platform fee, first shown at the last step.');
  });

  test('a slip stays the same slip when a finding takes over its sentence', () => {
    const purchase = journeyWith(2);
    const real = assess({ purchase, answers: [] });
    const [before, after] = [{ ...real, findings: [] }, real].map((assessment) => tellStory(purchase, assessment));
    expect(after?.additions.map(({ id }) => id)).toEqual(before?.additions.map(({ id }) => id));
  });

  test('what was asked for, advertised, shown before or taken off does not pull the thread up', () => {
    const purchase = journeyWith(2);
    const real = assess({ purchase, answers: [] });
    const [cover] = real.ledger?.components.filter(({ chosen }) => !chosen) ?? [];
    if (!cover || !real.ledger) throw new Error('the ledger lost the cover');
    const { ledger } = real;
    const tellOf = (change: Partial<typeof cover>) =>
      tellStory(purchase, { ...real, findings: [], ledger: { ...ledger, components: [{ ...cover, ...change }] } });
    for (const change of [
      { chosen: true },
      { advertised: true },
      { shownBefore: 'amount' },
      { role: 'discount' },
      { firstStep: 'o9' },
    ] as const)
      expect(tellOf(change).additions, JSON.stringify(change)).toEqual([]);
    expect(tellOf({ shownBefore: 'notice' }).additions[0]?.says).toContain('The amount was not shown before.');
    expect(tellOf({ role: 'delivery' }).additions[0]?.says).toContain('first shown at');
  });

  test('a journey without a ledger is a flat thread', () => {
    const journey = journeyWith(2);
    const story = tellStory(journey, { schema: 1, sections: [], findings: [], ledger: null });
    expect(story).toMatchObject({ first: 0, last: 0, bill: [], additions: [] });
  });

  test('counts in words as far as the book goes, then in figures', () => {
    expect(sayNumber(4)).toBe('Four');
    expect(sayNumber(27)).toBe('27');
  });
});
