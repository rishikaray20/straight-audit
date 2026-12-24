// Opens real pack files from disk, the way the person who gets one does.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { expect, type Page, test } from '@playwright/test';
import { buildPack, canonical, type Dossier, type PackData, packFile, readPackFile } from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import { PICTURES } from '../../core/test/fixtures/random.ts';
import { sha256 } from '../../core/test/fixtures/sha256.ts';
import { HOSTILE, KEPT_SHOTS, richReport } from '../test/fixtures/journey.ts';

const viewerFile = (name: string) => readFile(new URL(`../dist/${name}`, import.meta.url), 'utf8');

const makePack = (dossier: Dossier): Promise<PackData> =>
  buildPack({ dossier, shots: [...KEPT_SHOTS], version: '0.1.0' }, sha256);

const makeFile = async (data: PackData, title = 'Straight Audit') => {
  const [script, style, hashes] = await Promise.all([
    viewerFile('viewer.js'),
    viewerFile('viewer.css'),
    viewerFile('viewer.json'),
  ]);
  return packFile({ data, script, style, title, ...(JSON.parse(hashes) as { scriptHash: string; styleHash: string }) });
};

interface Watched {
  readonly asked: string[];
  readonly errors: string[];
}

/** Writes the file, opens it from disk and keeps a list of everything it asks for. */
const open = async (page: Page, html: string): Promise<Watched> => {
  const watched: Watched = { asked: [], errors: [] };
  const path = test.info().outputPath('pack.html');
  await mkdir(test.info().outputDir, { recursive: true });
  await writeFile(path, html);
  const address = pathToFileURL(path).href;
  page.on('request', (request) => {
    if (request.url() !== address && !request.url().startsWith('data:')) watched.asked.push(request.url());
  });
  page.on('pageerror', (error) => watched.errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') watched.errors.push(message.text());
  });
  await page.goto(address);
  return watched;
};

const check = async (page: Page) => {
  await page.getByRole('button', { name: say('report.check') }).click();
  const answer = page.locator('.seal-answer');
  await expect(answer).not.toHaveText(say('report.checking'));
  return answer;
};

test('a pack file draws its report and asks for nothing', async ({ page }) => {
  const pack = await makePack(richReport().dossier);
  const html = await makeFile(pack);
  expect(readPackFile(html)).toBe(canonical(pack));
  const { asked, errors } = await open(page, html);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What happened at localhost:4600');
  await expect(page.locator('.entry, .group .line')).toHaveCount(13);
  await expect(page.locator('.seal-hash')).toHaveText(pack.seal);
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts]
      .filter(({ status }) => status === 'loaded')
      .map(({ family }) => family.replace(/"/g, ''));
  });
  expect(new Set(fonts)).toEqual(new Set(['Anek', 'Rozha']));
  await expect(await check(page)).toHaveText(say('report.checked.ok'));
  expect(asked).toEqual([]);
  expect(errors).toEqual([]);
});

test('one number changed in the file is found by its own check', async ({ page }) => {
  const html = await makeFile(await makePack(richReport().dossier));
  const edited = html.replace('"amount":2900', '"amount":1900');
  expect(edited).not.toBe(html);
  await open(page, edited);
  const answer = await check(page);
  await expect(answer).not.toHaveText(say('report.checked.ok'));
  await expect(page.locator('.seal-problems li').first()).toBeVisible();
});

test('a picture put in the place of another is found by its own check', async ({ page }) => {
  const pack = await makePack(richReport().dossier);
  const [first, ...others] = pack.shots;
  const [, another] = PICTURES;
  if (!first) throw new Error('the pack has pictures');
  await open(page, await makeFile({ ...pack, shots: [{ ...first, webp: another.webp }, ...others] }));
  await check(page);
  await expect(page.locator('.seal-problems li')).toHaveText([say('problem.picture-changed', { at: first.id })]);
});

test('a file with its data cut off says that it cannot be read', async ({ page }) => {
  const html = await makeFile(await makePack(richReport().dossier));
  await open(page, html.replace('"records":[', '"records":[['));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(say('viewer.unreadable.title'));
});

test('text made to break out of the file is only text', async ({ page }) => {
  const { dossier } = richReport();
  const { purchase } = dossier;
  if (!purchase) throw new Error('the fixture has a purchase');
  const observations = purchase.observations.map((seen) => ({
    ...seen,
    rows: seen.rows.map((row) => ({ ...row, label: `${HOSTILE}<script>document.title=2</script>\\u003c\u2028` })),
  }));
  const pack = await makePack({ ...dossier, purchase: { ...purchase, observations } });
  const { errors } = await open(page, await makeFile(pack, HOSTILE));
  await expect(page).toHaveTitle(HOSTILE);
  await expect(page.locator('img')).toHaveCount(0);
  await expect(await check(page)).toHaveText(say('report.checked.ok'));
  expect(errors).toEqual([]);
});

test('the policy of the file stops any script but its own, and any request', async ({ page }) => {
  const html = await makeFile(await makePack(richReport().dossier));
  const added = '<script>document.title = "broken into"</script><img src="x" onerror="document.title = 3">';
  await open(page, html.replace('<div id="root">', `${added}<div id="root">`));
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page).toHaveTitle('Straight Audit');
  const blocked = await page.evaluate(async () => {
    const directives: string[] = [];
    document.addEventListener('securitypolicyviolation', ({ effectiveDirective }) =>
      directives.push(effectiveDirective),
    );
    const late = document.createElement('script');
    late.textContent = 'document.title = "broken into later"';
    document.body.append(late);
    await fetch('https://shop.example.com/').catch(() => undefined);
    await new Promise((resolve) => requestAnimationFrame(resolve));
    return directives;
  });
  expect(blocked).toEqual(['script-src-elem', 'connect-src']);
  await expect(page).toHaveTitle('Straight Audit');
});

test('prints on white paper without the cloth, the buttons or anything hidden', async ({ page }) => {
  await open(page, await makeFile(await makePack(richReport().dossier)));
  await expect(page.locator('.seal-hash')).toBeVisible();
  const pdf = await page.pdf({ preferCSSPageSize: true });
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length).toBeGreaterThan(1);
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('button')).toHaveCount(0);
  await expect(page.locator('.on-paper').first()).toBeVisible();
  await expect(page.locator('.on-screen').first()).toBeHidden();
  await expect(page.locator('.ledger').first()).toBeVisible();
  const inks = await page.evaluate(() => ({
    cloth: getComputedStyle(document.querySelector('.ground') ?? document.body, '::before').display,
    page: getComputedStyle(document.querySelector('.leaf') ?? document.body).backgroundImage,
    body: getComputedStyle(document.body).backgroundColor,
  }));
  expect(inks).toEqual({ cloth: 'none', page: 'none', body: 'rgba(0, 0, 0, 0)' });
});
