// What a test wants to know about a recording that is under way or finished.
import { expect, type Page } from '@playwright/test';
import { canonical, list, observation, openPack, packData, verifyPack } from '@straight-audit/core';
import { sha256 } from '../../../core/test/fixtures/sha256.ts';
import type { FromDesk } from '../../src/messages/from-desk.ts';
import type { Recording } from '../../src/recording/state.ts';
import type { PanelDriver } from './panel.ts';
import type { Recorder } from './recorder.ts';

export const ask = (panel: PanelDriver, message: FromDesk) =>
  panel.evaluate(`chrome.runtime.sendMessage(${JSON.stringify(message)})`);

export const recordingOf = async (recorder: Recorder): Promise<Recording | null> =>
  ((await recorder.kept()).session.recording as Recording | undefined) ?? null;

/** Starts on the page that is open, which is loaded once more. */
export const startOn = async (recorder: Recorder, page: Page): Promise<PanelDriver> => {
  const panel = await recorder.pressToolbar(page);
  const [tab, window] = await recorder.worker.evaluate(async () => {
    const [front] = await chrome.tabs.query({ active: true });
    return [front?.id ?? 0, front?.windowId ?? 0];
  });
  const loaded = page.waitForEvent('load');
  await ask(panel, { ask: 'start', tab: tab ?? 0, window: window ?? 0, site: new URL(page.url()).origin });
  await loaded;
  return panel;
};

/** Waits until this many steps are stored and the newest has its picture, or has given it up. */
export const stepsAre = async (recorder: Recorder, count: number) => {
  const now = async () => {
    const recording = await recordingOf(recorder);
    return recording && { count: recording.count, wanted: recording.wanted, failed: recording.failed };
  };
  await expect.poll(now, { message: `${count} steps are stored` }).toEqual({ count, wanted: null, failed: false });
};

/** What the newest stored step is and asks for: its kind of page, then its fields. */
export const latestSigns = async (recorder: Recorder): Promise<readonly string[]> => {
  const steps = list(observation).parse((await recorder.kept()).tables.steps);
  const latest = steps.toSorted((left, right) => right.seq - left.seq)[0];
  return latest ? [latest.stage, ...latest.fields.map(({ asks }) => asks)] : [];
};

/** Waits until the newest stored step has its picture, or has given it up. */
export const stepsAreIn = async (recorder: Recorder) => {
  const now = async () => {
    const recording = await recordingOf(recorder);
    return recording && { any: recording.count > 0, wanted: recording.wanted, failed: recording.failed };
  };
  await expect.poll(now).toEqual({ any: true, wanted: null, failed: false });
};

export const finish = async (recorder: Recorder, panel: PanelDriver) => {
  await ask(panel, { ask: 'finish' });
  const { tables, session } = await recorder.kept();
  const [sealed] = tables.packs ?? [];
  const pack = packData.parse({ ...(sealed as object), shots: tables.pictures ?? [] });
  const check = await verifyPack(canonical(pack), sha256);
  return { pack, check, outcome: session.outcome, dossier: openPack(pack).dossier };
};
