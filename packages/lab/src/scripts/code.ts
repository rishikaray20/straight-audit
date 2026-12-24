// Writes the small scripts a shop collects over the years. Each adds one thing to the page in its own way.
import type { Placement } from '../shop.ts';
import { type El, type Tree, toHtml } from '../tree.ts';

const text = (value: string) => JSON.stringify(value);

/** Plain createElement calls that build one tree, and the name of the variable that holds it. */
const elements = (tree: El): { lines: string[]; name: string } => {
  const lines: string[] = [];
  const build = (node: El): string => {
    const name = `${node.tag}${lines.length || ''}`;
    lines.push(`var ${name} = document.createElement(${text(node.tag)});`);
    for (const [key, value] of Object.entries(node.attrs)) {
      lines.push(
        key === 'class' ? `${name}.className = ${text(value)};` : `${name}.setAttribute(${text(key)}, ${text(value)});`,
      );
    }
    const [only] = node.kids;
    if (node.kids.length === 1 && typeof only === 'string') lines.push(`${name}.textContent = ${text(only)};`);
    else if (node.kids.length > 0) lines.push(`${name}.append(${node.kids.map(kid).join(', ')});`);
    return name;
  };
  const kid = (node: Tree) => (typeof node === 'string' ? text(node) : build(node));
  return { name: build(tree), lines };
};

const virtual = (node: Tree): string => {
  if (typeof node === 'string') return text(node);
  const attrs = Object.keys(node.attrs).length > 0 ? JSON.stringify(node.attrs) : 'null';
  return `h(${[text(node.tag), attrs, ...node.kids.map(virtual)].join(', ')})`;
};

const byHtml = (tree: El) => [
  `place.insertAdjacentHTML('beforeend', ${text(toHtml(tree).trim())});`,
  'added = place.lastElementChild;',
];
const HOW: Readonly<Record<Exclude<Placement['how'], 'page'>, (tree: El) => string[]>> = {
  append: (tree) => {
    const { lines, name } = elements(tree);
    return [...lines, `place.append(${name});`, `added = ${name};`];
  },
  insertAdjacentHTML: byHtml,
  // Tags from other companies are often old, and old ones write HTML.
  'late-tag': byHtml,
  innerHTML: (tree) => [
    `added = document.createElement(${text(tree.tag)});`,
    ...Object.entries(tree.attrs).map(([key, value]) => `added.setAttribute(${text(key)}, ${text(value)});`),
    `added.innerHTML = ${text(tree.kids.map(toHtml).join('').trim())};`,
    'place.append(added);',
  ],
  vdom: (tree) => ['var h = Kapas.h;', `added = Kapas.render(${virtual(tree)}, place);`],
};

/** Statements that put a tree inside the element with this id and leave it in `added`. */
export const insertion = (how: Placement['how'], into: string, tree: El): string[] =>
  how === 'page' ? [] : [`place = document.getElementById(${text(into)});`, ...HOW[how](tree)];

const indent = (lines: readonly string[], depth: number) => lines.map((line) => `${'  '.repeat(depth)}${line}`);

export interface Job {
  /** Ids of the screens on which it runs, such as `pay-methods`. */
  readonly screens: readonly string[];
  readonly statements: readonly string[];
}

/** A script that runs once for each time one of its screens is drawn. */
export const widget = (jobs: readonly Job[]): string => {
  const cases = jobs.flatMap(({ screens, statements }) => [
    `if (${text(screens.join(' '))}.split(' ').indexOf(screen) >= 0) {`,
    ...indent(statements, 1),
    '}',
  ]);
  return `(function () {
  var added, place;
  function draw() {
    var screen = Kapas.screen();
    if (added && added.isConnected) return;
${indent(cases, 2).join('\n')}
  }
  document.addEventListener('shop:view', draw);
  document.addEventListener('shop:bill', draw);
  draw();
})();
`;
};
