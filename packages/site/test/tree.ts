// Draws a view without a browser: calls each function component and keeps the elements, so a test can
// read their words and press their buttons. Anything that needs layout is tested in a real browser.
import { type ComponentChildren, Fragment, isValidElement } from 'preact';

export interface Drawn {
  readonly type: string;
  readonly props: Readonly<Record<string, unknown>>;
  readonly children: readonly (Drawn | string)[];
}
type Draw = (props: Record<string, unknown>) => ComponentChildren;

export const draw = (node: ComponentChildren): (Drawn | string)[] => {
  if (Array.isArray(node)) return node.flatMap(draw);
  if (typeof node === 'string' || typeof node === 'number') return [String(node)];
  if (!isValidElement(node)) return [];
  const { type } = node;
  const props = node.props as Record<string, unknown>;
  const children = props.children as ComponentChildren;
  if (type === Fragment) return draw(children);
  if (typeof type === 'function') return draw((type as unknown as Draw)(props));
  return [{ type: String(type), props, children: draw(children) }];
};

export const textOf = (nodes: readonly (Drawn | string)[]): string =>
  nodes
    .map((node) => (typeof node === 'string' ? node : textOf(node.children)))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

export const findAll = (nodes: readonly (Drawn | string)[], wanted: (node: Drawn) => boolean): Drawn[] =>
  nodes.flatMap((node) =>
    typeof node === 'string' ? [] : [...(wanted(node) ? [node] : []), ...findAll(node.children, wanted)],
  );

export const byClass = (nodes: readonly (Drawn | string)[], name: string) =>
  findAll(nodes, ({ props }) =>
    String(props.class ?? '')
      .split(' ')
      .includes(name),
  );

export const press = (nodes: readonly (Drawn | string)[], label: string) => {
  const button = findAll(nodes, ({ type, props, children }) => {
    const name = props['aria-label'] ?? textOf(children);
    return (type === 'button' || props.role === 'switch') && name === label;
  })[0];
  if (!button) throw new Error(`there is no button called ${label}`);
  (button.props.onClick as (event: unknown) => void)({ currentTarget: { querySelector: () => null } });
};
