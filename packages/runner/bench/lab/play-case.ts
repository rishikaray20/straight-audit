// Plays one case of the lab shop through the real runner: its own shop, its own clock, its own browser profiles.
import { createHash } from 'node:crypto';
import type { AuditConfig, Journey, ReplayScript, Sha256 } from '@straight-audit/core';
import type { Lab, LabJourney } from '@straight-audit/lab';
import type { Browser } from 'playwright';
import { type Audit, type Run, runAudit } from '../../src/audit/audit.ts';
import type { Kit } from '../../src/audit/kit.ts';
import type { AtPhoneCode } from '../../src/replay/play.ts';
import { PATIENCE } from '../../src/replay/settle.ts';
import { BARE } from '../../src/replay/watcher.ts';
import type { Clock } from '../../src/timers/clock.ts';
import { createShopClock } from './shop-clock.ts';

export const sha256: Sha256 = async (text) => createHash('sha256').update(text, 'utf8').digest('hex');

export const GUEST: AuditConfig['guest'] = {
  name: 'Asha Verma',
  phone: '9000000000',
  email: 'asha@example.in',
  address: '12 Lake Road',
  city: 'Jaipur',
  state: 'Rajasthan',
  pincode: '302001',
};

const hostOf = (address: string) => new URL(address).host;

export const configFor = ({ url, frameUrl }: Pick<Lab, 'url' | 'frameUrl'>): AuditConfig => ({
  schema: 1,
  hosts: [hostOf(url), hostOf(frameUrl)],
  journeys: ['journey.json'],
  pauseMs: 0,
  guest: GUEST,
});

export const scriptsFor = ({ url }: Pick<Lab, 'url'>, journeys: readonly LabJourney[]): ReplayScript[] =>
  journeys.map(({ purpose, steps }) => ({ schema: 1, site: url, purpose, steps }));

/**
 * The lab's late tags draw 120 milliseconds after a page has loaded. A pop-up comes back 300 milliseconds after it
 * was closed, and the next step, which closes it again, waits for it.
 */
const LAB_PATIENCE = { ...PATIENCE, quietMs: 160 };

const LOOPBACK = /^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/;
/** Any six digits pass in the lab. Nowhere else may a phone code be filled in, so the address is checked. */
export const pastPhoneCode = ({ url, frameUrl }: Pick<Lab, 'url' | 'frameUrl'>): AtPhoneCode =>
  [url, frameUrl].every((address) => LOOPBACK.test(address)) ? 'go-on' : 'stop';

export interface LabRun {
  readonly browser: Browser;
  readonly kit: Kit;
  readonly clock?: Clock;
}

export const labMeans = ({ browser, kit, clock = createShopClock() }: LabRun): Run => ({
  ...{ browser, kit, clock, sha256, patience: LAB_PATIENCE },
  atPhoneCode: 'stop',
  wait: async () => undefined,
  recordingOf: ({ tab }) => ({ ...BARE, origins: tab.origins }),
});

export const playInLab = (
  run: Run,
  lab: Lab,
  journeys: readonly LabJourney[],
  history: readonly (readonly Journey[])[] = [],
): Promise<Audit> =>
  runAudit(
    { ...run, atPhoneCode: pastPhoneCode(lab) },
    { config: configFor(lab), scripts: scriptsFor(lab, journeys), history },
  );
