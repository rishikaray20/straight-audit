// Draws the four small pictures in docs/START_HERE.md. Run by hand; the results are committed.
import { mkdirSync, writeFileSync } from 'node:fs';

const PAGE = '#f7e6a0';
const INK = '#3a1a1c';
const CORD = '#fbf6ea';
const EDGE = '#8a6a3a';
const CLOTH = '#8f1322';
const FONT = 'font-family="Anek Latin, system-ui, sans-serif"';

const cord = (path) =>
  `<path d="${path}" fill="none" stroke="${EDGE}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>` +
  `<path d="${path}" fill="none" stroke="${CORD}" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/>`;
const words = (x, y, text, size = 17, weight = 500, fill = INK, anchor = 'start') =>
  `<text x="${x}" y="${y}" ${FONT} font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${text}</text>`;
// The same knot the product draws: a trefoil, painted from the back to the front so its strands cross.
const trefoil = (x, y, size = 19, turn = 0.6) => {
  const at = (step) => {
    const t = (step / 96) * Math.PI * 2;
    const a = Math.sin(t) + 2 * Math.sin(2 * t);
    const b = Math.cos(t) - 2 * Math.cos(2 * t);
    const across = a * Math.cos(turn) - b * Math.sin(turn);
    const down = a * Math.sin(turn) + b * Math.cos(turn);
    return { x: x + (across * size) / 3, y: y + (down * size * 0.86) / 3, depth: -Math.sin(3 * t) };
  };
  const pieces = Array.from({ length: 24 }, (_, piece) => Array.from({ length: 5 }, (_, step) => at(piece * 4 + step)));
  return pieces.sort((left, right) => left[2].depth - right[2].depth);
};
const knot = (x, y) =>
  trefoil(x, y)
    .map((piece) => `M${piece.map((point) => `${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join('L')}`)
    .map(
      (d) =>
        `<path d="${d}" fill="none" stroke="${EDGE}" stroke-width="9.5"/><path d="${d}" fill="none" stroke="${CORD}" stroke-width="6" stroke-linecap="round"/>`,
    )
    .join('');
const svg = (title, height, background, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 ${height}" role="img" aria-label="${title}"><title>${title}</title>` +
  `<rect width="640" height="${height}" fill="${background}"/>${body}</svg>\n`;

const STEPS = [
  [90, 'Product', '\u20b91,299'],
  [240, 'Bag', '\u20b91,398'],
  [390, 'Address', '\u20b91,398'],
  [540, 'Payment', '\u20b91,427'],
];
const journey = svg(
  'A thread that climbs at the bag and again at payment',
  190,
  CLOTH,
  cord('M20 118H214L240 92H514L540 70H620') +
    knot(228, 104) +
    knot(528, 80) +
    STEPS.map(
      ([x, name, price]) =>
        words(x, 150, name, 17, 700, CORD, 'middle') + words(x, 174, price, 17, 500, CORD, 'middle'),
    ).join(''),
);

const ROWS = [
  ['Block print kurta', '1,299', 500],
  ['Fabric care cover', '99', 500],
  ['Platform fee', '29', 500],
  ['Total on the page', '1,427', 800],
  ['Left over', '0', 800],
];
const ledger = svg(
  'A bill whose rows add up to the total with nothing left over',
  212,
  PAGE,
  `${ROWS.map(
    ([label, amount, weight], index) =>
      words(150, 44 + index * 34, label, 18, weight) + words(490, 44 + index * 34, amount, 18, weight, INK, 'end'),
  ).join('')}<path d="M150 122H490" stroke="${INK}" stroke-width="2"/>`,
);

const evidence = svg(
  'Four records tied in a row, each holding the mark of the one before, ending in a seal',
  150,
  PAGE,
  cord('M40 62H600') +
    [90, 220, 350, 480]
      .map(
        (x, index) =>
          `<rect x="${x - 34}" y="34" width="68" height="56" fill="${CORD}" stroke="${INK}" stroke-width="2"/>${words(x, 69, String(index + 1), 22, 800, INK, 'middle')}`,
      )
      .join('') +
    knot(584, 60) +
    words(90, 122, 'first record', 17, 500, INK, 'middle') +
    words(584, 122, 'seal', 17, 700, INK, 'middle'),
);

const MARKS = [
  ['Found', (x) => cord(`M${x - 50} 56H${x + 50}`) + knot(x, 52)],
  [
    'Needs your eyes',
    (x) => cord(`M${x - 50} 66H${x - 10}C${x + 20} 66 ${x + 20} 28 ${x} 28S${x - 20} 66 ${x + 10} 66H${x + 50}`),
  ],
  ['Straight', (x) => cord(`M${x - 50} 56H${x + 50}`)],
  [
    'Loose end',
    (x) =>
      cord(`M${x - 50} 56H${x + 12}`) +
      cord(`M${x + 12} 56L${x + 48} 40`) +
      cord(`M${x + 12} 56L${x + 52} 57`) +
      cord(`M${x + 12} 56L${x + 48} 74`),
  ],
];
const verdict = svg(
  'A knot, an open loop, a straight run and a frayed end',
  130,
  PAGE,
  MARKS.map(
    ([name, draw], index) => draw(90 + index * 153) + words(90 + index * 153, 110, name, 17, 700, INK, 'middle'),
  ).join(''),
);

mkdirSync('docs/pictures', { recursive: true });
for (const [name, picture] of Object.entries({ journey, ledger, evidence, verdict }))
  writeFileSync(`docs/pictures/${name}.svg`, picture);
