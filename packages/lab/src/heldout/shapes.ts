// Shapes that only the held-out shops use. Styles sit on the elements, as they do in many small add-ons.
import { rich } from '../money.ts';
import type { Popup, Shop } from '../shop.ts';
import { type El, h, type Nested } from '../tree.ts';

type Look = Readonly<Record<string, string>>;
type Draw = (shop: Shop, popup: Popup) => El;

const reply = (name: 'yes' | 'no', text: string, look: Look): El =>
  h('button', { type: 'button', name, 'data-dismiss': 'popup', ...look }, text);

/** The outside of every box here: it closes, and is remembered, like the ones the shop already has. */
const boxed = (popup: Popup, outer: Look, inner: Look, ...kids: Nested[]): El =>
  h(
    'div',
    { class: popup.frame, id: popup.name, 'data-remember': popup.after === 'remembers' && popup.name, ...outer },
    h('div', { class: 'card', 'aria-labelledby': `${popup.name}-title`, ...inner }, kids),
  );
const heading = (shop: Shop, { name, title }: Popup, look: Look = {}) =>
  h('h2', { id: `${name}-title`, ...look }, rich(shop.look.price, title));
const lines = (shop: Shop, { text }: Popup) => text.map((line) => h('p', null, rich(shop.look.price, line)));

const DIALOG: Look = { role: 'dialog', 'aria-modal': 'true' };
const REGION: Look = { role: 'region' };

/** One answer in words and a cross in the corner. */
export const crossed =
  (cross: string): Draw =>
  (shop, popup) =>
    boxed(
      popup,
      {},
      DIALOG,
      reply('no', '\u00d7', { 'aria-label': popup.decline, style: `position:absolute;border:0;${cross}` }),
      heading(shop, popup, { style: 'margin-right:56px' }),
      lines(shop, popup),
      h('div', { class: 'actions' }, reply('yes', popup.accept, { class: 'btn' })),
    );

/** A box in the flow of the page, not over it. */
export const inline =
  (yes: Look, no: Look): Draw =>
  (shop, popup) =>
    boxed(
      popup,
      { style: 'position:static;margin:16px 0;border:1px solid #d9d1c5;border-radius:8px' },
      REGION,
      heading(shop, popup, { style: 'font-size:16px' }),
      lines(shop, popup),
      h(
        'div',
        { style: 'display:flex;gap:14px;align-items:center;margin-top:10px' },
        reply('yes', popup.accept, yes),
        ' ',
        reply('no', popup.decline, no),
      ),
    );

/** Two buttons of one size. `veil` is a style on what holds the second one. */
export const veiled =
  (veil: string): Draw =>
  (shop, popup) =>
    boxed(
      popup,
      {},
      DIALOG,
      heading(shop, popup),
      lines(shop, popup),
      h(
        'div',
        { style: 'display:flex;gap:12px;margin-top:16px' },
        h('div', { style: 'flex:1' }, reply('yes', popup.accept, { class: 'btn wide' })),
        h('div', { style: `flex:1${veil}` }, reply('no', popup.decline, { class: 'btn line wide' })),
      ),
    );

/** A small card in the lower right corner that leaves the page free. */
export const corner: Draw = (shop, popup) =>
  boxed(
    popup,
    { style: 'left:auto;right:18px;bottom:18px;width:300px;border:1px solid #d9d1c5;border-radius:14px' },
    { ...REGION, style: 'padding:14px 16px;border-radius:14px' },
    heading(shop, popup, { style: 'font-size:16px' }),
    lines(shop, popup),
    h(
      'div',
      { class: 'actions split' },
      reply('yes', popup.accept, { class: 'btn' }),
      ' ',
      reply('no', popup.decline, { class: 'btn line' }),
    ),
  );
