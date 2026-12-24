// What a page of the site may load: its own files, and nothing from anywhere else. The host cannot send this as
// a header, so it stands in the page, before anything it applies to.
import type { Plugin } from 'vite';

const POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  // The shared parts place their stitches with style attributes. No style sheet may stand in the page.
  "style-src-attr 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "frame-src 'self'",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const CHARSET = '<meta charset="utf-8">';

export const withPolicy = (html: string): string => {
  if (!html.includes(CHARSET)) throw new Error('a page has no line for its character set');
  return html.replace(CHARSET, `${CHARSET}\n    <meta http-equiv="Content-Security-Policy" content="${POLICY}">`);
};

/** Only in what is published. While the site is being worked on, the tool that serves it needs more. */
export const pagePolicy = (): Plugin => ({
  name: 'site-policy',
  apply: 'build',
  transformIndexHtml: { order: 'post', handler: withPolicy },
});
