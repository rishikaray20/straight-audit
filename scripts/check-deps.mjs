// Enforces the dependency direction between packages and the short list of outside packages.
import { posix } from 'node:path';
import { finish, readText, trackedFiles } from './tree.mjs';

const ALLOWED = {
  core: [],
  lab: [],
  capture: ['core'],
  ui: ['core'],
  extension: ['core', 'capture', 'ui'],
  runner: ['core', 'capture', 'ui'],
  site: ['core', 'capture', 'ui'],
};
const OUTSIDE = {
  ui: ['preact', '@preact/signals'],
  extension: ['preact', '@preact/signals'],
  site: ['preact', '@preact/signals'],
  runner: ['playwright', 'esbuild'],
  lab: [],
};
const SOURCE = /^packages\/([a-z]+)\/src\/.*\.tsx?$/;
const IMPORT = /^\s*(?:import|export)\b(?:[^;'"]*?\bfrom)?\s*['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]/gm;

const outsideOf = (name) => (name.startsWith('@') ? name.split('/').slice(0, 2).join('/') : name.split('/')[0]);

export const importProblem = (path, target) => {
  const owner = SOURCE.exec(path)?.[1];
  if (!owner) return null;
  if (target.startsWith('.')) {
    const resolved = posix.normalize(posix.join(posix.dirname(path), target));
    return resolved.startsWith(`packages/${owner}/`) ? null : `reaches outside its package with ${target}`;
  }
  if (target.startsWith('@straight-audit/')) {
    const wanted = target.split('/')[1];
    return ALLOWED[owner].includes(wanted) ? null : `may not depend on ${wanted}`;
  }
  if (target.startsWith('node:')) return owner === 'runner' || owner === 'lab' ? null : `may not use ${target}`;
  return (OUTSIDE[owner] ?? []).includes(outsideOf(target))
    ? null
    : `uses ${target}, which has no decision record for this package`;
};

if (import.meta.main) {
  const problems = trackedFiles()
    .filter((path) => SOURCE.test(path) && !/\.test\.tsx?$/.test(path))
    .flatMap((path) =>
      [...readText(path).matchAll(IMPORT)].map(([, still, late]) => [path, importProblem(path, still ?? late)]),
    )
    .filter(([, problem]) => problem)
    .map(([path, problem]) => `${path} ${problem}`);
  finish('dependencies', problems);
}
