import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { UNSEEN } from '../packages/ui/src/report/unseen.ts';

test('the report gives the numbers of the held-out measurement', () => {
  const { cases } = JSON.parse(readFileSync('docs/held-out.json', 'utf8')) as {
    cases: { kind: string; verdict: string }[];
  };
  const planted = cases.filter(({ kind }) => kind === 'planted');
  const missed = planted.filter(({ verdict }) => verdict === 'straight');
  expect(UNSEEN).toEqual({ missed: missed.length, planted: planted.length });
});
