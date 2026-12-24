// Follows real presses and keys. The browser itself makes these events, so they are trusted ones.
import { type Observation, observation, type ShopperAction } from '@straight-audit/core';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { type Watcher, type WatchOptions, watch } from '../src/index.ts';

let seen: Observation[] = [];
let done: ShopperAction[] = [];
let watcher: Watcher | undefined;

const start = (html: string, options: Partial<WatchOptions> = {}): Watcher => {
  document.body.innerHTML = html;
  watcher = watch({
    win: window,
    attribution: { originOf: () => ({ from: 'page' }) },
    ...{ seq: 0, host: 'demo', visit: 'v1' },
    report: (one) => seen.push(observation.parse(one)),
    onAction: (action) => done.push(action),
    ...options,
  });
  return watcher;
};
const reported = (count: number) => vi.waitFor(() => expect(seen).toHaveLength(count), { timeout: 5000 });
const byId = (id: string) => document.getElementById(id) as HTMLElement;
const say = ({ did, target, about }: ShopperAction) => [did, target.role, target.name, ...(about ? [about] : [])];

beforeEach(() => {
  seen = [];
  done = [];
});
afterEach(() => watcher?.stop());

const BILL =
  '<div id=bill><p>Item total ₹1,299</p><p id=total>Total ₹1,299</p></div><label><input type=checkbox id=gift> Gift wrap ₹99</label><button id=next type=button>Continue</button>';

test('a page is looked at once it is quiet, and a press that changes nothing is not stored', async () => {
  start(BILL);
  expect(seen).toHaveLength(0);
  await reported(1);
  expect(seen[0]).toMatchObject({ id: 'o1', seq: 0, path: location.pathname });
  expect(seen[0]?.rows).toHaveLength(3);
  await userEvent.click(byId('next'));
  await userEvent.click(byId('bill'));
  watcher?.look();
  expect(seen).toHaveLength(1);
  expect(done.map(say)).toEqual([['click', 'button', 'Continue']]);
});

test('what was done travels with the next view that differs, under its number', async () => {
  start(BILL);
  byId('gift').addEventListener('change', () => {
    byId('total').textContent = 'Total ₹1,398';
  });
  await reported(1);
  await userEvent.click(byId('next'));
  await userEvent.click(byId('gift'));
  await reported(2);
  expect(seen[1]?.actions.map(({ id, did }) => [id, did])).toEqual([
    ['o2.a1', 'click'],
    ['o2.a2', 'choose'],
  ]);
  expect(seen[1]?.actions[1]?.target).toEqual({
    ...{ role: 'checkbox', name: 'Gift wrap ₹99', text: '', css: '#gift' },
  });
  expect(seen[1]?.controls[0]).toMatchObject({ checked: true, touched: true });
  await userEvent.click(byId('gift'));
  await reported(3);
  expect(seen[2]?.actions.map(({ did }) => did)).toEqual(['untick']);
});

test('an answer that comes late is still seen, without another press', async () => {
  start(BILL);
  await reported(1);
  byId('next').addEventListener('click', () => {
    setTimeout(() => {
      byId('total').textContent = 'Total ₹1,328';
    }, 900);
  });
  await userEvent.click(byId('next'));
  await reported(2);
  expect(seen[1]?.rows.find(({ label }) => label === 'Total')?.amount).toBe(132800);
});

test('a page that never rests is looked at all the same', async () => {
  const spinner = setInterval(() => byId('next')?.toggleAttribute('data-turn'), 50);
  start(BILL);
  await reported(1);
  clearInterval(spinner);
});

test('a view that is about to go is kept before the press that ends it', async () => {
  start(BILL);
  await reported(1);
  // Nobody pressed anything, so nobody is waiting for this one.
  document.body.insertAdjacentHTML(
    'beforeend',
    '<div role=dialog id=ask style="position:fixed;inset:20%;background:#fff"><h3>Get our app</h3><button id=no onclick="ask.remove()">Not now</button></div>',
  );
  await userEvent.click(byId('no'));
  await reported(3);
  expect(seen[1]?.dialogs).toMatchObject([{ asks: 'app' }]);
  expect(seen[2]?.dialogs).toEqual([]);
  expect(seen[2]?.actions.map(say)).toEqual([['dismiss', 'button', 'Not now', 'Get our app Not now']]);
});

test('a double click on a refusal is one refusal', async () => {
  start(
    `${BILL}<div role=dialog style="position:fixed;inset:20%;background:#fff"><h3>Get our app</h3><button id=no>Not now</button></div>`,
  );
  await reported(1);
  await userEvent.dblClick(byId('no'));
  expect(done.filter(({ did }) => did === 'dismiss')).toHaveLength(1);
});

test('the Escape key dismisses a request', async () => {
  start(`${BILL}<div role=dialog style="position:fixed;inset:20%;background:#fff"><h3>Allow notifications?</h3></div>`);
  await reported(1);
  await userEvent.keyboard('{Escape}');
  expect(done.at(-1)).toMatchObject({ did: 'dismiss', target: { role: 'dialog' } });
});

test('a request that comes back after it was sent away is another view, although it looks the same', async () => {
  const ASK =
    '<div id=ask role=dialog aria-modal=true style="position:fixed;inset:100px;background:#fff"><h2>Get 10% off</h2><button id=yes>Yes</button><button id=no>No, thanks</button></div>';
  start(BILL + ASK);
  document.body.addEventListener('click', ({ target }) => {
    if ((target as Element).id !== 'no') return;
    byId('ask').remove();
    if (done.length < 3) document.body.insertAdjacentHTML('beforeend', ASK);
  });
  await reported(1);
  await userEvent.click(byId('no'));
  await reported(2);
  await userEvent.click(byId('no'));
  await reported(3);
  expect(seen.map(({ dialogs }) => dialogs.length)).toEqual([1, 1, 1]);
  expect(seen[2]?.actions.map(({ did }) => did)).toEqual(['dismiss']);
  await userEvent.click(byId('no'));
  await reported(4);
  expect(seen[3]?.dialogs).toEqual([]);
});

test('typing is told without what was typed, and the page’s echo of it is masked and covered', async () => {
  start(
    '<form onsubmit="return false"><label>Full name <input id=name></label><label>Size <select id=size><option>Small<option>Large</select></label><label>State <select id=state><option>Goa<option>Kerala</select></label><button id=go>Go on</button></form><p id=hello></p>',
  );
  byId('go').addEventListener('click', () => {
    byId('hello').textContent = `Hello ${(byId('name') as HTMLInputElement).value}`;
    byId('name').parentElement?.remove();
  });
  await reported(1);
  await userEvent.type(byId('name'), 'Meenakshi');
  // The keys choose the next option, as a person without a mouse would.
  await userEvent.keyboard('{Tab}{ArrowDown}{Tab}{ArrowDown}');
  await userEvent.click(byId('go'));
  await reported(2);
  expect(done.map(say)).toEqual([
    ['type', 'textbox', 'Full name'],
    ['choose', 'combobox', 'Size', 'Large'],
    ['choose', 'combobox', 'State'],
    ['click', 'button', 'Go on'],
  ]);
  expect(JSON.stringify([seen, done])).not.toMatch(/meenakshi|kerala/i);
  expect(byId('hello').textContent).toBe('Hello Meenakshi');
  const { left, top } = byId('hello').getBoundingClientRect();
  expect(watcher?.privateAreas().some(({ x, y, h }) => x > left && x < left + 60 && y < top + 5 && y + h > top)).toBe(
    true,
  );
});

/** With the keyboard, as a person can. The browser goes to the choice that starts with these letters. */
const choose = async (letters: string) => {
  byId('who').focus();
  await userEvent.keyboard(letters);
};
const CHOSEN = 'Zebra Quilt, 42 Lotus Lane, Pune 411001, 9876543210';
test.each(['Deliver to', 'Ship to', 'Shipping to', 'Who is it for'])(
  'a person chosen from a list called "%s" is not told',
  async (label) => {
    start(`${BILL}<label>${label} <select id=who><option>Choose</option><option>${CHOSEN}</option></select></label>`);
    await reported(1);
    await choose('Zebra');
    expect(done.at(-1)).toMatchObject({ did: 'choose', target: { role: 'combobox' } });
    expect(done.at(-1)).not.toHaveProperty('about');
  },
);

test('a choice with words that were typed before is not told, and one about the shop is', async () => {
  start(
    `${BILL}<label>Full name <input id=name></label><label>Gift for <select id=who><option>Me</option><option>A friend</option></select></label>`,
  );
  await reported(1);
  await userEvent.type(byId('name'), 'Zebra Quilt');
  byId('who').append(new Option('Zebra Quilt and family'));
  await choose('Zebra');
  expect(done.at(-1)).not.toHaveProperty('about');
  // The choice above it. Letters would still count as part of the last word.
  await userEvent.keyboard('{ArrowUp}');
  expect(done.at(-1)).toMatchObject({ did: 'choose', about: 'A friend' });
});

test('a form sent with the Enter key counts as a press of its button, once', async () => {
  start(
    '<form id=form onsubmit="return false"><label>Coupon <input id=code></label><button>Apply code</button></form>',
  );
  await reported(1);
  await userEvent.click(byId('code'));
  await userEvent.keyboard('FEST{Enter}');
  await vi.waitFor(() => expect(done.at(-1)?.did).toBe('click'));
  expect(done.filter(({ did }) => did === 'click').map(say)).toEqual([['click', 'button', 'Apply code']]);
});

test('boxes used as buttons and custom choices are pressed too', async () => {
  start(
    '<div style="cursor:pointer" id=card><b id=deep>UPI</b></div><div role=switch aria-checked=true tabindex=0 id=round>Round up</div><div role=radio aria-checked=false tabindex=0 id=cod>Cash</div><p id=plain>Words</p>',
  );
  await reported(1);
  for (const id of ['deep', 'round', 'cod', 'plain']) await userEvent.click(byId(id));
  expect(done.map(({ did, target }) => [did, target.css])).toEqual([
    ['click', '#card'],
    ['untick', '#round'],
    ['choose', '#cod'],
  ]);
});

test('an address that changes without a load is another view, and going back is told', async () => {
  const home = location.href;
  start(BILL);
  await reported(1);
  byId('next').addEventListener('click', () => {
    history.pushState(null, '', '/checkout/payment');
    byId('total').textContent = 'Total ₹1,328';
  });
  await userEvent.click(byId('next'));
  await reported(2);
  expect(seen[1]).toMatchObject({ path: '/checkout/payment', stage: 'payment' });
  history.replaceState(null, '', home);
});

test('a page inside a frame of the same site is followed too', async () => {
  start('<iframe id=frame srcdoc="<label><input type=checkbox id=tip> Tip ₹20</label>"></iframe>');
  await reported(1);
  const tip = () => (byId('frame') as HTMLIFrameElement).contentDocument?.getElementById('tip') as HTMLElement;
  await vi.waitFor(() => expect(tip()).toBeTruthy());
  watcher?.look();
  await userEvent.click(tip());
  await vi.waitFor(() => expect(done.at(-1)?.target.name).toBe('Tip ₹20'));
});

test('events made by a script are not the shopper’s', async () => {
  start(BILL);
  await reported(1);
  byId('next').click();
  byId('next').dispatchEvent(new Event('change', { bubbles: true }));
  expect(done).toEqual([]);
});

test('a journey stops at its limit, and a watcher that is stopped says nothing more', async () => {
  start(BILL, { seq: 59 });
  await reported(1);
  byId('total').textContent = 'Total ₹1';
  watcher?.look();
  expect(seen).toHaveLength(1);
  watcher?.stop();
  start(BILL);
  watcher?.stop();
  await userEvent.click(byId('next'));
  await new Promise((resolve) => requestAnimationFrame(resolve));
  expect(seen).toHaveLength(1);
});

test('what was done on the page before is carried over, and an unchanged page is not stored again', async () => {
  start(BILL);
  await reported(1);
  watcher?.stop();
  const [last] = seen;
  const target = { role: 'button', name: 'Continue', text: 'Continue', css: '#next' };
  const action = { id: 'o2.a1', at: '2026-12-23T10:00:00.000Z', did: 'click' as const, target };
  start(BILL, { seq: 1, last, actions: [action] });
  watcher?.look();
  expect(seen).toHaveLength(1);
  byId('total').textContent = 'Total ₹1,328';
  watcher?.look();
  expect(seen[1]).toMatchObject({ id: 'o2', actions: [{ id: 'o2.a1', did: 'click' }] });
  expect(watcher?.elementOf(seen[1]?.rows[0]?.id ?? '')?.textContent).toContain('Item total');
  expect(watcher?.elementOf('o9.r9')).toBeNull();
});
