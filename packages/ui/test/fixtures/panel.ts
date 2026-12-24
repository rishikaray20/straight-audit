// Every state the side panel can be in, by name.
import type { Paise } from '@straight-audit/core';
import type { PanelActions, PanelState } from '../../src/panel/index.ts';
import { type JourneyStop, journeyStops, type ShelvedJourney } from '../../src/report/index.ts';
import { richReport } from './journey.ts';

const { dossier, assessment } = richReport();
export const STOPS: readonly JourneyStop[] = journeyStops(dossier, assessment);
const SHORTER = STOPS.slice(0, 2);
const FLAT: readonly JourneyStop[] = STOPS.map((stop) => ({ ...stop, total: 129_900 as Paise, marks: [] }));

export const PANEL_STATES: Readonly<Record<string, PanelState>> = {
  first: { at: 'first' },
  ask: { at: 'ask', site: 'https://shop.example.in' },
  recording: { at: 'recording', site: 'https://shop.example.in', count: 2, stops: SHORTER },
  'recording-none': { at: 'recording', site: 'https://shop.example.in', count: 0, stops: [] },
  'recording-one': { at: 'recording', site: 'https://shop.example.in', count: 1, stops: STOPS.slice(0, 1) },
  frame: { at: 'frame', site: 'https://pay.example.com' },
  toolbar: { at: 'toolbar' },
  stop: { at: 'stop', stops: STOPS },
  finishing: { at: 'finishing', stops: STOPS },
  finished: { at: 'finished', found: 4, loose: 3, stops: STOPS },
  nothing: { at: 'nothing', tested: 9, loose: 4, stops: FLAT },
  short: { at: 'short' },
  full: { at: 'full' },
  unsupported: { at: 'unsupported' },
  error: { at: 'error' },
};

const nothing = () => {};
export const NO_ACTIONS: PanelActions = {
  onRecord: nothing,
  onAllow: nothing,
  onNotNow: nothing,
  onFinish: nothing,
  onDiscard: nothing,
  onGoOn: nothing,
  onOpenReport: nothing,
  onLibrary: nothing,
};

const shelved = (id: string, day: number, input: Partial<ShelvedJourney> = {}): ShelvedJourney => ({
  id,
  site: 'https://shop.example.in',
  at: `2026-12-${day}T10:00:00.000Z`,
  stops: STOPS,
  found: 4,
  loose: 3,
  ...input,
});

export const SHELF: readonly ShelvedJourney[] = [
  shelved('j-1', 23),
  shelved('j-2', 21, { stops: FLAT, found: 0, loose: 4 }),
  shelved('j-3', 18, { stops: SHORTER, found: 3, loose: 6 }),
  shelved('j-4', 11, { stops: STOPS.slice(2), found: 2 }),
];
