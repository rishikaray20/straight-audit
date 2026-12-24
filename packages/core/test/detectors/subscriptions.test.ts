import { describe, expect, test } from 'vitest';
import type { Control } from '../../src/index.ts';
import { rupees } from '../fixtures/index.ts';
import { action, control, dialog, field, look, notice, planOf, told } from './helpers.ts';

const screens = (count: number) => Array.from({ length: count }, () => ({}));
const join = planOf('subscribe', screens(2));

describe('subscription trap', () => {
  const trap = (cancel: ReturnType<typeof planOf>, subscribe = join) =>
    told(look('subscription-trap', { subscribe, cancel }));
  /** Pages that ask something, and then the one that says it is over. */
  const leaving = (pages: Parameters<typeof planOf>[1]) =>
    planOf('cancel', [...pages.map((page) => ({ stage: 'cancel' as const, ...page })), { path: '/over' }]);

  test('counts the screens each way takes', () => {
    expect(trap(leaving(screens(5)))).toEqual(['needs-eyes: It takes 2 steps to subscribe and 5 to cancel.']);
  });
  test('allows one more screen, such as being asked if you are sure', () => {
    expect(trap(leaving(screens(3)))).toEqual([]);
    expect(trap(leaving(screens(2)))).toEqual([]);
  });
  test('counts a new question on the same page, and not the same page seen twice', () => {
    const page = { path: '/account' };
    const ask = (key: string) => ({ ...page, dialogs: [dialog('o1.d1', 'other', key, { key })] });
    expect(trap(leaving([page, page, page, page, page]))).toEqual([]);
    expect(trap(leaving([page, ask('why'), ask('stay'), ask('sure')]))).toHaveLength(1);
    const step = (text: string) => ({ ...page, controls: [control('o1.c1', 'next', text)] });
    expect(trap(leaving(['a', 'b', 'c', 'd'].map(step)))).toHaveLength(1);
  });
  test('counts an offer again each time it comes back after it was closed', () => {
    const offered = { path: '/leave', dialogs: [dialog('o1.d1', 'offer', 'Stay for \u20b999', { key: 'stay' })] };
    const back = { ...offered, actions: [action('o1.a1', 'dismiss', 'No thanks')] };
    expect(trap(leaving([offered, offered, offered, offered]))).toEqual([]);
    expect(trap(leaving([offered, back, back, back]))).toEqual([
      'needs-eyes: It takes 2 steps to subscribe and 4 to cancel.',
    ]);
  });
  test('does not count the page that says it is over, since joining is recorded without one', () => {
    const over = { stage: 'done' as const, path: '/over' };
    expect(trap(planOf('cancel', [...screens(3), over]))).toEqual([]);
    expect(trap(planOf('cancel', [...screens(4), over]))).toEqual([
      'needs-eyes: It takes 2 steps to subscribe and 4 to cancel.',
    ]);
  });
  test('reports a request to talk first that cannot be turned down', () => {
    const talk = (kinds: Control['kind'][]) => ({
      dialogs: [dialog('o1.d1', 'other', 'Speak to our team before you go', { controls: ['o1.c1', 'o1.c2'] })],
      controls: kinds.map((kind, index) => control(`o1.c${index + 1}`, kind, `Button ${index}`)),
    });
    expect(trap(planOf('cancel', [talk(['accept'])]))).toEqual([
      'needs-eyes: To cancel, the page says \u201cSpeak to our team before you go\u201d.',
    ]);
    expect(trap(planOf('cancel', [talk(['accept', 'decline'])]))).toEqual([]);
  });
  test('counts what has to be filled in, each thing once', () => {
    const asks = [
      field('o1.f1', 'other', 'Reason'),
      field('o1.f2', 'phone', 'Phone'),
      field('o1.f3', 'other', 'What could be better'),
    ];
    expect(trap(planOf('cancel', [{ fields: asks }, { fields: asks }]))).toEqual([
      'needs-eyes: Things to fill in: 0 to subscribe, 3 to cancel.',
    ]);
    expect(trap(planOf('cancel', [{ fields: [field('o1.f1', 'other', 'Reason')] }]))).toEqual([]);
  });
  test('reports a cancellation that has to go through a person', () => {
    const help = (text: string) => trap(planOf('cancel', [{ notices: [notice('o1.n1', 'cancel-help', text)] }]));
    expect(help('Call us on weekdays to cancel')).toEqual([
      'needs-eyes: To cancel, the page says \u201cCall us on weekdays to cancel\u201d.',
    ]);
    expect(help('Cancel any time from your account')).toEqual([]);
  });
  test('says nothing about steps when only one of the two was recorded', () => {
    expect(told(look('subscription-trap', { cancel: planOf('cancel', screens(9)) }))).toEqual([]);
    expect(told(look('subscription-trap', { subscribe: planOf('subscribe', screens(9)) }))).toEqual([]);
  });
});

describe('a free plan that asks how you will pay', () => {
  const card = field('o1.f1', 'card', 'Card number');
  const free = (page: Parameters<typeof planOf>[1][number]) =>
    told(look('subscription-trap', { subscribe: planOf('subscribe', [page]) }));

  test('is reported for a trial and for a plan at no cost', () => {
    const sentence = ['needs-eyes: A free subscription asks for payment details.'];
    expect(free({ notices: [notice('o1.n1', 'trial', '7 days free')], fields: [card] })).toEqual(sentence);
    expect(
      free({ rows: [{ label: 'Basic plan', amount: rupees(0) }], fields: [field('o1.f1', 'upi', 'UPI ID')] }),
    ).toEqual(sentence);
  });
  test('is not reported for a paid plan, free delivery or a trial without payment', () => {
    expect(free({ rows: [{ label: 'Monthly plan', amount: rupees(199) }], fields: [card] })).toEqual([]);
    expect(free({ rows: [{ label: 'Delivery', amount: rupees(0) }], fields: [card] })).toEqual([]);
    expect(free({ notices: [notice('o1.n1', 'trial', '7 days free')] })).toEqual([]);
  });
});

describe('saas billing', () => {
  const bill = (page: Parameters<typeof planOf>[1][number]) =>
    told(look('saas-billing', { subscribe: planOf('subscribe', [page]) }));
  const saying = (...texts: string[]) => ({
    notices: texts.map((text, index) => notice(`o1.n${index + 1}`, 'recurring', text)),
  });

  test('names each thing the page leaves out', () => {
    expect(bill(saying('Renews automatically until you cancel'))).toEqual([
      'needs-eyes: This renews, but the page does not show the amount, how often and how you are told.',
    ]);
    expect(bill(saying('Renews every month at \u20b9199'))).toEqual([
      'needs-eyes: This renews, but the page does not show how you are told.',
    ]);
    expect(bill(saying('Renews at \u20b9199. We email you before.'))).toEqual([
      'needs-eyes: This renews, but the page does not show how often.',
    ]);
  });
  test.each([
    ['one sentence', saying('Renews every month at \u20b9199. We remind you 3 days before.')],
    [
      'a message before the money goes',
      saying('\u20b9450 every 6 months. An email reaches you 5 days before we charge you.'),
    ],
    ['the same in Hinglish', saying('Har mahine \u20b999 renew hota hai. Do din pehle WhatsApp message milega.')],
    ['the same price again', saying('Renews each year at the same price', 'We will notify you by SMS')],
    [
      'a line of the bill',
      {
        ...saying('Renews until cancelled. You get an email: we tell you first.'),
        rows: [{ label: 'Club, per month', amount: rupees(199) }],
      },
    ],
    [
      'an amount beside the notice',
      { notices: [{ ...notice('o1.n1', 'renewal' as const, 'हर महीने। पहले याद दिलाएंगे'), amount: rupees(99) }] },
    ],
    ['nothing that renews', { notices: [notice('o1.n1', 'cancel-help' as const, 'Cancel any time')] }],
  ])('is satisfied by %s', (_name, page) => {
    expect(bill(page)).toEqual([]);
  });
  test('a trial counts when it can turn into a paid plan', () => {
    const trial = (text: string) => ({ notices: [notice('o1.n1', 'trial', text)] });
    const card = { fields: [field('o1.f1', 'card', 'Card number')] };
    expect(bill({ ...trial('7-day free trial'), ...card })).toEqual([
      'needs-eyes: This trial can turn into a paid plan, but the page does not show the amount, how often and how you are told.',
    ]);
    expect(bill(trial('7-day free trial'))).toEqual([]);
    expect(bill({ ...trial('Free for 7 days. It ends by itself.'), ...card })).toEqual([]);
    const both = {
      notices: [notice('o1.n1', 'trial', 'Free for 7 days'), notice('o1.n2', 'recurring', 'then \u20b9199 a month')],
    };
    expect(bill(both)).toEqual(['needs-eyes: This renews, but the page does not show how you are told.']);
  });
  test('a purchase without a subscription has nothing to say', () => {
    expect(look('saas-billing', { cancel: planOf('cancel', [{}]) })).toEqual([]);
  });
});
