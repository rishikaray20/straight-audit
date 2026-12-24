// The runner stays on the hosts of the merchant's list, whatever a page or a redirect wants.
import type { AuditConfig, ReplayStep } from '@straight-audit/core';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { GUEST, labMeans } from '../../bench/lab/play-case.ts';
import { recordScript } from '../../src/audit/record.ts';
import { startVisit } from '../../src/audit/visit.ts';
import { sha256 } from '../../src/hash.ts';
import { BARE } from '../../src/replay/watcher.ts';
import { type Site, serve } from '../site.ts';
import { openTools } from './tools.ts';

const { browser, kit } = openTools();
let other: Site;
let shop: Site;
const press = (name: string): ReplayStep => ({ do: 'click', target: { role: '', name: '', text: name, css: '' } });

beforeAll(async () => {
  other = await serve({ '/': '<button onclick="document.title=1">Continue</button>', '/deep': 'Another shop' });
  const goTo = (path: string) => `<button onclick="location.href='${path}'">Go</button>`;
  shop = await serve({
    '/': `<title>Shop</title><a href="${other.url}/">Leave</a>${goTo('/hop')}`,
    '/hop': { to: '/hop2' },
    '/hop2': { to: `${other.url}/deep` },
    '/form': `<form method="post" action="/hop"><button>Send</button></form>`,
    '/window': `<button onclick="window.open('${other.url}/deep')">Open</button><p>Still here</p>`,
    '/framed': `<h1>Bag</h1><iframe width="300" height="200" src="${other.url}/"></iframe>`,
    '/script': `<button onclick="setTimeout(() => { location = '${other.url}/deep' }, 20)">Later</button>`,
  });
});
afterAll(async () => {
  await Promise.all([shop.close(), other.close()]);
});

const playOn = async (hosts: string[], steps: readonly ReplayStep[]) => {
  const run = {
    ...labMeans({ browser: browser(), kit: kit() }),
    patience: { quietMs: 80, longestMs: 1000, answerMs: 2000, findMs: 300 },
  };
  const config: AuditConfig = { schema: 1, hosts, journeys: [], pauseMs: 0, guest: GUEST };
  const visit = await startVisit(run, config);
  try {
    const parts = { ...run, visit, name: 'v1', config, recording: BARE, sha256 };
    return await recordScript(parts, { schema: 1, site: shop.url, purpose: 'purchase', steps: [...steps] });
  } finally {
    await visit.close();
  }
};
const reached = () => other.asked.filter((line) => line.endsWith('/deep')).length;

describe('a host that is not on the list is never asked for', () => {
  test.each([
    ['a link', [{ do: 'open', path: '/' }, press('Leave')]],
    ['a redirect behind a redirect', [{ do: 'open', path: '/' }, press('Go')]],
    ['a form that is redirected', [{ do: 'open', path: '/form' }, press('Send')]],
    ['a script that leaves later', [{ do: 'open', path: '/script' }, press('Later')]],
  ] as [string, ReplayStep[]][])('by %s', async (_, steps) => {
    const { stop } = await playOn([shop.host], steps);
    expect(stop).toEqual({ step: 1, reason: 'host', what: other.host });
    expect(reached()).toBe(0);
  });
  test('by a journey that names another address outright', async () => {
    const { stop } = await playOn([shop.host], [{ do: 'open', path: `${other.url}/deep` }]);
    expect(stop).toEqual({ step: 0, reason: 'host', what: other.host });
    expect(reached()).toBe(0);
  });
});

test('a window that opens beside the shop is closed, and the journey goes on', async () => {
  const { stop, kept } = await playOn(
    [shop.host],
    [{ do: 'open', path: '/window' }, press('Open'), press('Still here')],
  );
  expect(stop).toBeNull();
  expect(kept.every(({ observation }) => observation.path === '/window')).toBe(true);
});

test('a frame of another host is noted as unread and nothing in it is pressed', async () => {
  const { stop, kept } = await playOn([shop.host], [{ do: 'open', path: '/framed' }, press('Continue')]);
  expect(stop).toMatchObject({ step: 1, reason: 'not-found' });
  expect(kept[0]?.observation.frames).toMatchObject([{ origin: other.url, readable: false }]);
});

test('the same frame is read and used when its host is listed too', async () => {
  const { stop, kept } = await playOn([shop.host, other.host], [{ do: 'open', path: '/framed' }, press('Continue')]);
  expect(stop).toBeNull();
  expect(kept[0]?.observation.frames).toMatchObject([{ origin: other.url, readable: true }]);
  expect(kept[0]?.observation.controls.map(({ text }) => text)).toEqual(['Continue']);
});
