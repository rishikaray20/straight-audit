// Looks at a drawn page the way a reader would: is any text on top of other text, is an amount cut
// off, does the page scroll sideways, is anything too small to read.
export interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}
interface Piece extends Box {
  readonly text: string;
  readonly node: Text;
}

const SMALLEST_TEXT = 15;
const AMOUNT = /\u20b9\s?[\d,.]+/;
/** Letters do not fill the whole of their line, so boxes may touch before the letters do. */
const LINE_SPARE = 0.2;
const TOUCH = 1.5;

const isDrawn = (element: Element) =>
  !element.closest('.unseen, .amount-text, caption') && element.checkVisibility({ checkVisibilityCSS: true });

const boxesOf = (node: Text): Box[] => {
  const range = document.createRange();
  range.selectNodeContents(node);
  return [...range.getClientRects()].filter(({ width, height }) => width > 0 && height > 0);
};

const drawnTexts = (): Piece[] => {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const pieces: Piece[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const element = node.parentElement;
    if (!(node instanceof Text) || !element || !node.data.trim() || !isDrawn(element)) continue;
    for (const { left, top, right, bottom } of boxesOf(node)) {
      const spare = (bottom - top) * LINE_SPARE;
      pieces.push({ left, right, top: top + spare, bottom: bottom - spare, text: node.data.trim().slice(0, 40), node });
    }
  }
  return pieces;
};

type Overflow = 'hidden' | 'clip' | 'auto' | 'scroll';
/** Text that has scrolled away is out of sight, but it is not cut off: it can be brought back. */
const HIDES: readonly string[] = ['hidden', 'clip', 'auto', 'scroll'] satisfies Overflow[];
const CUTS: readonly string[] = ['hidden', 'clip'] satisfies Overflow[];

/** What is left of a box inside every ancestor that hides what lies outside it. */
const partLeft = (element: Element | null, box: Box, downwards: readonly string[]): Box => {
  if (!element) return box;
  const style = getComputedStyle(element);
  const across = HIDES.includes(style.overflowX);
  const down = downwards.includes(style.overflowY);
  if (!across && !down) return partLeft(element.parentElement, box, downwards);
  const edge = element.getBoundingClientRect();
  const left = {
    left: across ? Math.max(box.left, edge.left) : box.left,
    right: across ? Math.min(box.right, edge.right) : box.right,
    top: down ? Math.max(box.top, edge.top) : box.top,
    bottom: down ? Math.min(box.bottom, edge.bottom) : box.bottom,
  };
  return partLeft(element.parentElement, left, downwards);
};

const isWhole = (box: Box, seen: Box) =>
  seen.left <= box.left + TOUCH &&
  seen.right >= box.right - TOUCH &&
  seen.top <= box.top + TOUCH &&
  seen.bottom >= box.bottom - TOUCH;

const isEmpty = ({ left, right, top, bottom }: Box) => right - left <= TOUCH || bottom - top <= TOUCH;

interface Seen {
  readonly pieces: readonly Piece[];
  readonly cut: readonly string[];
}

/** Text as far as it can be seen, and the amounts of which a part cannot. */
export const seenTexts = (): Seen => {
  const cut: string[] = [];
  const pieces = drawnTexts().flatMap((piece) => {
    const parent = piece.node.parentElement;
    const seen = partLeft(parent, piece, HIDES);
    const isAmount = AMOUNT.test(piece.text) || parent?.closest('.amount, .ledger-amount');
    if (isAmount && !isWhole(piece, partLeft(parent, piece, CUTS))) cut.push(`amount cut off: ${piece.text}`);
    if (piece.left < -TOUCH || piece.right > innerWidth + TOUCH) cut.push(`text past the edge: ${piece.text}`);
    return isEmpty(seen) ? [] : [{ ...piece, ...seen }];
  });
  return { pieces, cut };
};

/** The digits of one amount are set by hand, each in a slot of its own. */
const amountOf = ({ node }: Piece) => node.parentElement?.closest('.amount') ?? node;

const lieOver = (a: Piece, b: Piece) =>
  amountOf(a) !== amountOf(b) &&
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > TOUCH &&
  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > TOUCH;

const overlaps = (pieces: readonly Piece[]): string[] => {
  const sorted = [...pieces].sort((a, b) => a.top - b.top);
  const found: string[] = [];
  sorted.forEach((piece, index) => {
    for (let next = index + 1; next < sorted.length; next++) {
      const other = sorted[next];
      if (!other || other.top > piece.bottom) break;
      if (lieOver(piece, other)) found.push(`text on text: "${piece.text}" and "${other.text}"`);
    }
  });
  return found;
};

/** Text in a drawing is scaled with it, so its size is read from the page and not from its style. */
const sizeOf = (element: Element): number => {
  const size = Number.parseFloat(getComputedStyle(element).fontSize);
  if (!(element instanceof SVGGraphicsElement)) return size;
  return size * (element.getScreenCTM()?.a ?? 1);
};

const smallTexts = (pieces: readonly Piece[]): string[] => {
  const parents = new Set(pieces.map(({ node }) => node.parentElement));
  return [...parents].flatMap((element) =>
    element && sizeOf(element) < SMALLEST_TEXT - 0.1
      ? [`text of ${sizeOf(element).toFixed(1)} px: ${element.textContent?.slice(0, 40)}`]
      : [],
  );
};

/** An amount that runs out of its own column would run into the next one with a longer number. */
const wideAmounts = (): string[] =>
  [...document.querySelectorAll('.amount-drawn, .amount-small')].filter(isDrawn).flatMap((amount) => {
    const column = amount.closest('p, a, td')?.getBoundingClientRect();
    const box = amount.getBoundingClientRect();
    return column && box.right > column.right + TOUCH ? [`amount wider than its column: ${amount.textContent}`] : [];
  });

/** The cord of the panel has a column of its own, whichever way the price goes. */
const strayCords = (): string[] =>
  [...document.querySelectorAll('.hang-cord')].flatMap((sheet) => {
    const column = sheet.getBoundingClientRect();
    const cord = sheet.querySelector('.cord-thread')?.getBoundingClientRect();
    return cord && (cord.left < column.left || cord.right > column.right) ? ['the cord leaves its column'] : [];
  });

const sideways = (): string[] => {
  const { scrollWidth, clientWidth } = document.documentElement;
  return scrollWidth > clientWidth ? [`the page is ${scrollWidth} px wide in a window of ${clientWidth}`] : [];
};

export const findProblems = (): string[] => {
  const { pieces, cut } = seenTexts();
  return [
    ...new Set([...sideways(), ...cut, ...wideAmounts(), ...strayCords(), ...overlaps(pieces), ...smallTexts(pieces)]),
  ];
};
