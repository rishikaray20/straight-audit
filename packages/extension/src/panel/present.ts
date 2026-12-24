// Which of the panel's states fits what is known. The views draw it and decide nothing.
import type { JourneyStop, PanelState } from '@straight-audit/ui';
import { siteOf } from '../recording/address.ts';
import type { Outcome, Pressed, Recording } from '../recording/state.ts';

export interface PanelFacts {
  readonly recording: Recording | null;
  readonly outcome: Outcome | null;
  /** The last press on the toolbar button, until that tab goes to another page. */
  readonly pressed: Pressed | null;
  /** The tab in front. Its address is there only when the browser allows it to be known. */
  readonly tab: { readonly id: number; readonly address: string | undefined } | null;
  /** The merchant pressed Record and has not answered yet. */
  readonly wantsToRecord: boolean;
  readonly stops: readonly JourneyStop[];
}

const whileRecording = (recording: Recording, stops: readonly JourneyStop[]): PanelState => {
  const { phase, failed, atPay, ask, needsClick, site, count } = recording;
  if (phase === 'finishing') return { at: 'finishing', stops };
  if (failed) return { at: 'error' };
  // Before anything else that could be asked: the shopper must not press the next button.
  if (atPay) return { at: 'stop', stops };
  if (ask) return { at: ask.about === 'site' ? 'ask' : 'frame', site: ask.origin };
  return needsClick ? { at: 'toolbar' } : { at: 'recording', site, count, stops };
};

const whenOver = ({ at, found, eyes, tested, loose }: Outcome, stops: readonly JourneyStop[]): PanelState => {
  if (at !== 'finished') return { at };
  return found + eyes === 0 ? { at: 'nothing', tested, loose, stops } : { at, found, loose, stops };
};

const beforeRecording = ({ tab, pressed }: PanelFacts): PanelState => {
  const site = siteOf(tab?.address);
  if (site !== null) return { at: 'ask', site };
  // After a press the browser says where a tab is, unless it is a page no extension may read.
  const isKnown = tab?.address !== undefined || pressed?.tab === tab?.id;
  return { at: isKnown ? 'unsupported' : 'toolbar' };
};

export const present = (facts: PanelFacts): PanelState => {
  const { recording, outcome, stops, wantsToRecord } = facts;
  if (recording) return whileRecording(recording, stops);
  if (outcome) return whenOver(outcome, stops);
  return wantsToRecord ? beforeRecording(facts) : { at: 'first' };
};
