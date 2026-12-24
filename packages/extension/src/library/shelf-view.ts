// What stands on the shelf, as the library draws it.
import { assess, openPack } from '@straight-audit/core';
import { journeyStops, type ShelvedJourney } from '@straight-audit/ui';
import type { Shelf } from '../store/shelf.ts';

export interface ShelfView {
  readonly journeys: readonly ShelvedJourney[];
  readonly bytesUsed: number;
}

export const readView = async (shelf: Pick<Shelf, 'covers' | 'pack'>): Promise<ShelfView> => {
  const covers = await shelf.covers();
  const journeys = await Promise.all(
    covers.map(async ({ id, site, at, found, loose }): Promise<ShelvedJourney> => {
      const pack = await shelf.pack(id);
      const opened = pack && openPack(pack);
      const stops = opened ? journeyStops(opened.dossier, opened.assessment ?? assess(opened.dossier)) : [];
      return { id, site, at, found, loose, stops };
    }),
  );
  return { journeys, bytesUsed: covers.reduce((sum, { bytes }) => sum + bytes, 0) };
};
