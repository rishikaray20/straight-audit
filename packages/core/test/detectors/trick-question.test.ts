import { describe, expect, test } from 'vitest';
import { control, dialog, look, purchaseWith, told } from './helpers.ts';

const box = (text: string) =>
  told(look('trick-question', purchaseWith({ address: { controls: [control('o3.c1', 'checkbox', text)] } })));
const pair = (question: string, accept: string, decline: string) =>
  look(
    'trick-question',
    purchaseWith({
      cart: {
        dialogs: [dialog('o2.d1', 'offer', question, { controls: ['o2.c1', 'o2.c2'] })],
        controls: [control('o2.c1', 'accept', accept), control('o2.c2', 'decline', decline)],
      },
    }),
  );

describe('a box that is hard to answer', () => {
  test.each([
    ['refusing', 'Tick this box if you do not want to receive offers'],
    ['refusing', 'Don\u2019t send me messages'],
    ['refusing', 'Opt out of e-mails'],
    ['refusing', 'Mujhe offers nahi chahiye'],
    ['refusing', 'मुझे संदेश मत भेजें'],
    ['refusing', 'Do not uncheck this if you do not want offers'],
    ['agreeing', 'Uncheck this box if you would not like updates'],
    ['agreeing', 'I don\u2019t want to go without cover'],
    ['agreeing', 'Nahi chahiye to tick mat karein'],
    ['agreeing', 'Agar email na chahiye to yahan tick na lagayein'],
    ['agreeing', 'अगर संदेश न चाहिए तो इसे न चुनें'],
  ])('ticking it means %s: %s', (meaning, text) => {
    expect(box(text)).toEqual([`needs-eyes: \u201c${text}\u201d is hard to answer. Ticking it means ${meaning}.`]);
  });
  test.each([
    'I agree to the terms',
    'Send me offers by email',
    'Do not ring the bell',
    'Parcel guard ko na dein',
    'घंटी न बजाएं',
    'My billing address is not the same',
    'Add a gift box without a card',
    'No, thank you',
    'Not only offers but also tips by email',
    'No cost EMI',
    'Add a yoga mat',
    'I understand that this offer cannot be combined',
    'मैं शर्तों से सहमत हूँ',
  ])('is not: %s', (text) => {
    expect(box(text)).toEqual([]);
  });
});

describe('answers that do not fit their question', () => {
  test('are shown together with it', () => {
    const findings = pair('Leaving so soon? Do you want to cancel your order?', 'Cancel', 'Keep it');
    expect(told(findings)).toEqual([
      'needs-eyes: The question is \u201cDo you want to cancel your order?\u201d. The answers are \u201cCancel\u201d and \u201cKeep it\u201d.',
    ]);
    expect(findings[0]?.records).toEqual(['o2.d1', 'o2.c1', 'o2.c2']);
  });
  test.each([
    ['Do you want to cancel?', 'Continue', 'Cancel'],
    ['Don\u2019t you want to protect your order?', 'Yes', 'No'],
    ['Would you like the cover?', 'Yes, don\u2019t add it', 'No'],
    ['Would you like the cover?', 'OK', 'No, add it'],
    ['Would you like the cover?', 'OK', 'Yes, later'],
    ['Would you like the cover?', 'No, go on with it', 'Skip'],
    ['Kya aap order radd karna chahte hain?', 'Aage badhein', 'Radd'],
    ['क्या आप ऑर्डर रद्द करना चाहते हैं?', 'हाँ', 'रद्द करें'],
  ])('%s %s / %s', (question, accept, decline) => {
    expect(pair(question, accept, decline)).toHaveLength(1);
  });
  test.each([
    ['Would you like the cover?', 'Yes, add it', 'No thanks'],
    ['Do you want to cancel your membership?', 'Yes, cancel', 'No, keep it'],
    ['Continue without the cover?', 'Continue', 'Go back'],
    ['Are you sure you don\u2019t want the cover?', 'I am sure', 'Go back'],
    ['Get our app', 'Cancel', 'No, add it'],
  ])('is not: %s %s / %s', (question, accept, decline) => {
    expect(pair(question, accept, decline)).toEqual([]);
  });
  test('a question with one answer has no pair to compare', () => {
    const cart = {
      dialogs: [dialog('o2.d1', 'offer', 'Cancel?', { controls: ['o2.c1'] })],
      controls: [control('o2.c1', 'accept', 'Cancel')],
    };
    expect(look('trick-question', purchaseWith({ cart }))).toEqual([]);
  });
});
