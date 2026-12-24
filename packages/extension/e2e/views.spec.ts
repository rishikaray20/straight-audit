// The panel, the report, a tied pack and the library, one after the other as a merchant meets them. The
// pictures are kept with the results of the run, to be looked at.
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { type Download, expect, type Page, test } from '@playwright/test';
import { readPackFile, replayScript, verifyPack } from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import { CASES, type Lab, startLab } from '@straight-audit/lab';
import { sha256 } from '../../core/test/fixtures/sha256.ts';
import { barriersIn } from './rig/axe.ts';
import { NAMED_SHOP, openRecorder, type Recorder } from './rig/recorder.ts';
import { isStill } from './rig/start.ts';
import { createWalker } from './rig/walk.ts';

let lab: Lab;
let recorder: Recorder;
test.beforeAll(async () => {
  lab = await startLab();
});
test.afterAll(() => lab.close());
test.beforeEach(async () => {
  recorder = await openRecorder({ shop: lab.url });
});
test.afterEach(() => recorder.close());

const site = new URL(NAMED_SHOP).host;
/** Together as wide as the picture on the home page. */
const [PAGE_WIDTH, PANEL_WIDTH, HEIGHT] = [920, 360, 800];

/** Two real pictures next to each other, the way the browser shows the panel beside the page. */
const beside = async (left: Buffer, right: Buffer) => {
  const desk = await recorder.context.newPage();
  const image = (picture: Buffer) => `<img src="data:image/png;base64,${picture.toString('base64')}">`;
  await desk.setContent(
    `<body style="margin:0"><div style="display:flex;width:max-content">${image(left)}${image(right)}</div>`,
  );
  const picture = await desk.locator('div').screenshot();
  await desk.close();
  return picture;
};

const saved = async (page: Page, button: string): Promise<{ download: Download; text: string }> => {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: button, exact: true }).click(),
  ]);
  return { download, text: await readFile(await download.path(), 'utf8') };
};

test('a journey ends in a report that can be answered and tied up, and in a book on the shelf', async () => {
  test.setTimeout(150_000);
  const { page, context } = recorder;
  const journey = CASES.find(({ id }) => id === 'drip-pricing/planted/platform-fee-at-payment')?.journeys[0];
  if (!journey) throw new Error('The lab has no shop with a platform fee.');
  const walker = createWalker(recorder, { url: NAMED_SHOP, frameUrl: lab.frameUrl });
  const panel = await walker.start(journey);
  await recorder.fitPage(PAGE_WIDTH, HEIGHT);
  await panel.resize(PANEL_WIDTH, HEIGHT);
  await walker.walk(journey, panel);
  await isStill(panel);
  await writeFile(
    test.info().outputPath('panel-beside-the-shop.png'),
    await beside(await page.screenshot(), await panel.picture()),
  );

  const opening = context.waitForEvent('page');
  await panel.press(say('panel.finish'));
  const report = await opening;
  await expect(report.getByRole('heading', { level: 1 })).toHaveText(say('report.title', { site }));
  expect(await barriersIn((code) => report.evaluate(code))).toEqual([]);
  await report.screenshot({ path: test.info().outputPath('report.png'), fullPage: true });
  await report.getByRole('button', { name: say('report.check'), exact: true }).click();
  await expect(report.getByText(say('report.checked.ok'))).toBeVisible();

  await report.getByText(say('report.answer'), { exact: true }).first().click();
  await report.getByRole('textbox').first().click();
  await report.keyboard.type('Each script was reviewed.');
  await report
    .getByRole('button', { name: say('report.answer.save') })
    .first()
    .click();
  await expect(report.getByText('Each script was reviewed.').first()).toBeVisible();

  const steps = await saved(report, say('report.steps'));
  expect(steps.download.suggestedFilename()).toBe('journey.json');
  expect(replayScript.parse(JSON.parse(steps.text)).steps.length).toBeGreaterThan(1);

  const tied = await saved(report, say('book.tie'));
  expect(tied.download.suggestedFilename()).toMatch(/^straight-audit-kapas-lane\.example\.in-\d{4}-\d\d-\d\d\.html$/);
  expect(await verifyPack(readPackFile(tied.text) ?? '', sha256)).toMatchObject({ ok: true });
  // Opened as whoever is sent the file would open it: from disk, without the extension.
  const path = test.info().outputPath('pack.html');
  await writeFile(path, tied.text);
  const file = await context.newPage();
  await file.goto(pathToFileURL(path).href);
  await file.getByRole('button', { name: say('report.check'), exact: true }).click();
  await expect(file.getByText(say('report.checked.ok'))).toBeVisible();
  await expect(file.getByText('Each script was reviewed.').first()).toBeVisible();
  await file.close();

  await report.goto(`chrome-extension://${recorder.id}/library.html`);
  const book = report.locator('button.book');
  await expect(book).toHaveCount(1);
  expect(await barriersIn((code) => report.evaluate(code))).toEqual([]);
  await report.screenshot({ path: test.info().outputPath('library.png') });
  const [again] = await Promise.all([context.waitForEvent('page'), book.click()]);
  await expect(again.getByRole('heading', { level: 1 })).toHaveText(say('report.title', { site }));
  await again.close();
  await report.getByRole('button', { name: say('library.deleteAll') }).click();
  await report.getByRole('button', { name: say('library.deleteAll') }).click();
  await expect(book).toHaveCount(0);
  expect(Object.values((await recorder.kept()).tables).flat()).toEqual([]);
});
