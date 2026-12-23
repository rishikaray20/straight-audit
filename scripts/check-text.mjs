// Public text is plain: no em dashes, no emoji. Product strings never claim a legal result.
// Shadows and inks are tinted, so pure black is rejected in anything that draws.
import { finish, readText, trackedFiles } from './tree.mjs';

const TEXT = /\.(md|ts|tsx|mjs|js|json|yml|yaml|html|css|txt|svg)$|^(Makefile|LICENSE)$/;
const SKIP = /^(package-lock\.json|action\/dist\/)/;
const PRODUCT = /^(packages\/core\/src\/copy\/|packages\/(site|extension|ui)\/.*\.(tsx|html)$)/;
const DRAWN = /^packages\/(site|extension|ui)\/src\/.*\.(css|ts|tsx|html)$/;
const EM_DASH = /\u2014/;
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]|\u{FE0F}/u;
const CLAIM = /\b(compliant|certified|violations?|illegal)\b/i;
const BLACK = /rgba\(\s*0\s*,\s*0\s*,\s*0|#000(?:000)?\b/i;

export const lineProblems = (path, line) =>
  [
    EM_DASH.test(line) && 'em dash',
    EMOJI.test(line) && 'emoji',
    PRODUCT.test(path) && CLAIM.test(line) && 'a word that claims a legal result',
    DRAWN.test(path) && BLACK.test(line) && 'pure black; use a tinted shadow or ink',
  ].filter(Boolean);

if (import.meta.main) {
  const problems = trackedFiles()
    .filter((path) => TEXT.test(path) && !SKIP.test(path))
    .flatMap((path) =>
      readText(path)
        .split('\n')
        .flatMap((line, index) => lineProblems(path, line).map((problem) => `${path}:${index + 1} ${problem}`)),
    );
  finish('text', problems);
}
