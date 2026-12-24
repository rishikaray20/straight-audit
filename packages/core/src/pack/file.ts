// One file that opens anywhere and asks for nothing: the data, the program that draws it, and its styles.
import type { PackData } from '../contract/index.ts';
import { say } from '../copy/index.ts';
import { canonical } from './canonical.ts';

export interface PackFileParts {
  readonly data: PackData;
  readonly script: string;
  readonly style: string;
  /** Base64 SHA-256 of `script` and `style`, exactly as given. The browser refuses anything else. */
  readonly scriptHash: string;
  readonly styleHash: string;
  readonly title: string;
}

const HASH = /^[A-Za-z0-9+/]{43}=$/;

const policyWith = (scriptHash: string, styleHash: string) =>
  [
    "default-src 'none'",
    `script-src 'sha256-${scriptHash}'`,
    `style-src 'sha256-${styleHash}'`,
    'img-src data:',
    'font-src data:',
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');

const policyOf = ({ scriptHash, styleHash }: PackFileParts) => {
  if (!HASH.test(scriptHash) || !HASH.test(styleHash)) throw new TypeError('a policy hash is base64 of 32 bytes');
  return policyWith(scriptHash, styleHash);
};

const ENTITIES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
const inMarkup = (text: string) => text.replace(/[&<>"']/g, (letter) => ENTITIES[letter] ?? '');

/**
 * Inside a script element only these can end it, open a comment or start markup. Two line separators are added
 * because older JavaScript reads them as the end of a line. They can only occur inside a JSON string, where
 * `\u003c` means the same letter, so the data does not change.
 */
const RISKY = /[<>&\u2028\u2029]/g;
const escaped = (json: string) =>
  json.replace(RISKY, (letter) => `\\u${letter.charCodeAt(0).toString(16).padStart(4, '0')}`);

/**
 * Takes the escapes in pairs, as JSON does. In `\\u003c` the first backslash escapes the second, so those are
 * six letters somebody wrote on a page, not an escape of ours.
 */
const ESCAPES = /\\(?:u(003c|003e|0026|2028|2029)|[\s\S])/g;
export const unescaped = (text: string): string =>
  text.replace(ESCAPES, (whole, code?: string) => (code ? String.fromCharCode(Number.parseInt(code, 16)) : whole));

/** Our own program and styles go in untouched, or their hashes would not match. They must not end early. */
const checkInline = (name: string, text: string, forbidden: RegExp) => {
  if (forbidden.test(text)) throw new TypeError(`the ${name} would end its own element`);
};
const ENDS_SCRIPT = /<\/script|<!--[\s\S]*<script/i;
const ENDS_STYLE = /<\/style/i;

/** What stands between the parts of a file. Everything else in it is one of the parts. */
const PIECES = {
  policy:
    '<!doctype html>\n<html lang="en-IN">\n<head>\n<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="',
  title: '">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>',
  style: '</title>\n<style>',
  noscript: '</style>\n</head>\n<body>\n<noscript>',
  json: '</noscript>\n<div id="root"></div>\n<script type="application/json" id="pack">',
  script: '</script>\n<script>',
} as const;
const END = '</script>\n</body>\n</html>\n';

type Part = keyof typeof PIECES;
const PARTS = Object.keys(PIECES) as Part[];
const joined = (parts: Readonly<Record<Part, string>>): string =>
  PARTS.map((name) => PIECES[name] + parts[name]).join('') + END;

export const packFile = (parts: PackFileParts): string => {
  checkInline('script', parts.script, ENDS_SCRIPT);
  checkInline('style', parts.style, ENDS_STYLE);
  return joined({
    policy: policyOf(parts),
    title: inMarkup(parts.title),
    style: parts.style,
    noscript: inMarkup(say('pack.noscript')),
    json: escaped(canonical(parts.data)),
    script: parts.script,
  });
};

export interface PackPage {
  /** The canonical text of the data. */
  readonly text: string;
  /** The program that draws it. */
  readonly script: string;
  readonly style: string;
}

const HASHES = /script-src 'sha256-([^']*)'; style-src 'sha256-([^']*)'/;
const isPolicy = (policy: string) => {
  const [, scriptHash = '', styleHash = ''] = HASHES.exec(policy) ?? [];
  return HASH.test(scriptHash) && HASH.test(styleHash) && policy === policyWith(scriptHash, styleHash);
};

const isSound = ({ policy, title, style, noscript, json, script }: Readonly<Record<Part, string>>) =>
  isPolicy(policy) &&
  [title, noscript, json].every((text) => !/[<>]/.test(text)) &&
  !ENDS_STYLE.test(style) &&
  !ENDS_SCRIPT.test(script);

/**
 * Takes a file apart exactly as it was put together. A browser draws the whole page, so a file with anything
 * more in it, such as a second block of data, could show something else than what is checked here.
 */
export const openPackFile = (html: string): PackPage | null => {
  const found: Partial<Record<Part, string>> = {};
  let from = 0;
  for (const [index, name] of PARTS.entries()) {
    const next = PARTS[index + 1];
    if (!html.startsWith(PIECES[name], from)) return null;
    const start = from + PIECES[name].length;
    from = next ? html.indexOf(PIECES[next], start) : html.length - END.length;
    if (from < start) return null;
    found[name] = html.slice(start, from);
  }
  const parts = found as Record<Part, string>;
  if (!html.endsWith(END) || !isSound(parts)) return null;
  return { text: unescaped(parts.json), script: parts.script, style: parts.style };
};

/** The canonical text inside a pack file. Empty when the file is not one, which `verifyPack` calls unreadable. */
export const readPackFile = (html: string): string => openPackFile(html)?.text ?? '';
