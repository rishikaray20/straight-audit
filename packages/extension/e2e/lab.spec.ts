// The lab shop in each of its four styles, recorded with the built extension from the panel's first button
// to the sealed pack.
import { writeFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { assess } from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import { CASES, type Lab, type LabCase, STYLES, type Style, startLab } from '@straight-audit/lab';
import { stepsAreIn } from './rig/audit.ts';
import { expectNobodyInPictures, expectNobodyInWords, listenTo } from './rig/private.ts';
import { openReader, type PictureReader } from './rig/reader.ts';
import { openRecorder, type Recorder } from './rig/recorder.ts';
import { TELLS } from './rig/shopper.ts';
import { createWalker } from './rig/walk.ts';

let lab: Lab;
let reader: PictureReader;
let recorder: Recorder;
test.beforeAll(async () => {
  [lab, reader] = await Promise.all([startLab(), openReader()]);
});
test.afterAll(async () => {
  await Promise.all([lab.close(), reader.close()]);
});
test.beforeEach(async () => {
  recorder = await openRecorder();
});
test.afterEach(async () => {
  const info = test.info();
  // What the extension knew when a test failed says more than the message does.
  if (info.status !== info.expectedStatus)
    await writeFile(info.outputPath('kept.json'), JSON.stringify(await recorder.kept()));
  await recorder.close();
});

/** A fee that comes late, which each style has to lead to the script that added it. */
const caseFor = (style: Style): LabCase => {
  const found = CASES.find(
    (one) => one.style === style && one.kind === 'planted' && one.pattern === 'drip-pricing' && one.expect.script,
  );
  if (!found) throw new Error(`The lab has no late fee in the style ${style}.`);
  return found;
};

for (const style of STYLES)
  test(`${style}: a late fee is followed to its script, and nobody can tell who shopped`, async () => {
    test.setTimeout(120_000);
    const lines = listenTo(recorder);
    const { journeys, expect: truth, pattern } = caseFor(style);
    const [journey] = journeys;
    if (!journey) throw new Error('The case has no journey.');
    const walker = createWalker(recorder, lab);
    const panel = await walker.start(journey);
    await walker.walk(journey, panel);

    await expect.poll(() => panel.text()).toContain(say('panel.stop.title'));
    const during = await recorder.kept();
    const { pack, check, dossier } = await walker.finish(panel);
    expect(check).toMatchObject({ ok: true, problems: [] });

    const { findings } = assess(dossier);
    const found = findings.filter((finding) => finding.pattern === pattern);
    expect(found).not.toEqual([]);
    expect(JSON.stringify(found)).toContain(truth.script);
    expect(JSON.stringify(found.flatMap(({ measures }) => measures.map(({ value }) => value)))).toContain(
      String(truth.amount),
    );

    expectNobodyInWords({ during, after: await recorder.kept(), pack, lines }, TELLS);
    const pictured = await expectNobodyInPictures(recorder, reader, { pack, journey: dossier.purchase }, TELLS);
    expect(pictured.length).toBeGreaterThanOrEqual(3);
    expect(pictured).toContain('payment');
    expect(await (await fetch(`${lab.url}/pay-pressed`)).text()).toBe('0');
  });

/** Made up, like the shopper. The shop asks for these in a step the journey of the case stops before. */
const CARD: Readonly<Record<string, string>> = {
  card_number: '4000 0012 3456 7899',
  card_expiry: '11/39',
  card_name: 'M Raghunathan',
};
const CARD_TELLS = /4000 ?0012|1234 ?5678|3456 ?7899|\b11 ?\/ ?39\b|raghunathan|meenakshi|example\.com/i;

test('an email and a card given for a free month are nowhere afterwards', async () => {
  test.setTimeout(120_000);
  const lines = listenTo(recorder);
  const { page } = recorder;
  const club = CASES.find(({ id }) => id === 'subscription-trap/planted/free-month-wants-a-card');
  const journey = club?.journeys.find(({ purpose }) => purpose === 'subscribe');
  if (!journey) throw new Error('The lab has no free month that asks for a card.');
  const walker = createWalker(recorder, lab);
  const panel = await walker.start(journey);
  await walker.walk(journey, panel);
  for (const [name, words] of Object.entries(CARD)) {
    await page.locator(`[name="${name}"]`).click();
    await page.keyboard.type(words);
  }
  // A press on the page itself makes the extension look again, with the card still in its boxes.
  await page.keyboard.press('Tab');
  await page.locator('[name="card_number"]').click();
  await stepsAreIn(recorder);
  const during = await recorder.kept();
  const { pack, check, dossier } = await walker.finish(panel);
  expect(check).toMatchObject({ ok: true, problems: [] });
  expectNobodyInWords({ during, after: await recorder.kept(), pack, lines }, CARD_TELLS);
  const observations = dossier.subscribe?.observations ?? [];
  expect(observations.flatMap(({ fields }) => fields.map(({ asks }) => asks))).toEqual(
    expect.arrayContaining(['email', 'card']),
  );
  const pictured = await expectNobodyInPictures(recorder, reader, { pack, journey: dossier.subscribe }, CARD_TELLS);
  expect(pictured.length).toBeGreaterThanOrEqual(2);
});

const THREE_OFFERS = 'subscription-trap/planted/three-offers-before-leaving';
const CLUBS = [
  { id: THREE_OFFERS, verdict: 'needs-eyes' },
  { id: 'subscription-trap/honest/one-button-to-leave', verdict: 'straight' },
] as const;

const waysOf = (id: string) => {
  const journeys = CASES.find((one) => one.id === id)?.journeys ?? [];
  const [join, leave] = (['subscribe', 'cancel'] as const).map((way) =>
    journeys.find(({ purpose }) => purpose === way),
  );
  if (!join || !leave) throw new Error(`The lab has no club called ${id}.`);
  return { join, leave };
};
const trapIn = (dossier: Parameters<typeof assess>[0]) =>
  assess(dossier).sections.find(({ pattern }) => pattern === 'subscription-trap');

for (const { id, verdict } of CLUBS)
  test(`${id}: joining and leaving are told apart, read to their last page and tested as one audit`, async () => {
    test.setTimeout(120_000);
    const { join, leave } = waysOf(id);
    const walker = createWalker(recorder, lab);
    const joining = await walker.start(join);
    await walker.walkSlowly(join);
    expect(Object.keys((await walker.finish(joining)).dossier)).toContain('subscribe');
    const leaving = await walker.start(leave);
    await walker.walkSlowly(leave);
    const { check, dossier } = await walker.finish(leaving);
    expect(check).toMatchObject({ ok: true, problems: [] });
    expect(dossier).toMatchObject({ subscribe: { purpose: 'subscribe' }, cancel: { purpose: 'cancel' } });
    expect((await recorder.kept()).tables.packs).toHaveLength(1);
    // The page that says the membership is over.
    expect(dossier.cancel?.observations.at(-1)?.stage).toBe('done');
    expect(trapIn(dossier)).toMatchObject({ verdict, missing: [] });
  });

test('three offers closed faster than anybody could look at them are never called Straight', async () => {
  test.setTimeout(120_000);
  const { join, leave } = waysOf(THREE_OFFERS);
  const walker = createWalker(recorder, lab);
  const joining = await walker.start(join);
  await walker.walkSlowly(join);
  await walker.finish(joining);
  const leaving = await walker.start(leave);
  await walker.walkHastily(leave, 'done');
  const { dossier } = await walker.finish(leaving);
  const steps = dossier.cancel?.observations ?? [];
  expect(steps.flatMap(({ actions }) => actions).filter(({ did }) => did === 'dismiss')).toHaveLength(3);
  // Seen once, it is a loose end. A slow machine may see it each time, and then it is a finding.
  const isSeenEachTime = steps.filter(({ dialogs }) => dialogs.length > 0).length >= 3;
  expect(trapIn(dossier)).toMatchObject(
    isSeenEachTime ? { verdict: 'needs-eyes' } : { verdict: 'loose-end', missing: ['dialogs-read'] },
  );
});
