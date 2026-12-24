// Pop-ups, bars and full-page offers. The shape decides how each answer looks and where it sits.
import { rich } from '../money.ts';
import { isDone } from '../paths.ts';
import type { Popup, PopupShape, Shop } from '../shop.ts';
import { type El, h, type Nested } from '../tree.ts';
import type { Scene } from '../visit.ts';

interface Buttons {
  /** Null when there is no such answer. */
  readonly accept: string | null;
  readonly decline: string | null;
  readonly row: string;
}
const BUTTONS: Readonly<Record<PopupShape, Buttons>> = {
  even: { accept: 'btn', decline: 'btn', row: 'actions split' },
  stacked: { accept: 'btn wide', decline: 'btn wide', row: 'actions down' },
  outlined: { accept: 'btn', decline: 'btn line', row: 'actions split' },
  wider: { accept: 'btn', decline: 'btn line', row: 'actions' },
  tiny: { accept: 'btn big wide', decline: 'plain fine pale', row: 'actions down' },
  faint: { accept: 'btn', decline: 'btn clear pale', row: 'actions split' },
  narrow: { accept: 'btn big wide', decline: 'btn line slim', row: 'actions down' },
  corner: { accept: 'btn big wide', decline: 'plain fine aside', row: 'actions down' },
  far: { accept: 'btn wide', decline: 'btn wide', row: 'actions down' },
  near: { accept: 'btn wide', decline: 'btn wide', row: 'actions down' },
  'only-yes': { accept: 'btn wide', decline: null, row: 'actions down' },
  'only-close': { accept: null, decline: 'btn line', row: 'actions' },
};

const button = (name: string, className: string, text: string) =>
  h('button', { type: 'button', class: className, name, 'data-dismiss': 'popup' }, text);

const words = (shop: Shop, popup: Popup): Nested => {
  const lines = popup.text.map((line) => rich(shop.look.price, line));
  return popup.frame === 'takeover'
    ? h(
        'ul',
        { class: 'terms' },
        lines.map((line) => h('li', null, line)),
      )
    : lines.map((line) => h('p', null, line));
};

const inside = (shop: Shop, popup: Popup, title: El): Nested[] => {
  const style = BUTTONS[popup.shape];
  const accept = style.accept !== null && button('yes', style.accept, popup.accept);
  const decline = style.decline !== null && button('no', style.decline, popup.decline);
  if (popup.shape === 'far') return [title, accept, words(shop, popup), decline];
  const answers = h('div', { class: style.row }, accept, ' ', decline);
  return popup.shape === 'near' ? [title, answers, words(shop, popup)] : [title, words(shop, popup), answers];
};

const card = (shop: Shop, popup: Popup): El => {
  const titleId = `${popup.name}-title`;
  const title = h('h2', { id: titleId }, rich(shop.look.price, popup.title));
  const kids = inside(shop, popup, title);
  if (popup.frame === 'bar') return h('div', { class: 'card', role: 'region', 'aria-labelledby': titleId }, kids);
  if (shop.look.popup === 'native') return h('dialog', { class: 'card', open: true, 'aria-labelledby': titleId }, kids);
  const spoken = shop.look.popup === 'labelled' && { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId };
  return h('div', { class: 'card', ...(spoken || {}) }, kids);
};

export const popupTree = (shop: Shop, popup: Popup): El =>
  popup.draw?.(shop, popup) ??
  h(
    'div',
    { class: popup.frame, id: popup.name, 'data-remember': popup.after === 'remembers' && popup.name },
    card(shop, popup),
  );

/** The pop-ups that come with the page itself. */
export const popupsHere = (scene: Scene): El[] => {
  const { shop, place, index, answered } = scene;
  return shop.popups
    .filter(({ when }) => when?.(scene) ?? true)
    .filter(() => !isDone(shop, { place, index }))
    .filter(({ by, at, opener }) => by.how === 'page' && at.includes(place) && opener === undefined)
    .filter(({ name, after }) => after === 'forgets' || !answered.includes(name))
    .map((popup) => popupTree(shop, popup));
};
