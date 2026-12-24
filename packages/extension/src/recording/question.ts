// The answers to a question the recording is waiting on, and where a tab that moved has come to.
import type { Recording } from './state.ts';

export const allowed = (recording: Recording): Recording =>
  recording.ask
    ? { ...recording, origins: [...new Set([...recording.origins, recording.ask.origin])], ask: null }
    : recording;

export const refused = (recording: Recording): Recording => {
  const { ask, quiet } = recording;
  if (!ask) return recording;
  const origins = [...new Set([...recording.refused, ask.origin])];
  return { ...recording, refused: origins, quiet: quiet || ask.about === 'site', ask: null };
};

/**
 * The tab has come to a page. The browser tells its site only where the merchant has allowed it or has just
 * pressed the toolbar button. Without either, a press is needed to learn where this is.
 */
export const arrivedAt = (recording: Recording, site: string | null): Recording => {
  if (site === null) return recording.quiet ? recording : { ...recording, needsClick: true };
  if (recording.origins.includes(site) || recording.refused.includes(site)) return recording;
  return { ...recording, needsClick: false, ask: { origin: site, about: 'site' } };
};
