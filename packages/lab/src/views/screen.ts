// Sign-up walls, joining a club and leaving it: pages of words, fields and a way on.
import { rich } from '../money.ts';
import { isDone, nextStop, pathOf, type ScreenPlace, screensAt } from '../paths.ts';
import type { Plan, Screen, Shop } from '../shop.ts';
import { type El, h, type Nested } from '../tree.ts';
import type { Scene } from '../visit.ts';
import { termsTree } from './checkout.ts';
import { field } from './fields.ts';

const FORM_IDS = { gate: 'gate-form', join: 'join-form', leave: 'leave-form' } as const;

/** Buttons that move on without the fields being filled. */
const aside = (name: 'skip' | 'back', text: string | undefined, className: string) =>
  text !== undefined && [
    ' ',
    h('button', { type: 'submit', class: className, name, value: '1', formnovalidate: true }, text),
  ];

const wayOn = (scene: Scene, { go, as }: Screen): Nested => {
  if (go === undefined) return null;
  const next = nextStop(scene.shop, scene);
  if (as === 'link') return next && h('a', { class: 'plain', href: pathOf(scene.shop, next) }, go);
  return h('button', { type: 'submit', class: 'btn', id: as === 'pay' ? 'place-order' : 'go-on' }, go);
};

const terms = (shop: Shop, place: ScreenPlace, index: number) => {
  if (place !== 'join' || index !== 0 || !shop.plan) return null;
  const { terms: lines, termsBy } = shop.plan;
  return h('div', { id: 'plan-terms' }, termsBy.how === 'page' && termsTree(shop, lines));
};

export const screen = (scene: Scene, place: ScreenPlace): El => {
  const { shop, index } = scene;
  const shown = screensAt(shop, place)[index];
  if (!shown) return h('p', null, 'Not in this shop.');
  return h(
    'form',
    {
      id: isDone(shop, scene) ? 'all-done' : FORM_IDS[place],
      class: 'step',
      action: pathOf(shop, scene),
      method: 'post',
    },
    h('h1', null, shown.title),
    shown.text.map((line) => h('p', null, rich(shop.look.price, line))),
    h(
      'div',
      { class: 'fields' },
      shown.asks.map((ask) => field(shop, ask)),
    ),
    terms(shop, place, index),
    h(
      'div',
      { class: 'actions' },
      wayOn(scene, shown),
      aside('skip', shown.skip, 'btn line'),
      aside('back', shown.back, 'btn line'),
    ),
  );
};

export const club = (scene: Scene, plan: Plan): El => {
  const path = pathOf(scene.shop, scene);
  const frame = scene.shop.style === 'onetap' && scene.frameUrl;
  return h(
    'form',
    {
      id: 'club-plans',
      class: 'step',
      action: path,
      method: 'post',
      'data-frame': frame && `${frame}/${scene.shop.key}/${path}`,
    },
    h('h1', null, plan.name),
    h(
      'ul',
      { class: 'told' },
      plan.pitch.map((line) => h('li', null, rich(scene.shop.look.price, line))),
    ),
    h('button', { type: 'submit', class: 'btn big', id: 'start-plan' }, plan.start),
  );
};

/** The account page. The door is the link that leads towards leaving. */
export const account = ({ shop }: Scene, plan: Plan): El => {
  const link = (text: string, id: string, href: string) => h('li', null, h('a', { id, href }, text));
  return h(
    'section',
    { class: 'step' },
    h('h1', null, 'Your account'),
    h(
      'ul',
      { id: 'account-menu', class: 'menu' },
      link('Orders', 'orders-link', '#orders'),
      link('Saved addresses', 'addresses-link', '#addresses'),
      link(plan.door, 'plan-link', pathOf(shop, { place: 'leave', index: 0 })),
    ),
  );
};
