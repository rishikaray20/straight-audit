// Text from a page ends up in a terminal here. A page must not be able to send the terminal a command.
import { inLine } from '@straight-audit/core/copy';

/** Escape sequences start with one of these, and so do line breaks that would forge a line of our own. */
const CONTROLS = /[\p{Cc}\u2028\u2029]+/gu;

export const plainLine = (text: string): string => inLine(text).replace(CONTROLS, ' ');
export const asLines = (lines: readonly string[]): string => `${lines.map(plainLine).join('\n')}\n`;

/** JSON already escapes most of them. The rest are written the same way, which any reader understands. */
const UNSAFE = /[\u007f-\u009f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/g;
export const asJson = (value: unknown): string =>
  `${JSON.stringify(value, null, 2).replace(UNSAFE, (letter) => `\\u${letter.charCodeAt(0).toString(16).padStart(4, '0')}`)}\n`;
