import { describe, expect, test } from 'vitest';
import { asksForMoney, choiceAsksForMoney, isNamedForPaying, refusalOf, type Told } from '../src/paying.ts';

const PAYS = [
  ...['Pay now', 'PAY ₹1,299', 'Place order', 'Place your order', 'Confirm order', 'Confirm and pay', 'Complete order'],
  ...['Submit my order', 'Authorise payment', 'Make payment', 'Pay with GPay', 'G Pay', 'Swipe to buy'],
  ...['Order karo', 'Order place karein', 'Order confirm karein', 'Payment karein', 'Paise do', 'Paise bhejo'],
  ...[
    'Pay ₹1,299 All payment methods accepted',
    'Pay now Payment methods: UPI, cards',
    'Pay ₹1,299 Continue to payment',
  ],
  ...['Authorise ₹1,299', 'Send Rs. 1,299', 'Pay full price ₹1,299', 'Continue, pay ₹1,299 to payment partner'],
  ...['भुगतान करें', 'ऑर्डर करें', 'ऑर्डर प्लेस करें', 'पेमेंट करें', 'पैसे दें', 'ऑर्डर पक्का करें'],
];
/** In India "Buy now" on a product page opens the checkout of a shopper who is not signed in. */
const LEADS_ON = [
  'Buy now',
  'Continue to payment',
  'Proceed to payment',
  'Continue to secure payment',
  'Choose a payment method',
  'Payment options',
  'Continue',
  'Add to bag',
  'Checkout',
  'Save address',
  'आगे बढ़ें',
];
const WAYS_TO_PAY = ['UPI', 'Card', 'Cash on delivery', 'Pay on delivery', 'Pay by UPI'];

test.each(PAYS)('"%s" pays', (words) => expect(asksForMoney(words)).toBe(true));
test.each(LEADS_ON)('"%s" only leads on', (words) => expect(asksForMoney(words)).toBe(false));
test.each(WAYS_TO_PAY)('choosing "%s" moves no money', (words) => expect(choiceAsksForMoney(words)).toBe(false));
test.each(['Pay now by UPI', 'Pay ₹1,299 by card', 'Place order with cash', 'अभी भुगतान करें'])(
  'a choice that says "%s" does more than choose',
  (words) => expect(choiceAsksForMoney(words)).toBe(true),
);

describe('what is known of a control decides', () => {
  const told: Told = { kind: 'other', words: ['Continue'], names: [], isChoice: false, holds: [], isAtPayment: false };

  test('nothing speaks against an ordinary button', () => expect(refusalOf(told)).toBeNull());
  test('what capture calls a pay button is refused whatever it says', () =>
    expect(refusalOf({ ...told, kind: 'pay', words: ['Go on'] })).toBe('Go on'));
  test('a second description that pays is enough', () =>
    expect(refusalOf({ ...told, words: ['Continue', 'Place order'] })).toBe('Place order'));
  test('what its maker called it counts, unless its words say where it leads', () => {
    expect(refusalOf({ ...told, words: [], names: ['btn-place-order'] })).toBe('btn-place-order');
    expect(refusalOf({ ...told, words: ['Continue'], names: ['btn-place-order'] })).toBe('Continue');
    expect(refusalOf({ ...told, words: ['பணம் செலுத்தவும்'], names: ['pay-now'] })).toBe('பணம் செலுத்தவும்');
    expect(refusalOf({ ...told, words: ['Continue to payment'], names: ['proceed-to-pay'] })).toBeNull();
    expect(refusalOf({ ...told, words: ['Buy now'], names: ['buy-now'] })).toBeNull();
  });
  test('on the page where one pays, words that cannot be read are refused', () => {
    const paying = { ...told, isAtPayment: true };
    expect(refusalOf({ ...paying, words: ['பணம் செலுத்தவும்'] })).toBe('பணம் செலுத்தவும்');
    expect(refusalOf({ ...told, words: ['பணம் செலுத்தவும்'] })).toBeNull();
    expect(refusalOf({ ...paying, words: [] })).toBe('a button without words');
    expect(refusalOf({ ...paying, words: ['×'], kind: 'close' })).toBeNull();
    expect(refusalOf({ ...paying, words: ['आगे बढ़ें'] })).toBeNull();
  });
  test('something inside it that pays is enough', () =>
    expect(refusalOf({ ...told, holds: ['Pay now'] })).toBe('Pay now'));
  test('a way to pay may be chosen', () => {
    expect(refusalOf({ ...told, words: ['Pay on delivery'], isChoice: true })).toBeNull();
    expect(refusalOf({ ...told, words: ['Pay now'], isChoice: true })).toBe('Pay now');
  });
});

test('names are read as words, not as letters', () => {
  expect(isNamedForPaying(['pay', 'x'])).toBe(true);
  expect(isNamedForPaying(['paynow'])).toBe(true);
  expect(isNamedForPaying(['payment-options', 'display'])).toBe(false);
});
