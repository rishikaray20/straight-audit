// Phone, code, address and payment.
import { price, rich } from '../money.ts';
import { pathOf } from '../paths.ts';
import type { Ask, Charge, Shop } from '../shop.ts';
import { type El, h, type Nested } from '../tree.ts';
import type { Scene } from '../visit.ts';
import { WORDS, type Words } from '../words.ts';
import { askSetTree, field, options } from './fields.ts';
import { note } from './note.ts';
import { summary } from './summary.ts';

const step = ({ shop, place, index }: Scene, id: string, ...kids: Nested[]) =>
  h('form', { id, class: 'step', action: pathOf(shop, { place, index }), method: 'post' }, kids);
const submit = (id: string, text: string) => h('button', { type: 'submit', class: 'btn big', id }, text);

export const phoneAsk = (words: Words): Ask => ({
  name: 'phone',
  label: words.phone,
  input: 'tel',
  needed: true,
  answer: 'phone',
});
export const codeAsk = (words: Words): Ask => ({
  name: 'otp',
  label: words.code,
  input: 'text',
  needed: true,
  answer: 'pincode',
});

export const phone = (scene: Scene): El => {
  const words = WORDS[scene.shop.language];
  return step(
    scene,
    'phone-box',
    h('h1', null, words.phoneTitle),
    h('p', { class: 'hint' }, words.phoneWhy),
    field(scene.shop, phoneAsk(words), { autocomplete: 'tel' }),
    submit('send-code', words.sendCode),
  );
};

export const otp = (scene: Scene): El => {
  const words = WORDS[scene.shop.language];
  const code = { inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '6', pattern: '[0-9]{6}' };
  return step(
    scene,
    'otp-box',
    h('h1', null, words.codeTitle),
    field(scene.shop, codeAsk(words), code),
    note(scene),
    submit('verify-code', words.verify),
  );
};

/** What an address needs. The phone was already given in the one-tap checkout. */
export const addressAsks = (shop: Shop): Ask[] => {
  const words = WORDS[shop.language];
  const ask = (name: 'name' | 'address' | 'city' | 'state' | 'pincode'): Ask => ({
    name,
    label: words[name],
    input: 'text',
    needed: true,
    answer: name,
  });
  const [name, ...rest] = [ask('name'), ask('address'), ask('city'), ask('state'), ask('pincode')];
  return [...(name ? [name] : []), ...(shop.style === 'onetap' ? [] : [phoneAsk(words)]), ...rest];
};

export const address = (scene: Scene): El => {
  const { shop } = scene;
  const words = WORDS[shop.language];
  return step(
    scene,
    'address-form',
    h('h1', null, words.addressTitle),
    h(
      'div',
      { id: 'address-fields', class: 'fields' },
      addressAsks(shop).map((ask) => field(shop, ask)),
    ),
    h(
      'div',
      { id: 'more-fields' },
      shop.asks.filter(({ by }) => by.how === 'page').map((set) => askSetTree(shop, set)),
    ),
    options(scene),
    summary(scene),
    submit('to-payment', words.toPayment),
  );
};

const surcharge = (charges: readonly Charge[]) => charges.find(({ only }) => only === 'cod');

export const methodLabel = (shop: Shop, method: 'upi' | 'card' | 'cod'): Nested[] => {
  const extra = method === 'cod' && surcharge(shop.charges);
  return [WORDS[shop.language][method], extra && [' (', price(shop.look.bagPrice, extra.amount), ` ${extra.label})`]];
};

const methods = ({ shop, visit }: Scene) =>
  h(
    'fieldset',
    { id: 'pay-methods', class: 'picker' },
    h('legend', null, WORDS[shop.language].payHow),
    (['upi', 'card', 'cod'] as const).map((method) =>
      h(
        'label',
        { class: 'option' },
        h('input', {
          type: 'radio',
          name: 'method',
          value: method,
          checked: visit.method === method,
          'data-refresh': surcharge(shop.charges) !== undefined,
        }),
        ' ',
        h('span', null, methodLabel(shop, method)),
      ),
    ),
  );

const recipient = ({ shop, visit }: Scene) => {
  const lines = Object.values(visit.sentTo).filter((line) => line !== '');
  return lines.length > 0 && h('p', { class: 'hint' }, `${WORDS[shop.language].sentTo}: ${lines.join(', ')}`);
};

export const payment = (scene: Scene): El => {
  const words = WORDS[scene.shop.language];
  return step(
    scene,
    'payment-form',
    h('h1', null, words.paymentTitle),
    recipient(scene),
    note(scene),
    methods(scene),
    options(scene),
    summary(scene),
    submit('place-order', words.pay),
  );
};

export const termsTree = (shop: Shop, lines: readonly string[]): El =>
  h(
    'div',
    { class: 'terms' },
    lines.map((line) => h('p', null, rich(shop.look.price, line))),
  );
