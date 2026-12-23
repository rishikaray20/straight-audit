// Checks the built site against its budgets and runs Lighthouse on every page.
// Pages run one after another, because two at once would slow each other and spoil the scores.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { launch } from 'chrome-launcher';
import lighthouse from 'lighthouse';
import { chromium } from 'playwright';
import { serveSite } from './serve.mjs';

const ROOT = 'packages/site/dist';
const PAGES = ['', 'sample-report.html', 'how-it-works.html', 'privacy.html'];
const FLOOR = 95;
const SCRIPT_LIMIT = 90 * 1024;
const FONT_LIMIT = 110 * 1024;

const filesUnder = (dir) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));

// Only what the page itself asks for at the start: module scripts and their preloads.
const initialScripts = (html) =>
  [...html.matchAll(/<(?:script[^>]+src|link[^>]+rel="modulepreload"[^>]+href)="([^"]+\.js)"/g)].map(([, path]) =>
    join(ROOT, path.replace(/^\/straight-audit\//, '')),
  );

const sizes = () => {
  const scripts = initialScripts(readFileSync(join(ROOT, 'index.html'), 'utf8'));
  const fonts = filesUnder(ROOT).filter((path) => path.endsWith('.woff2'));
  return {
    scriptGzipBytes: scripts.reduce((total, path) => total + gzipSync(readFileSync(path)).length, 0),
    fontBytes: fonts.reduce((total, path) => total + readFileSync(path).length, 0),
  };
};

const audit = async (url, port) => {
  const result = await lighthouse(url, { port, output: 'json', logLevel: 'error' });
  const { categories, audits } = result.lhr;
  const scores = Object.fromEntries(
    Object.entries(categories).map(([name, { score }]) => [name, Math.round((score ?? 0) * 100)]),
  );
  const failed = Object.values(audits).filter(
    ({ score, scoreDisplayMode }) => score !== null && score < 0.9 && scoreDisplayMode !== 'informative',
  );
  return {
    scores,
    layoutShift: audits['cumulative-layout-shift']?.numericValue ?? null,
    failed: failed.map(({ id }) => id),
  };
};

const site = await serveSite(join(process.cwd(), ROOT));
const chrome = await launch({ chromePath: chromium.executablePath(), chromeFlags: ['--headless=new', '--no-sandbox'] });
const pages = {};
try {
  for (const page of PAGES) pages[page || 'index.html'] = await audit(site.url + page, chrome.port);
} finally {
  chrome.kill();
  await site.close();
}

const report = { sizes: sizes(), pages };
mkdirSync('artifacts', { recursive: true });
writeFileSync('artifacts/site-audit.json', `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));

const problems = [
  report.sizes.scriptGzipBytes > SCRIPT_LIMIT &&
    `initial scripts are ${report.sizes.scriptGzipBytes} bytes, limit ${SCRIPT_LIMIT}`,
  report.sizes.fontBytes > FONT_LIMIT && `fonts are ${report.sizes.fontBytes} bytes, limit ${FONT_LIMIT}`,
  ...Object.entries(pages).flatMap(([page, { scores, layoutShift }]) => [
    ...Object.entries(scores)
      .filter(([, score]) => score < FLOOR)
      .map(([name, score]) => `${page} scores ${score} for ${name}, floor ${FLOOR}`),
    layoutShift > 0 && `${page} shifts its layout by ${layoutShift}`,
  ]),
].filter(Boolean);
for (const problem of problems) console.error(`audit: ${problem}`);
process.exitCode = problems.length > 0 ? 1 : 0;
