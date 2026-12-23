// One seed, one late fee, one pack, checked. The thinnest path through every package.
import { createHash } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { buildPack, canonical, journey, observation, openPack, verifyPack } from '@straight-audit/core';
import { sayFinding, sayOrigin } from '@straight-audit/core/copy';
import { startLab } from '@straight-audit/lab';

const sha256 = async (text: string) => createHash('sha256').update(text, 'utf8').digest('hex');

test('a fee added by a script at payment is found, named and sealed', async ({ page }) => {
  const lab = await startLab();
  await page.addInitScript({ path: 'packages/capture/dist/page.js' });
  const observations = [];
  for (const [seq, path] of ['/product', '/cart', '/payment'].entries()) {
    await page.goto(lab.url + path);
    const at = `2026-12-23T10:00:0${seq}.000Z`;
    const seen = await page.evaluate((input) => globalThis.straightAudit.snapshot(input), {
      seq,
      host: 'runner',
      visit: 'v1',
      at,
    } as const);
    observations.push(observation.parse(seen));
  }
  await lab.close();
  const purchase = journey.parse({
    schema: 1,
    id: 'j-skeleton',
    purpose: 'purchase',
    site: lab.url,
    startedAt: '2026-12-23T10:00:00.000Z',
    finished: { at: '2026-12-23T10:00:03.000Z', observations: observations.length },
    observations,
    timerReadings: [],
  });
  const text = canonical(await buildPack({ dossier: { purchase, answers: [] }, shots: [], version: '0.1.0' }, sha256));
  expect(await verifyPack(text, sha256)).toMatchObject({ ok: true });
  const found = openPack(JSON.parse(text)).assessment?.findings ?? [];
  expect(found.map((finding) => [sayFinding(finding), sayOrigin(finding.origin)])).toEqual([
    ['\u20b929 Platform fee, first shown at the last step.', 'Put there by checkout-fees.js.'],
  ]);
});
