// Measures the contrast of every piece of text against the pixels it really lies on, texture and all.
import { type Box, seenTexts } from './inspect.ts';

type Colour = readonly [red: number, green: number, blue: number];
export interface Letters {
  readonly text: string;
  readonly ink: Colour;
  readonly box: Box;
}

const surfaceOf = (w: number, h: number) => {
  const surface = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
  if (!surface) throw new Error('this browser cannot draw');
  return surface;
};

/** Any way of writing a colour, as the three numbers a screen gets. */
const colourOf = (written: string): Colour => {
  const surface = surfaceOf(1, 1);
  surface.fillStyle = written;
  surface.fillRect(0, 0, 1, 1);
  const [red = 0, green = 0, blue = 0] = surface.getImageData(0, 0, 1, 1).data;
  return [red, green, blue];
};

const inkOf = (element: Element) => {
  const { color, fill } = getComputedStyle(element);
  return element instanceof SVGElement ? fill : color;
};

/** Every piece of text in the window with its colour. Read before the text is hidden. */
export const readLetters = (): Letters[] =>
  seenTexts().pieces.flatMap(({ text, node, left, right, top, bottom }) =>
    node.parentElement ? [{ text, ink: colourOf(inkOf(node.parentElement)), box: { left, right, top, bottom } }] : [],
  );

const lightOf = (colour: Colour) => {
  const [red, green, blue] = colour.map((part) => {
    const share = part / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};
const ratio = (one: number, other: number) => (Math.max(one, other) + 0.05) / (Math.min(one, other) + 0.05);

const STEP = 4;

/** The worst pixel under one piece of text, looking at one in four. */
const worstUnder = ({ data, width }: ImageData, ink: number): number => {
  let worst = Number.POSITIVE_INFINITY;
  for (let at = 0; at < data.length; at += 4 * STEP) {
    const under = lightOf([data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0]);
    worst = Math.min(worst, ratio(under, ink));
  }
  return width > 0 ? worst : Number.POSITIVE_INFINITY;
};

export interface Weak {
  readonly text: string;
  readonly contrast: number;
}

/** `picture` is a PNG of the window with its text hidden. Returns the lowest contrast first. */
export const measureContrast = async (picture: string, letters: readonly Letters[]): Promise<Weak[]> => {
  const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${picture}`)).blob());
  const surface = surfaceOf(image.width, image.height);
  surface.drawImage(image, 0, 0);
  const inside = letters.filter(({ box }) => box.top >= 0 && box.bottom <= image.height && box.left >= 0);
  return inside
    .map(({ text, ink, box }) => {
      const w = Math.max(1, Math.floor(box.right - box.left));
      const h = Math.max(1, Math.floor(box.bottom - box.top));
      const under = surface.getImageData(Math.ceil(box.left), Math.ceil(box.top), w, h);
      return { text, contrast: worstUnder(under, lightOf(ink)) };
    })
    .sort((left, right) => left.contrast - right.contrast);
};
