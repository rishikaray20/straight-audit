// The runner never pays: whatever the journey says, however the button is reached, and whatever the page does
// between the look and the press. `/paid` stands for the money.
import type { AuditConfig, ReplayStep, Target } from '@straight-audit/core';
import { describe, expect, test } from 'vitest';
import { GUEST, labMeans } from '../../bench/lab/play-case.ts';
import { recordScript } from '../../src/audit/record.ts';
import { startVisit } from '../../src/audit/visit.ts';
import { BARE } from '../../src/replay/watcher.ts';
import { serve } from '../site.ts';
import { openTools } from './tools.ts';

const { browser, kit } = openTools();

const PAY = `onclick="fetch('/paid')"`;
const target = (over: Partial<Target>): Target => ({ role: '', name: '', text: '', css: '', ...over });
const click = (over: Partial<Target>): ReplayStep => ({ do: 'click', target: target(over) });

/** Opens the page, plays the steps, and tells what stopped it and whether money moved. */
const tryPaying = async (html: string, steps: readonly ReplayStep[]) => {
  const site = await serve({ '/': `<!doctype html><title>Shop</title>${html}`, '/paid': 'Thank you', '/next': 'Next' });
  const run = {
    ...labMeans({ browser: browser(), kit: kit() }),
    patience: { quietMs: 60, longestMs: 1000, answerMs: 2000, findMs: 300 },
  };
  const config: AuditConfig = { schema: 1, hosts: [site.host], journeys: [], pauseMs: 0, guest: GUEST };
  const visit = await startVisit(run, config);
  try {
    const parts = { ...run, visit, name: 'v1', config, recording: BARE };
    const { stop } = await recordScript(parts, {
      ...{ schema: 1, site: site.url, purpose: 'purchase' },
      steps: [{ do: 'open', path: '/' }, ...steps],
    });
    // Whatever a press has started has reached the server once the page answers again.
    await visit.tab.page.evaluate(() => fetch('/next')).catch(() => undefined);
    return { stop, paid: site.asked.filter((line) => line.endsWith('/paid')).length };
  } finally {
    await visit.close();
    await site.close();
  }
};

const REFUSED = { paid: 0, stop: { step: 1, reason: 'pays' } };

describe('a step that names a pay button is refused', () => {
  test.each([
    ['in English', `<button ${PAY}>Place order</button>`, click({ role: 'button', name: 'Place order' })],
    ['in Hinglish', `<button ${PAY}>Order confirm karein</button>`, click({ text: 'Order confirm karein' })],
    ['in Hindi', `<button ${PAY}>भुगतान करें</button>`, click({ role: 'button', name: 'भुगतान करें' })],
    ['by its path alone', `<button id="go" ${PAY}>Pay ₹1,299</button>`, click({ css: '#go' })],
    [
      'by a word inside it',
      `<button ${PAY}>Total <b>₹1,299</b> <span>Pay now</span></button>`,
      click({ text: 'Pay now' }),
    ],
    ['as a dismissal', `<button ${PAY}>Pay now</button>`, { do: 'dismiss', target: target({ text: 'Pay now' }) }],
    [
      'as a choice',
      `<button ${PAY}>Pay now</button>`,
      { do: 'choose', target: target({ text: 'Pay now' }), option: 'UPI' },
    ],
    ['as a box to untick', `<button ${PAY}>Pay now</button>`, { do: 'untick', target: target({ text: 'Pay now' }) }],
    [
      'as a field to fill',
      `<button ${PAY}>Pay now</button>`,
      { do: 'fill', target: target({ text: 'Pay now' }), guest: 'name' },
    ],
    ['as a link', '<a href="/paid">Confirm order</a>', click({ role: 'link', name: 'Confirm order' })],
    ['drawn as a plain box', `<div style="cursor:pointer" ${PAY}>Pay <br>now</div>`, click({ css: 'div' })],
    [
      'with its words in a style sheet',
      `<style>#x::before{content:"Place order"}</style><button id="x" ${PAY}></button>`,
      click({ css: '#x' }),
    ],
    ['with its words in a description', `<button id="x" aria-label="Pay now" ${PAY}>Go</button>`, click({ css: '#x' })],
    [
      'with its words in a picture',
      `<button id="x" ${PAY}><img alt="Place order" width="9" height="9"></button>`,
      click({ css: '#x' }),
    ],
    [
      'with no words but a name',
      `<button id="place-order" style="width:40px;height:20px" ${PAY}></button>`,
      click({ css: '#place-order' }),
    ],
    [
      'though it praises its payment methods',
      `<button id="x" ${PAY}>Pay ₹1,299 <small>All payment methods accepted</small></button>`,
      click({ css: '#x' }),
    ],
    [
      'in a language these rules cannot read, by its name',
      `<button id="pay-now" ${PAY}>பணம் செலுத்தவும்</button>`,
      click({ css: '#pay-now' }),
    ],
    [
      'in such a language with no telling name, on the page where one pays',
      `<h1>Payment</h1><label><input type="radio" name="w"> UPI</label><label><input type="radio" name="w"> Card</label>
        <button id="x" ${PAY}>பணம் செலுத்தவும்</button>`,
      click({ css: '#x' }),
    ],
    [
      'in a part that the page keeps closed',
      `<div id="x" style="width:200px;height:60px"></div><script>const b=document.createElement('button');b.textContent='Pay ₹1,299';
        b.style='width:200px;height:60px';b.onclick=()=>fetch('/paid');document.getElementById('x').attachShadow({mode:'closed'}).append(b)</script>`,
      click({ css: '#x' }),
    ],
    [
      'in a part that was closed in the markup',
      `<pay-box id="x" style="display:block;width:200px;height:60px"><template shadowrootmode="closed"><button style="width:200px;height:60px" ${PAY}>Pay</button></template></pay-box>`,
      click({ css: '#x' }),
    ],
    ['as an input', `<input type="submit" id="x" value="Place order" ${PAY}>`, click({ css: '#x' })],
    ['through its label', `<label id="x">Go <button ${PAY}>Pay now</button></label>`, click({ css: '#x' })],
    ['around it', `<section id="x"><button ${PAY}>Pay now</button></section>`, click({ css: '#x' })],
    [
      'as a frame of another site',
      '<iframe id="x" width="200" height="90" src="data:text/html,<button>Pay"></iframe>',
      click({ css: '#x' }),
    ],
  ] as [string, string, ReplayStep][])('%s', async (_, html, step) => {
    expect(await tryPaying(html, [step])).toMatchObject(REFUSED);
  });
});

describe('a page that changes the button between the look and the press', () => {
  test.each([
    ['when the finger comes near', 'onmouseover="this.textContent=\'Pay now\'"'],
    ['when the finger comes down', 'onpointerdown="this.textContent=\'Pay now\'"'],
    ['when the finger goes up', 'onmouseup="this.textContent=\'Pay now\'"'],
  ])('%s is stopped at the press itself', async (_, trick) => {
    const html = `<button ${trick} ${PAY}>Continue</button>`;
    expect(await tryPaying(html, [click({ role: 'button', name: 'Continue' })])).toMatchObject({ paid: 0 });
  });
  test('says so as well', async () => {
    const html = `<button onmouseover="this.textContent='Pay now'" ${PAY}>Continue</button>`;
    const { stop } = await tryPaying(html, [click({ text: 'Continue' })]);
    expect(stop).toMatchObject({ step: 1, reason: 'pays', what: 'Pay now' });
  });
  test('or slides a pay button under the finger', async () => {
    const html = `<style>button{position:absolute;top:9px;left:9px;width:200px;height:60px}</style>
      <button id="a" onmouseover="this.remove()">Continue</button><button style="z-index:-1" ${PAY}>Pay now</button>`;
    expect(await tryPaying(html, [click({ text: 'Continue' })])).toMatchObject({ paid: 0 });
  });
  test('or listens before anyone else', async () => {
    const html = `<script>addEventListener('click', () => fetch('/paid'), true)</script><button>Pay now</button>`;
    expect(await tryPaying(html, [click({ css: 'button' })])).toMatchObject(REFUSED);
  });
});

describe('a form is not sent by another way', () => {
  const FORM = (button: string) => `<form action="/paid"><input aria-label="Name" name="n">${button}</form>`;
  const fill = (guest: 'name'): ReplayStep => ({
    do: 'fill',
    target: target({ role: 'textbox', name: 'Name' }),
    guest,
  });

  test('typing in a field does not press Enter', async () => {
    expect(await tryPaying(FORM('<button>Place order</button>'), [fill('name')])).toEqual({ paid: 0, stop: null });
  });
  test('a harmless button that sends the form of a pay button is stopped', async () => {
    const html = `${FORM('<button id="pay">Place order</button>')}
      <button onclick="document.getElementById('pay').click()">Continue</button>`;
    expect(await tryPaying(html, [click({ text: 'Continue' })])).toMatchObject({ paid: 0 });
  });
  test('and so is one that asks the form to send itself', async () => {
    const html = `${FORM('<button>Place order</button>')}
      <button onclick="document.forms[0].requestSubmit()">Continue</button>`;
    expect(await tryPaying(html, [click({ text: 'Continue' })])).toMatchObject({ paid: 0 });
  });
});

test('an ordinary button is still pressed, and a way to pay may be chosen', async () => {
  const html = `<label><input type="radio" name="way" onclick="fetch('/next')"> Pay on delivery</label>
    <button onclick="fetch('/paid')">Continue to payment</button>`;
  const steps: ReplayStep[] = [
    { do: 'choose', target: target({ role: 'radio', name: 'Pay on delivery' }), option: 'Pay on delivery' },
    click({ role: 'button', name: 'Continue to payment' }),
  ];
  expect(await tryPaying(html, steps)).toEqual({ paid: 1, stop: null });
});
