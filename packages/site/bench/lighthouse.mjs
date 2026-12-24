// Runs Lighthouse on every page of the built site, as a phone on a slow network and as a laptop, and
// writes the four scores to artifacts/site-audit.json. Needs a built site: node scripts/build.mjs first.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import lighthouse, { desktopConfig } from 'lighthouse';
import { PAGES } from '../plugin/pages.ts';
import { serveSite } from '../scripts/serve.ts';

const LEAST = 95;
const LOOKS = [
  { name: 'phone', config: undefined },
  { name: 'laptop', config: desktopConfig },
];
const listed = PAGES.filter((page) => page.listed);

const auditOne = async (url, port, config) => {
  const { lhr } = await lighthouse(url, { port, output: 'json', logLevel: 'error' }, config);
  const scores = Object.fromEntries(
    Object.values(lhr.categories).map(({ id, score }) => [id, Math.round((score ?? 0) * 100)]),
  );
  const lost = Object.values(lhr.categories)
    .flatMap(({ auditRefs }) => auditRefs.filter(({ weight }) => weight > 0).map(({ id }) => lhr.audits[id]))
    .filter((audit) => audit.score !== null && audit.score < 0.9)
    .map(({ id, displayValue }) => (displayValue ? `${id}: ${displayValue}` : id));
  return { scores, layoutShift: lhr.audits['cumulative-layout-shift'].numericValue, lost };
};

const profile = mkdtempSync(join(tmpdir(), 'straight-audit-'));
const site = await serveSite(fileURLToPath(new URL('../dist/', import.meta.url)));
const browser = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  args: ['--remote-debugging-port=0'],
});
try {
  const port = Number(readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]);
  const results = {};
  for (const { path } of listed)
    for (const { name, config } of LOOKS)
      results[`${path || 'home'}, ${name}`] = await auditOne(`${site.url}${path}`, port, config);
  const missed = Object.entries(results).filter(([, { scores }]) =>
    Object.values(scores).some((score) => score < LEAST),
  );
  const report = JSON.stringify({ least: LEAST, results, missed: missed.map(([page]) => page) }, null, 2);
  mkdirSync('artifacts', { recursive: true });
  writeFileSync('artifacts/site-audit.json', `${report}\n`);
  console.log(report);
  process.exitCode = missed.length > 0 ? 1 : 0;
} finally {
  await Promise.all([browser.close(), site.close()]);
  rmSync(profile, { recursive: true, force: true });
}
