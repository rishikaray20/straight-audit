// A real build in a real browser, on small pages of its own.
import { expect, test } from '@playwright/test';
import { say } from '@straight-audit/core/copy';
import { finish, recordingOf, startOn, stepsAre, stepsAreIn } from './rig/audit.ts';
import { openRecorder, type Recorder } from './rig/recorder.ts';
import { type Served, servePages } from './rig/serve.ts';

let recorder: Recorder;
let served: Served;
test.beforeEach(async () => {
  [recorder, served] = await Promise.all([openRecorder(), servePages()]);
});
test.afterEach(async () => {
  await recorder.close();
  await served.close();
});

const NAME = 'Meenakshi Sundaram';
const STREET = '14 Ammankovil Agraharam';
const PHONE = '9876501234';

const walkToPayment = async () => {
  const { page } = recorder;
  await page.getByRole('button', { name: 'Add to bag' }).click();
  await stepsAre(recorder, 2);
  await page.getByRole('button', { name: 'Checkout' }).click();
  await stepsAre(recorder, 3);
  await page.getByLabel('Full name').pressSequentially(NAME);
  await page.getByLabel('Mobile number').pressSequentially(PHONE);
  await page.getByLabel('House and street').pressSequentially(STREET);
  await page.getByRole('button', { name: 'Continue to payment' }).click();
  await expect(page.getByText('Platform fee')).toBeVisible();
};

test('a purchase is recorded, sealed and passes its own check, with the worker stopped on the way', async () => {
  const { page } = recorder;
  await page.goto(served.shop);
  const panel = await startOn(recorder, page);
  // Stopping needs a tab of its own for a moment. A picture that is due just then is given up, because it
  // would show that tab, so each stop waits until the picture before it is taken.
  await stepsAre(recorder, 1);
  await recorder.stopWorker();
  // Something the shopper does on the page starts it again, and it knows where it was.
  await page.getByRole('button', { name: 'M', exact: true }).click();
  await expect.poll(async () => (await recordingOf(recorder))?.pending).toHaveLength(1);
  await walkToPayment();
  await expect.poll(async () => (await recordingOf(recorder))?.atPay).toBe(true);
  await stepsAreIn(recorder);
  await recorder.stopWorker();
  const { pack, check, dossier, outcome } = await finish(recorder, panel);
  expect(check).toMatchObject({ ok: true, problems: [] });
  const observations = dossier.purchase?.observations ?? [];
  expect(new Set(observations.map(({ stage }) => stage))).toEqual(new Set(['product', 'cart', 'address', 'payment']));
  const fee = observations.at(-1)?.rows.find(({ label }) => label === 'Platform fee');
  expect(fee?.origin).toMatchObject({ from: 'script', chain: [{ name: 'fee.js' }] });
  expect(observations.flatMap(({ actions }) => actions.map(({ target }) => target.name))).toEqual(
    expect.arrayContaining(['Add to bag', 'Checkout', 'Continue to payment']),
  );
  expect(observations.filter(({ shot }) => !shot).map(({ stage }) => stage)).toEqual([]);
  expect(pack.shots).toHaveLength(observations.length);
  expect(outcome).toMatchObject({ at: 'finished', found: 1 });
  // The report opens by itself, and the key and the digests are gone.
  await expect.poll(() => recorder.context.pages().map((one) => new URL(one.url()).pathname)).toContain('/report.html');
  expect(Object.keys((await recorder.kept()).session).toSorted()).toEqual(['outcome']);
});

test('what was typed on one page is not in anything kept from the pages after it', async () => {
  const { page } = recorder;
  await page.goto(served.shop);
  const panel = await startOn(recorder, page);
  await stepsAre(recorder, 1);
  await walkToPayment();
  await expect(page).toHaveTitle(new RegExp(NAME));
  await expect.poll(async () => (await recordingOf(recorder))?.atPay).toBe(true);
  const during = JSON.stringify(await recorder.kept());
  const { pack } = await finish(recorder, panel);
  const after = JSON.stringify([await recorder.kept(), pack]);
  for (const word of ['Meenakshi', 'Sundaram', 'Ammankovil', 'Agraharam', PHONE])
    for (const kept of [during, after]) expect(kept.toLowerCase()).not.toContain(word.toLowerCase());
});

test('a checkout in a frame of another company is one step with the page, once it is allowed', async () => {
  const { page } = recorder;
  await page.goto(`${served.shop}/bag.html`);
  const panel = await startOn(recorder, page);
  await stepsAre(recorder, 1);
  await page.goto(`${served.shop}/express.html`);
  await expect.poll(async () => (await recordingOf(recorder))?.ask).toEqual({ origin: served.other, about: 'frame' });
  await panel.evaluate(`chrome.runtime.sendMessage({ ask: 'allow' })`);
  await expect.poll(async () => (await recordingOf(recorder))?.origins).toEqual([served.shop, served.other]);
  const frame = page.frameLocator('iframe');
  await frame.getByLabel('Mobile number').pressSequentially(PHONE);
  await frame.getByRole('button', { name: 'Verify' }).click();
  await expect
    .poll(async () =>
      ((await recorder.kept()).tables.steps ?? []).some((step) => (step as { stage: string }).stage === 'otp'),
    )
    .toBe(true);
  const { dossier, check } = await finish(recorder, panel);
  expect(check.ok).toBe(true);
  const last = dossier.purchase?.observations.at(-1);
  expect(last?.stage).toBe('otp');
  expect(last?.rows.map(({ label }) => label)).toEqual(expect.arrayContaining(['Block print kurta', 'Total']));
  expect(JSON.stringify(dossier)).not.toContain(PHONE);
});

test('a checkout on another site needs a yes for the site and a press for its pictures', async () => {
  const { page } = recorder;
  const { host } = new URL(served.other);
  await page.goto(`${served.shop}/bag.html`);
  const panel = await startOn(recorder, page);
  await stepsAre(recorder, 1);
  await page.goto(`${served.other}/address.html`);
  await expect.poll(() => panel.text()).toContain(say('panel.ask.title', { site: host }));
  await panel.press(say('panel.ask.allow', { site: host }));
  // The facts are kept at once. The browser gives no picture until the toolbar button was pressed on this site.
  await expect.poll(() => panel.text()).toContain(say('panel.toolbar.title'));
  expect(await recordingOf(recorder)).toMatchObject({ needsClick: true, origins: [served.shop, served.other] });
  await recorder.pressToolbar();
  await stepsAreIn(recorder);
  // The page after it is on the same site, and has the reader on it from its first line.
  await page.goto(`${served.other}/payment.html`);
  await expect.poll(() => panel.text()).toContain(say('panel.stop.title'));
  await stepsAreIn(recorder);
  const { check, dossier } = await finish(recorder, panel);
  expect(check.ok).toBe(true);
  const observations = dossier.purchase?.observations ?? [];
  const address = observations.find(({ stage }) => stage === 'address');
  expect(address).toMatchObject({ site: served.other, shot: { scale: 1 } });
  expect(observations.at(-1)).toMatchObject({ site: served.other, stage: 'payment', shot: { scale: 1 } });
  const fee = observations.at(-1)?.rows.find(({ label }) => label === 'Platform fee');
  expect(fee?.origin).toMatchObject({ from: 'script' });
});

test('without recording, nothing is put on any page', async () => {
  const { page } = recorder;
  await page.goto(served.shop);
  await recorder.pressToolbar();
  await page.goto(`${served.shop}/bag.html`);
  expect(await recorder.worker.evaluate(() => chrome.scripting.getRegisteredContentScripts())).toEqual([]);
  expect((await recorder.kept()).tables.steps).toEqual([]);
});
