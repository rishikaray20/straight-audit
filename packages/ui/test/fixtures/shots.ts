// Draws a plausible screenshot for an observation, so that a line can be seen to fall in the right place.
import type { Observation, Shot } from '@straight-audit/core';

const SCALE = 2;

const drawShop = (surface: CanvasRenderingContext2D, { viewport, title, rows, controls }: Observation) => {
  surface.scale(SCALE, SCALE);
  surface.fillStyle = 'white';
  surface.fillRect(0, 0, viewport.w, viewport.h);
  surface.fillStyle = 'seagreen';
  surface.font = '700 20px sans-serif';
  surface.fillText(title, 18, 40);
  surface.font = '16px sans-serif';
  for (const { rect, label, shown } of rows) {
    surface.fillStyle = 'honeydew';
    surface.fillRect(rect.x, rect.y, rect.w, rect.h);
    surface.fillStyle = 'darkslategray';
    surface.fillText(label.slice(0, 40), rect.x + 10, rect.y + 28);
    surface.fillText(shown, rect.x + rect.w - 60, rect.y + 28);
  }
  for (const { rect, text, kind, fontPx } of controls) {
    surface.fillStyle = kind === 'accept' ? 'seagreen' : 'whitesmoke';
    surface.fillRect(rect.x, rect.y, rect.w, rect.h);
    surface.fillStyle = kind === 'accept' ? 'white' : 'darkgray';
    surface.font = `${fontPx}px sans-serif`;
    surface.fillText(text, rect.x + 20, rect.y + rect.h / 2 + 5);
  }
};

export const drawShot = (seen: Observation): Shot | null => {
  if (!seen.shot) return null;
  const canvas = document.createElement('canvas');
  canvas.width = seen.viewport.w * SCALE;
  canvas.height = seen.viewport.h * SCALE;
  const surface = canvas.getContext('2d');
  if (!surface) return null;
  drawShop(surface, seen);
  const webp = canvas.toDataURL('image/webp', 0.8).split(',')[1] ?? '';
  return { id: seen.shot.id, webp };
};

export const drawShots = (observations: readonly Observation[]): Shot[] =>
  observations.map(drawShot).filter((shot) => shot !== null);
