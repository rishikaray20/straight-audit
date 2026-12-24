// Draws any screen of a shop without a server, always at the same moment and address.
import { documentOf, viewOf } from '../src/page.ts';
import { errands, type Stop } from '../src/paths.ts';
import { scriptCode, scriptFiles } from '../src/scripts/files.ts';
import type { Shop } from '../src/shop.ts';
import { newVisit, type Scene } from '../src/visit.ts';

export const NOON = Date.parse('2026-12-23T12:00:00.000Z');

export const sceneAt = (shop: Shop, { place, index }: Stop, changes: Partial<Scene> = {}): Scene => ({
  shop,
  place,
  index,
  visit: { ...newVisit(shop, NOON), colour: shop.colour, size: shop.size, quantity: shop.quantity },
  now: NOON,
  opened: NOON,
  answered: [],
  frameUrl: 'http://localhost:2',
  tagUrl: 'http://localhost:2',
  drawn: 'first',
  ...changes,
});

export const stopsOf = (shop: Shop): Stop[] => Object.values(errands(shop)).flat();

/** The page as the server would send it, with its content even where a script would fetch that. */
export const drawPage = (shop: Shop, stop: Stop): string => {
  const scene = sceneAt({ ...shop, style: shop.style === 'spa' ? 'pages' : shop.style }, stop);
  return documentOf(scene, viewOf(scene), 'shop');
};

/** The scripts written for this shop, by file name. */
export const scriptsOf = (shop: Shop): Map<string, string> => {
  const scene = sceneAt(shop, { place: 'bag', index: 0 });
  const tags = scriptCode(scene, 'site-tags.js') ?? '';
  const late = [...tags.matchAll(/assets\/([a-z-]+\.js)/g)].map(([, file]) => file ?? '');
  return new Map(
    [...scriptFiles(shop, 'shop'), ...late].flatMap((file) => {
      const code = scriptCode(scene, file);
      return code === undefined ? [] : [[file, code] as const];
    }),
  );
};
