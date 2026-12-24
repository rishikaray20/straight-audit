// When to say: this is far enough. The largest button on the page is what a shopper would press next.
import type { Control, Observation, Stage } from '@straight-audit/core';

const LEADS: readonly Control['kind'][] = ['pay', 'next', 'accept'];
const areaOf = ({ rect: { w, h } }: Control) => w * h;

/** In a bag "Place order" usually leads to the address. "Pay" never does. */
const BEFORE_ADDRESS: readonly Stage[] = ['product', 'cart'];
const SAYS_PAY = /\bpay\b|\bpayment\b|\u092d\u0941\u0917\u0924\u093e\u0928/i;

export const isAtPay = ({ stage, controls }: Observation): boolean => {
  const main = controls
    .filter((control) => LEADS.includes(control.kind) && areaOf(control) > 0)
    .reduce<Control | null>((most, control) => (most && areaOf(most) >= areaOf(control) ? most : control), null);
  return main?.kind === 'pay' && (!BEFORE_ADDRESS.includes(stage) || SAYS_PAY.test(main.text));
};
