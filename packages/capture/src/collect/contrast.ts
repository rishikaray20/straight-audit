// How readable a control is: the contrast between its words and what is really behind them.
import { parentOf } from '../page/dom.ts';
import type { Look } from '../page/look.ts';

type Colour = readonly [r: number, g: number, b: number, a: number];

const WHITE: Colour = [255, 255, 255, 1];
const CLEAR: Colour = [0, 0, 0, 0];

const known = new Map<string, Colour>();

/** The browser turns any colour it understands into bytes, so newer colour spaces need no code here. */
const paint = (text: string): Colour => {
  const canvas = new OffscreenCanvas(1, 1);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return CLEAR;
  context.fillStyle = text;
  context.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(0, 0, 1, 1).data;
  return [r, g, b, a / 255];
};

const readColour = (text: string): Colour => {
  const numbers = /^rgba?\(([^)]+)\)$/
    .exec(text)?.[1]
    ?.split(/[\s,/]+/)
    .map(Number);
  if (numbers && numbers.length >= 3 && numbers.every(Number.isFinite)) {
    const [r = 0, g = 0, b = 0, a = 1] = numbers;
    return [r, g, b, a];
  }
  const old = known.get(text);
  if (old) return old;
  const fresh = paint(text);
  known.set(text, fresh);
  return fresh;
};

const over = (top: Colour, under: Colour): Colour => {
  const [r, g, b, a] = top;
  const mix = (above: number, below: number) => above * a + below * (1 - a);
  return [mix(r, under[0]), mix(g, under[1]), mix(b, under[2]), 1];
};

const COLOURS = /rgba?\([^)]*\)|(?:ok)?l(?:ab|ch)\([^)]*\)|color\([^)]*\)/g;

/** A gradient counts as the average of its colours. A picture cannot be read, and is null. */
const imageColour = (image: string): Colour | null | undefined => {
  if (image === 'none') return undefined;
  if (image.includes('url(')) return null;
  const stops = [...image.matchAll(COLOURS)].map(([text]) => readColour(text));
  if (stops.length === 0) return undefined;
  const mean = (part: (colour: Colour) => number) => stops.reduce((sum, stop) => sum + part(stop), 0) / stops.length;
  return [mean((c) => c[0]), mean((c) => c[1]), mean((c) => c[2]), mean((c) => c[3])];
};

const luminance = ([r, g, b]: Colour): number => {
  const linear = (value: number) => {
    const share = value / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
};

const ratioOf = (one: Colour, other: Colour): number => {
  const [bright, dark] = [luminance(one), luminance(other)].toSorted((a, b) => b - a);
  return Math.round((((bright ?? 0) + 0.05) / ((dark ?? 0) + 0.05)) * 100) / 100;
};

interface Backdrop {
  /** The colour a person sees there, or null when a picture lies behind the words. */
  readonly colour: Colour | null;
  /** What the elements down to here let through of the words inside them. */
  readonly opacity: number;
}

const PAPER: Backdrop = { colour: WHITE, opacity: 1 };
/** The most a ratio can be. Also given when it cannot be measured, so that nothing is held against the words. */
const HIGHEST = 21;

/** Remembers what is behind each element, because buttons side by side stand on the same ground. */
export const createContrast = (look: Look): ((element: Element) => number) => {
  const known = new Map<Element, Backdrop>();

  const read = (element: Element): Backdrop => {
    const { backgroundImage, backgroundColor, opacity } = look.styleOf(element);
    const image = imageColour(backgroundImage);
    const own = Number(opacity) || 0;
    if (image === null) return { colour: null, opacity: own };
    const colour = readColour(backgroundColor);
    const isSolid = colour[3] >= 1 || (image?.[3] ?? 0) >= 1;
    const parent = isSolid ? null : parentOf(element);
    const under = parent ? behind(parent) : PAPER;
    if (under.colour === null) return { colour: null, opacity: own };
    const ground = over(colour, under.colour);
    return { colour: image ? over(image, ground) : ground, opacity: own * under.opacity };
  };
  const behind = (element: Element): Backdrop => {
    const ground = known.get(element) ?? read(element);
    known.set(element, ground);
    return ground;
  };

  return (element) => {
    const { colour, opacity } = behind(element);
    if (colour === null) return HIGHEST;
    const [r, g, b, a] = readColour(look.styleOf(element).color);
    return ratioOf(over([r, g, b, a * opacity], colour), colour);
  };
};
