import { describe, expect, test } from 'vitest';
import type { Observation } from '../../src/index.ts';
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

describe('a field that an order does not need', () => {
  const page = (...fields: Observation['fields']) => find({ address: { fields } });
  test.each([
    ['birthday', 'Date of birth'],
    ['government-id', 'Aadhaar number'],
    ['other', 'Allow access to your contacts'],
    ['other', 'Gender'],
    ['other', 'जन्म तिथि'],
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
  ] as const)('is not %s: %s', (asks, label, required) => {
    expect(page(field('o3.f1', asks, label, required))).toEqual([]);
  });
});
