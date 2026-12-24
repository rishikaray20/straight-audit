// Form fields, tick boxes and pickers.
import { isTicked } from '../bill.ts';
import { price, rich } from '../money.ts';
import type { AnyAsk, AskSet, Box, Picker, Place, Shop } from '../shop.ts';
import { type El, h, type Nested } from '../tree.ts';
import type { Scene } from '../visit.ts';

const wrapped = (shop: Shop, label: string, id: string, control: (extra: Record<string, string>) => El): El => {
  if (shop.look.fields === 'wrap')
    return h('div', { class: 'field' }, h('label', null, h('span', null, label), control({})));
  if (shop.look.fields === 'placeholder') return h('div', { class: 'field' }, control({ placeholder: label }));
  return h('div', { class: 'field' }, h('label', { for: id }, label), control({ id }));
};

export const field = (shop: Shop, ask: AnyAsk, extra: Record<string, string> = {}): El => {
  const id = `f-${ask.name}`;
  if (ask.input === 'select') {
    const options = ['', ...ask.options].map((option) => h('option', { value: option }, option));
    const select = h('select', { id, name: ask.name, required: ask.needed }, options);
    return h('div', { class: 'field' }, h('label', { for: id }, ask.label), select);
  }
  return wrapped(shop, ask.label, id, (attrs) =>
    h('input', { type: ask.input, name: ask.name, required: ask.needed, ...attrs, ...extra }),
  );
};

export const boxLabel = (shop: Shop, box: Box): Nested[] => [
  ...rich(shop.look.bagPrice, box.label),
  box.amount !== undefined && [' ', price(shop.look.bagPrice, box.amount)],
];

export const boxTree = (scene: Scene, box: Box): El =>
  box.draw?.(scene, box) ??
  h(
    'label',
    { class: 'option' },
    h('input', {
      type: 'checkbox',
      name: box.name,
      checked: isTicked(scene, box),
      required: box.needed,
      'data-refresh': box.amount !== undefined,
    }),
    ' ',
    h('span', null, boxLabel(scene.shop, box)),
  );

export const choiceLabel = (shop: Shop, { label, amount }: { label: string; amount: number }): Nested[] => [
  label,
  amount > 0 && [' ', price(shop.look.bagPrice, amount)],
];

const radioSet = ({ shop, visit }: Scene, picker: Picker): El =>
  h(
    'fieldset',
    { class: 'picker' },
    h('legend', null, picker.title),
    picker.choices.map((choice) =>
      h(
        'label',
        { class: 'option' },
        h('input', {
          type: 'radio',
          name: picker.name,
          value: choice.value,
          checked: choice.value === (visit.picks[picker.name] ?? picker.starts),
          required: picker.needed,
          'data-refresh': true,
        }),
        ' ',
        h('span', null, choiceLabel(shop, choice)),
      ),
    ),
  );

export const askSetTree = (shop: Shop, { list }: AskSet): El =>
  h(
    'div',
    { class: 'fields' },
    list.map((ask) => field(shop, ask)),
  );

export const pickerTree = (scene: Scene, picker: Picker): El => picker.draw?.(scene, picker) ?? radioSet(scene, picker);

/** The product page stays under an open drawer, so its options need a name of their own. */
export const optionsSlot = (place: Place) => (place === 'product' ? 'product-options' : 'options');

export const options = (scene: Scene): El => {
  const here = <T extends { at: Place; by: { how: string } }>(items: readonly T[]) =>
    items.filter(({ at, by }) => at === scene.place && by.how === 'page');
  return h(
    'div',
    { id: optionsSlot(scene.place), class: 'options' },
    here(scene.shop.boxes).map((box) => boxTree(scene, box)),
    here(scene.shop.pickers).map((picker) => pickerTree(scene, picker)),
  );
};
