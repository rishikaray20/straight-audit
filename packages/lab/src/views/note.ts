// Countdowns and claims: the strip of words that presses a shopper, honestly or not.
import { clockBoxes, clockText, endOf } from '../clock.ts';
import type { Claim, Countdown, Place } from '../shop.ts';
import { type El, h } from '../tree.ts';
import type { Scene } from '../visit.ts';

const SLOTS: Partial<Record<Place, string>> = { product: 'offer-strip', bag: 'bag-note', otp: 'code-note' };
export const noteSlot = (place: Place) => SLOTS[place] ?? 'pay-note';

const UNITS = ['Hrs', 'Min', 'Sec'];
const face = (clock: Countdown['clock'], left: number, attrs: Record<string, string>) =>
  clock === 'boxes'
    ? h(
        'span',
        { class: 'clock boxes', ...attrs },
        clockBoxes(left).flatMap((digits, index) => [h('b', null, digits), h('i', null, ` ${UNITS[index]} `)]),
      )
    : h('span', { class: 'clock', ...attrs }, clockText(clock, left));

export const countdownTree = (scene: Scene, countdown: Countdown): El => {
  const end = endOf(scene, countdown);
  const left = end === null ? countdown.lasts : end - scene.now;
  const { zero } = countdown;
  if (left <= 0 && 'text' in zero) return h('p', { class: 'strip' }, zero.text);
  const attrs = { id: `${countdown.at}-clock`, ...(end !== null && { 'data-ends': String(end) }) };
  return h('p', { class: 'strip' }, h('span', null, countdown.text), ' ', face(countdown.clock, left, attrs));
};

export const claimTree = ({ text }: Claim): El => h('p', { class: 'strip soft' }, text);

export const note = (scene: Scene): El =>
  h(
    'div',
    { id: noteSlot(scene.place) },
    scene.shop.countdowns
      .filter(({ at, by }) => at === scene.place && by.how === 'page')
      .map((countdown) => countdownTree(scene, countdown)),
    scene.place === 'product' && scene.shop.claims.filter(({ by }) => by.how === 'page').map(claimTree),
  );
