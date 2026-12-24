// How a few facts are written for a reader.
import { inLine } from '@straight-audit/core/copy';

const DAY = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Asia/Kolkata',
});

/** A recorded time as a day in India, or the text itself when it is not a time. */
export const showDay = (at: string): string => {
  const time = Date.parse(at);
  return Number.isNaN(time) ? at : DAY.format(time);
};

/** The host of an address. Anything else is shown as it was recorded. */
export const showSite = (site: string): string => inLine(URL.canParse(site) ? new URL(site).host || site : site);

const UNITS = ['B', 'KB', 'MB', 'GB'] as const;
export const showSize = (bytes: number): string => {
  const step = Math.min(UNITS.length - 1, Math.floor(Math.log10(Math.max(1, bytes)) / 3));
  const size = bytes / 1000 ** step;
  return `${size < 10 && step > 0 ? size.toFixed(1) : Math.round(size)} ${UNITS[step]}`;
};
