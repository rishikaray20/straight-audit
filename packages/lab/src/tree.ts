// One description of a piece of page, so the server can write it as HTML and a script can build it.

type AttrValue = string | number | boolean | undefined;
type Attrs = Readonly<Record<string, AttrValue>>;
export interface El {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly kids: readonly Tree[];
}
export type Tree = El | string;
export type Nested = Tree | false | undefined | null | readonly Nested[];

const flat = (kids: readonly Nested[]): Tree[] =>
  kids.flatMap((kid): Tree[] => {
    if (kid === false || kid === undefined || kid === null) return [];
    if (typeof kid === 'string') return [kid];
    return 'tag' in kid ? [kid] : flat(kid);
  });

const written = ([name, value]: [string, AttrValue]): [string, string][] => {
  if (value === undefined || value === false) return [];
  return [[name, value === true ? '' : String(value)]];
};

export const h = (tag: string, attrs: Attrs | null, ...kids: Nested[]): El => ({
  tag,
  attrs: Object.fromEntries(Object.entries(attrs ?? {}).flatMap(written)),
  kids: flat(kids),
});

const ENTITIES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
export const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (mark) => ENTITIES[mark] ?? mark);

const VOID = new Set(['input', 'img', 'br', 'hr', 'meta', 'link']);
// A line break is added only where white space does not show, so names and prices read the same.
const BLOCK = new Set(
  'address article aside body dd div dl dt fieldset footer form h1 h2 h3 head header html legend li link main meta nav ol option p script section select table tbody td tfoot th title tr ul'.split(
    ' ',
  ),
);

export const toHtml = (tree: Tree): string => {
  if (typeof tree === 'string') return escapeHtml(tree);
  const attrs = Object.entries(tree.attrs).map(([name, value]) =>
    value === '' && name !== 'value' ? ` ${name}` : ` ${name}="${escapeHtml(value)}"`,
  );
  const open = `<${tree.tag}${attrs.join('')}>`;
  const end = BLOCK.has(tree.tag) ? '\n' : '';
  return VOID.has(tree.tag) ? open + end : `${open}${tree.kids.map(toHtml).join('')}</${tree.tag}>${end}`;
};

/** The text of a tree as a reader hears it, which is also the name of the control it labels. */
export const textOf = (tree: Tree): string => rawText(tree).replace(/\s+/g, ' ').trim();
const rawText = (tree: Tree): string => (typeof tree === 'string' ? tree : tree.kids.map(rawText).join(''));
