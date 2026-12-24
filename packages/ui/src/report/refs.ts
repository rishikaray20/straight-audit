// Finds what a reference points at. "o3.r2" is in the purchase journey, "cancel:o2.c1" is in the cancel one.
import { type Dossier, type Journey, type Observation, PURPOSES, type Rect } from '@straight-audit/core';

export type Purpose = Journey['purpose'];

export interface PlacedRef {
  readonly purpose: Purpose;
  /** The reference as it stands inside its own journey. */
  readonly id: string;
}

export const placeRef = (ref: string): PlacedRef => {
  const cut = ref.indexOf(':');
  const purpose = PURPOSES.find((name) => name === ref.slice(0, cut));
  return purpose ? { purpose, id: ref.slice(cut + 1) } : { purpose: 'purchase', id: ref };
};

export const observationAt = (dossier: Dossier, ref: string): Observation | undefined => {
  const { purpose, id } = placeRef(ref);
  const [observation] = id.split('.');
  return dossier[purpose]?.observations.find((seen) => seen.id === observation);
};

/** Something with a place on the page, so that a line can be drawn around it. */
export interface Placed {
  readonly rect: Rect;
  /** Buttons have sizes worth comparing. Everything else is only pointed at. */
  readonly button?: { readonly text: string; readonly fontPx: number; readonly contrast: number | null };
}

export const placedAt = (seen: Observation, ref: string): Placed | undefined => {
  const { id } = placeRef(ref);
  const control = seen.controls.find((item) => item.id === id);
  if (control) {
    const { rect, text, fontPx, contrast } = control;
    return { rect, button: { text, fontPx, contrast } };
  }
  return seen.rows.find((item) => item.id === id) ?? seen.dialogs.find((item) => item.id === id);
};
