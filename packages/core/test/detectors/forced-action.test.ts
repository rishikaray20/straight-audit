import { describe, expect, test } from 'vitest';
import type { Control, Observation } from '../../src/index.ts';
import { rupees } from '../fixtures/index.ts';
import { action, control, dialog, field, look, purchaseWith, told } from './helpers.ts';

type Dialog = Observation['dialogs'][number];
const find = (address: Parameters<typeof purchaseWith>[0]) => told(look('forced-action', purchaseWith(address)));
const wall = (
  asks: Dialog['asks'],
  text: string,
  input: Partial<Dialog> = {},
  controls = [control('o3.c1', 'accept', 'Continue')],
) =>
  find({
    address: { dialogs: [dialog('o3.d1', asks, text, { controls: controls.map(({ id }) => id), ...input })], controls },
  });
const cannotPass = (ask: string) => [`needs-eyes: This step cannot be passed without ${ask}.`];

describe('a dialog with no way out', () => {
  test.each([
    ['signup', 'Create an account to go on', 'an account'],
    ['app', 'Open this in our app', 'installing an app'],
    ['notifications', 'Turn on alerts', 'turning on notifications'],
    ['login', 'Log in', 'signing in'],
    ['upsell', 'Add a scarf to your order', 'buying something else'],
    ['offer', 'Enter your email for 10% off', 'joining a mailing list'],
  ] as const)('%s', (asks, text, ask) => {
    expect(wall(asks, text)).toEqual(cannotPass(ask));
  });
  test.each([
    ['it can be closed', wall('app', 'Get the app', {}, [control('o3.c1', 'close', '\u00d7')])],
    ['it can be refused', wall('signup', 'Join us', {}, [control('o3.c1', 'decline', 'No thanks')])],
    ['there is a guest way', wall('signup', 'Join us', {}, [control('o3.c1', 'other', 'Continue as guest')])],
    ['the page can still be used', wall('app', 'Get the app', { blocking: false })],
    ['it is a cookie choice or a size chart', wall('cookies', 'We use cookies')],
    ['it is an offer that asks for nothing', wall('offer', '10% off today')],
  ])('is not reported when %s', (_name, sentences) => {
    expect(sentences).toEqual([]);
  });
  test('is not reported when its buttons were not read, or it was closed after all', () => {
    const dialogs = [dialog('o3.d1', 'app', 'Get the app')];
    expect(find({ address: { dialogs, ran: ['dialogs'] } })).toEqual([]);
    for (const said of ['Get the app', 'ask app'])
      expect(find({ address: { dialogs }, payment: { actions: [action('o4.a1', 'dismiss', '', said)] } })).toEqual([]);
    expect(find({ address: { dialogs }, payment: { actions: [action('o4.a1', 'dismiss', '')] } })).toEqual([]);
    expect(
      find({ address: { dialogs }, payment: { actions: [action('o4.a1', 'dismiss', 'Size chart')] } }),
    ).toHaveLength(1);
  });
});

describe('a password on the way to payment', () => {
  const page = (label: string, required = true, controls = [control('o3.c1', 'next', 'Continue')]) =>
    find({ address: { fields: [field('o3.f1', 'password', label, required)], controls } });
  test('is an account by another name', () => {
    expect(page('Create a password')).toEqual(cannotPass('an account'));
    expect(page('Password')).toEqual(cannotPass('signing in'));
  });
  test('is fine when it is optional or a guest can go on', () => {
    expect(page('Password', false)).toEqual([]);
    expect(page('Password', true, [control('o3.c1', 'link', 'Checkout as guest')])).toEqual([]);
  });
});

describe('a step that only an account leads past', () => {
  const page = (buttons: readonly (readonly [Control['kind'], string])[], required = true) =>
    find({
      address: {
        stage: 'other',
        fields: [field('o3.f1', 'email', 'Your e-mail', required)],
        controls: buttons.map(([kind, text], index) => control(`o3.c${index + 1}`, kind, text)),
      },
    });
  test('is reported, whether it makes one or asks for one', () => {
    expect(page([['accept', 'Register']])).toEqual(cannotPass('an account'));
    expect(page([['other', 'Make my account']])).toEqual(cannotPass('an account'));
    expect(page([['next', 'Log in']])).toEqual(cannotPass('signing in'));
    expect(page([['other', 'खाता बनाएं']])).toEqual(cannotPass('an account'));
  });
  test.each<[string, [Control['kind'], string][]]>([
    [
      'a guest can go on',
      [
        ['accept', 'Register'],
        ['link', 'Carry on as a guest'],
      ],
    ],
    [
      'another button leads on',
      [
        ['next', 'Log in'],
        ['next', 'Continue to payment'],
      ],
    ],
    ['a phone number is proved', [['next', 'Send code']]],
  ])('is fine when %s', (_name, buttons) => {
    expect(page(buttons)).toEqual([]);
  });
  test('is not known when nothing has to be filled in', () => {
    expect(page([['accept', 'Register']], false)).toEqual([]);
  });
});

describe('a choice that has to be made and always costs money', () => {
  const choose = (
    options: readonly (readonly [string, number])[],
    required = true,
    stage: Observation['stage'] = 'cart',
  ) =>
    find({
      address: {
        stage,
        fields: [field('o3.f1', 'other', options.map(([text]) => text).join(' / '), required)],
        controls: options.map(([text, amount], index) =>
          control(`o3.c${index + 1}`, 'radio', text, { group: 'g1', ...(amount > 0 && { amount: rupees(amount) }) }),
        ),
      },
    });
  const ribbons = [
    ['Silk ribbon', 40],
    ['Jute ribbon', 25],
  ] as const;
  test('is something else to buy', () => {
    expect(choose(ribbons)).toEqual(cannotPass('buying something else'));
  });
  test('is fine when one is free, when none is needed, for delivery, and on the product page', () => {
    expect(choose([...ribbons, ['No ribbon', 0]])).toEqual([]);
    expect(choose(ribbons, false)).toEqual([]);
    expect(
      choose([
        ['Standard delivery', 40],
        ['Same-day courier', 90],
      ]),
    ).toEqual([]);
    expect(choose(ribbons, true, 'product')).toEqual([]);
  });
});

describe('a field that an order does not need', () => {
  const page = (...fields: Observation['fields']) => find({ address: { fields } });
  test.each([
    ['birthday', 'Date of birth'],
    ['government-id', 'Aadhaar number'],
    ['other', 'Allow access to your contacts'],
    ['other', 'Gender'],
    ['other', 'जन्म तिथि'],
    ['phone', 'Phone number of a relative'],
    ['name', 'दोस्त का नाम'],
    ['other', 'I agree to receive promotional messages'],
  ] as const)('%s: %s', (asks, label) => {
    expect(page(field('o3.f1', asks, label))).toEqual([
      `needs-eyes: ${label} is required. An order does not usually need it.`,
    ]);
  });
  test.each([
    ['name', 'Full name', true],
    ['phone', 'Contact number', true],
    ['otp', 'Phone code', true],
    ['birthday', 'Birthday, for a gift', false],
    ['other', 'Landmark', true],
    ['other', 'I agree to the terms of sale', true],
    ['phone', 'Number of a friend, to share the gift', false],
  ] as const)('is not %s: %s', (asks, label, required) => {
    expect(page(field('o3.f1', asks, label, required))).toEqual([]);
  });
});
