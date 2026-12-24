// The job summary is read as Markdown and HTML, and the log as commands to the build. Text from a page goes to
// both, so it is written there in a form that can only be read as letters.
import { plainLine } from '../cli/print.ts';

/** Stands behind a sign that would start a link or call a person, and is not seen. */
const BREAK = '&#8203;';
const LINKS = /[@#:.]/;
const SIGNS = /[^\p{L}\p{M}\p{N} ]/gu;

/** Every sign becomes a number, so nothing in it can start markup of any kind. */
export const inSummary = (text: string): string =>
  plainLine(text).replace(SIGNS, (sign) => `&#${sign.codePointAt(0)};${LINKS.test(sign) ? BREAK : ''}`);

/** `::name::` and `##[name]` are orders to the build when they are printed. */
export const inLog = (text: string): string =>
  plainLine(text)
    .replace(/:(?=:)/g, ': ')
    .replace(/##(?=\[)/g, '# #');
