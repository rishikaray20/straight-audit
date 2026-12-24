// A whole recording as the worker sees it, with the browser stopping it whenever it likes.
import { canonical, openPack, verifyPack } from '@straight-audit/core';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { PAGE, rupees } from '../../core/test/fixtures/index.ts';
import { sha256 } from '../../core/test/fixtures/sha256.ts';
import { openBook } from '../src/store/shelf.ts';
import { createFakeBrowser, DESK, type FakeBrowser, measuredAs, PAY, SHOP, TAB } from './fake-host.ts';
import { bill, click, createShopper, from, OFFER, pageAt, shopOnce } from './shopper.ts';

let browser: FakeBrowser;
let shopper: ReturnType<typeof createShopper>;
beforeEach(() => {
  browser = createFakeBrowser();
  shopper = createShopper(browser);
});
afterEach(() => vi.unstubAllGlobals());

const recording = () => browser.session.read('recording');
const stepsNow = async () => browser.host.shelf.steps((await recording())?.id ?? '');
const theBook = async () => {
  const [cover] = await browser.host.shelf.covers();
  const pack = cover && (await openBook(browser.host.shelf, cover.id));
  if (!cover || !pack) throw new Error('There is no book.');
  return { cover, pack, dossier: openPack(pack).dossier };
};

describe('a recording', () => {
  test('starts with one site, one key and a fresh page', async () => {
    await shopper.start();
    expect(await recording()).toMatchObject({ tab: TAB, site: SHOP, origins: [SHOP], count: 0 });
    expect(browser.pages.followed).toEqual([[SHOP]]);
    expect(browser.pages.reload).toHaveBeenCalledWith(TAB);
    expect((await browser.session.read('hidden'))?.key).toMatch(/^[\da-f]{32}$/);
  });

  test('keeps the worker running, also after the browser has stopped it, and only until the recording ends', async () => {
    const { waits } = browser;
    const pass = async () => {
      for (const end of waits.splice(0)) end();
      await new Promise((resolve) => setTimeout(resolve));
      return waits.length;
    };
    await shopper.restart();
    expect(await pass()).toBe(0);
    await shopper.start();
    expect(await pass()).toBe(1);
    // Asked again while it is at it, it does not start a second round.
    await shopper.tell({ ask: 'goOn' });
    expect(await pass()).toBe(1);
    waits.length = 0;
    await shopper.restart();
    expect(await pass()).toBe(1);
    await shopper.tell({ ask: 'discard' });
    expect(await pass()).toBe(0);
  });

  test('does not start on a site the merchant has not allowed', async () => {
    await shopper.tell({ ask: 'start', tab: TAB, window: 1, site: PAY });
    expect(await recording()).toBeNull();
  });

  test('goes from the product to a sealed pack that passes its own check', async () => {
    await shopOnce(shopper);
    await shopper.tell({ ask: 'finish' });
    const { cover, pack, dossier } = await theBook();
    expect(await verifyPack(canonical(pack), sha256)).toMatchObject({ ok: true, problems: [] });
    expect(dossier.purchase?.finished?.observations).toBe(3);
    expect(cover).toMatchObject({ site: SHOP, found: 1 });
    expect(browser.pages.reports).toEqual([cover.id]);
    expect(await browser.session.read('outcome')).toMatchObject({ at: 'finished', book: cover.id, found: 1, tab: TAB });
    // Nothing is left behind: no reader on the shop, no key, no digests, no loose parts.
    expect(browser.pages.leave).toHaveBeenCalledWith([SHOP]);
    expect([...browser.area.values.keys()]).toEqual(['outcome']);
    expect(browser.database.tables.get('steps')?.size).toBe(0);
  });

  test('uses the browser’s word for the site, the path and the time, never the page’s', async () => {
    await shopper.start();
    await shopper.see(pageAt('product', { at: '2001-01-01T00:00:00.000Z', path: '/orders/\u2022\u2022\u2022' }), {
      tab: { id: TAB, url: `${SHOP}/orders/meenakshi?token=1` },
    });
    await shopper.see(pageAt('cart', { path: '/elsewhere', rows: bill(1299) }), {
      tab: { id: TAB, url: `${SHOP}/bag#/step/two?x=1` },
    });
    const [first, second] = await stepsNow();
    expect(first).toMatchObject({ site: SHOP, path: '/orders/\u2022\u2022\u2022', host: 'extension' });
    expect(first?.at).toMatch(/^2026-12-23/);
    // The two disagree, and nobody can say which words of the real one are private.
    expect(second?.path).toBe('/\u2022\u2022\u2022');
    expect(JSON.stringify([first, second])).not.toMatch(/meenakshi|token|claimed/);
  });

  test('carries what was done over to the next page, under the next number', async () => {
    await shopper.start();
    await shopper.visit('product');
    await shopper.press('/product', 'Add to bag');
    const orders = await shopper.worker.message({ is: 'hello' }, from('/cart'));
    expect(orders).toMatchObject({ seq: 1, actions: [{ id: 'o2.a1', did: 'click' }] });
    await shopper.visit('cart', { rows: bill(1299) });
    expect((await stepsNow())[1]?.actions).toMatchObject([{ id: 'o2.a1', target: { name: 'Add to bag' } }]);
    expect((await recording())?.pending).toEqual([]);
  });

  test('remembers which boxes were changed, for the pages after', async () => {
    await shopper.start();
    const target = { role: 'checkbox', name: 'Gift wrap', text: '', css: '#gift' };
    await shopper.worker.message({ is: 'did', did: 'untick', target }, from('/cart'));
    expect(await shopper.worker.message({ is: 'hello' }, from('/payment'))).toMatchObject({ touched: ['Gift wrap'] });
  });

  test('keeps a view once, however often it is reported', async () => {
    await shopper.start();
    await shopper.visit('cart', { rows: bill(1299) });
    await shopper.visit('cart', { rows: bill(1299) });
    expect(await stepsNow()).toHaveLength(1);
  });

  test('counts a request again when it was sent away and the page brings it back', async () => {
    const dialog = {
      ...{ id: 'o1.d1', key: 'offer:do-not-go-yet', text: 'Do not go yet', asks: 'offer' as const },
      ...{ controls: [], blocking: true, rect: { x: 0, y: 0, w: 300, h: 200 }, origin: PAGE },
    };
    await shopper.start();
    await shopper.visit('account', { dialogs: [dialog] });
    await shopper.visit('account', { dialogs: [dialog] });
    expect(await stepsNow()).toHaveLength(1);
    const { target } = click('No, I am leaving');
    await shopper.worker.message({ is: 'did', did: 'dismiss', target, about: dialog.text }, from('/account'));
    await shopper.visit('account', { dialogs: [dialog] });
    const [, again] = await stepsNow();
    expect(again).toMatchObject({ dialogs: [{ id: 'o2.d1' }], actions: [{ did: 'dismiss', about: 'Do not go yet' }] });
  });

  describe('with an offer that is closed', () => {
    const inFrame = { origin: PAY, url: `${PAY}/code`, frameId: 4, documentId: 'doc code' };
    const frames = [{ origin: PAY, rect: { x: 300, y: 100, w: 400, h: 500 }, covers: 28, readable: false }];
    const offer = {
      ...{ id: 'o1.d1', key: 'offer:do-not-go-yet', text: 'Do not go yet', asks: 'offer' as const },
      ...{ controls: [], blocking: true, rect: { x: 0, y: 0, w: 300, h: 200 }, origin: PAGE },
    };
    const inPage = (dialogs: (typeof offer)[] = []) => shopper.visit('cart', { rows: bill(1299), frames, dialogs });
    const inside = (title: string, dialogs: (typeof offer)[] = []) =>
      shopper.see(pageAt('otp', { path: '/code', title, dialogs }), inFrame);
    const close = (sender: Parameters<typeof from>[1]) => {
      const { target } = click('No, thank you');
      return shopper.worker.message({ is: 'did', did: 'dismiss', target, about: offer.text }, from('/cart', sender));
    };
    /** How many requests each step shows, and how many were closed before it. */
    const steps = async () => (await stepsNow()).map(({ dialogs, actions }) => [dialogs.length, actions.length]);

    beforeEach(async () => {
      await shopper.start();
      browser.pages.allowed.add(PAY);
      const now = await recording();
      if (now) await browser.session.write({ recording: { ...now, origins: [SHOP, PAY] } });
    });

    test('in the page, a frame that looks first does not bring it back', async () => {
      await inPage([offer]);
      await close({});
      await inside('Enter the code');
      await inPage();
      expect(await steps()).toEqual([
        [1, 0],
        [0, 1],
      ]);
    });

    test('in a frame, a page that looks first does not bring it back', async () => {
      await inPage();
      await inside('Enter the code', [offer]);
      await close(inFrame);
      await shopper.visit('cart', { rows: bill(1328), frames });
      await inside('Enter the code');
      expect(await steps()).toEqual([
        [0, 0],
        [1, 0],
        [0, 1],
      ]);
    });

    test('in a frame that is gone with it, the page does not wait', async () => {
      await inPage();
      await inside('Enter the code', [offer]);
      await close(inFrame);
      await shopper.visit('cart', { rows: bill(1328), frames: [] });
      expect(await steps()).toEqual([
        [0, 0],
        [1, 0],
        [0, 1],
      ]);
    });

    test('three times, each time it comes back is a step, and no step closes more than the one before shows', async () => {
      await inPage([offer]);
      for (const next of [[offer], [offer], []]) {
        await close({});
        await inside('Enter the code');
        await inPage(next);
      }
      expect(await steps()).toEqual([
        [1, 0],
        [1, 1],
        [1, 1],
        [0, 1],
      ]);
    });
  });

  test('goes on after the browser has stopped the worker between any two messages', async () => {
    await shopper.start();
    await shopper.restart();
    await shopper.visit('product', { offer: OFFER });
    await shopper.restart();
    await shopper.press('/product', 'Add to bag');
    await shopper.restart();
    await shopper.visit('cart', { rows: bill(1299) });
    await shopper.restart();
    await shopper.tell({ ask: 'finish' });
    const { dossier } = await theBook();
    expect(dossier.purchase?.observations.map(({ stage }) => stage)).toEqual(['product', 'cart']);
    expect(dossier.purchase?.observations[1]?.actions).toHaveLength(1);
  });

  test('ends what it was finishing when the worker was stopped in the middle', async () => {
    await shopOnce(shopper);
    const now = await recording();
    if (now) await browser.session.write({ recording: { ...now, phase: 'finishing' } });
    await shopper.restart();
    expect((await theBook()).dossier.purchase?.observations).toHaveLength(3);
  });

  test('that was too short leaves nothing', async () => {
    await shopper.start();
    await shopper.visit('product');
    await shopper.tell({ ask: 'finish' });
    expect(await browser.session.read('outcome')).toMatchObject({ at: 'short' });
    expect(await browser.host.shelf.covers()).toEqual([]);
    await shopper.tell({ ask: 'dismiss' });
    expect(await browser.session.read('outcome')).toBeNull();
  });

  test('that is thrown away leaves nothing either', async () => {
    await shopOnce(shopper);
    await shopper.tell({ ask: 'discard' });
    expect([...browser.area.values.keys()]).toEqual([]);
    expect(browser.database.tables.get('steps')?.size).toBe(0);
    await shopper.tell({ ask: 'finish' });
    expect(await browser.host.shelf.covers()).toEqual([]);
  });

  test('stops at sixty observations', async () => {
    await shopper.start();
    for (let index = 0; index < 63; index += 1) await shopper.visit('product', { path: `/p/${index}` });
    expect(await stepsNow()).toHaveLength(60);
  });
});

describe('messages', () => {
  const seen = { is: 'seen', nth: 1, observation: pageAt('payment') };
  test.each([
    ['another extension', from('/payment', { id: 'somebody-else' })],
    ['another tab', from('/payment', { tab: { id: 99, url: `${SHOP}/payment` } })],
    ['a site that was not allowed', from('/payment', { origin: PAY, url: `${PAY}/payment` })],
    ['a page with no document of its own', from('/payment', { documentId: undefined })],
    ['nowhere', {}],
  ])('from %s are not heard', async (_, sender) => {
    await shopper.start();
    expect(await shopper.worker.message(seen, sender)).toBeNull();
    expect(await shopper.worker.message({ is: 'hello' }, sender)).toBeNull();
    expect(await stepsNow()).toEqual([]);
    expect((await recording())?.failed).toBe(false);
  });

  test('that a page sends as if it were the panel change nothing', async () => {
    await shopOnce(shopper);
    for (const ask of ['finish', 'discard', 'allow', 'removeAll'])
      await shopper.worker.message({ ask }, from('/payment'));
    expect(await recording()).toMatchObject({ phase: 'recording', count: 3 });
  });

  test('that do not fit the contract are refused, and the merchant is told', async () => {
    await shopper.start();
    await shopper.visit('product');
    await shopper.worker.message({ ...seen, observation: { ...pageAt('cart'), html: '<b>' } }, from('/cart'));
    expect(await stepsNow()).toHaveLength(1);
    expect((await recording())?.failed).toBe(true);
    await shopper.tell({ ask: 'goOn' });
    expect((await recording())?.failed).toBe(false);
  });

  test('of the panel that make no sense are answered with a no', async () => {
    expect(await shopper.worker.message({ ask: 'everything' }, DESK)).toEqual({ ok: false });
    expect(await shopper.worker.message({ ask: 'dismiss' }, { ...DESK, id: 'somebody-else' })).toBeNull();
  });

  test('are not answered when nothing is recorded', async () => {
    expect(await shopper.worker.message({ is: 'hello' }, from('/'))).toBeNull();
  });
});

describe('what was typed', () => {
  const digests = ['0123456789abcdef'];
  test('goes to the next page as digests, by the page it was typed on', async () => {
    await shopper.start();
    await shopper.worker.message({ is: 'typed', digests: ['aaaaaaaaaaaaaaaa'] }, from('/address'));
    await shopper.worker.message({ is: 'typed', digests }, from('/address'));
    const orders = await shopper.worker.message({ is: 'hello' }, from('/payment'));
    expect(orders).toMatchObject({ digests });
  });

  test('is told at once to the other pages of the same tab', async () => {
    await shopper.start();
    browser.pages.allowed.add(PAY);
    await shopper.visit('cart', { rows: bill(1299) });
    const now = await recording();
    if (now) await browser.session.write({ recording: { ...now, origins: [SHOP, PAY] } });
    const frame = { origin: PAY, url: `${PAY}/otp`, frameId: 4, documentId: 'doc frame' };
    await shopper.worker.message({ is: 'typed', digests }, from('/cart', frame));
    const told = browser.pages.sent.filter(({ request }) => request.do === 'hide');
    expect(told).toEqual([{ frame: 0, request: { do: 'hide', digests } }]);
  });

  test('is refused when it is anything but a digest', async () => {
    await shopper.start();
    await shopper.worker.message({ is: 'typed', digests: ['Meenakshi'] }, from('/address'));
    expect(JSON.stringify([...browser.area.values])).not.toContain('Meenakshi');
  });
});

describe('questions', () => {
  const frames = [{ origin: PAY, rect: { x: 300, y: 100, w: 400, h: 500 }, covers: 28, readable: false }];

  test('a frame of another company is asked about once', async () => {
    await shopper.start();
    await shopper.visit('cart', { rows: bill(1299), frames });
    expect((await recording())?.ask).toEqual({ origin: PAY, about: 'frame' });
    await shopper.tell({ ask: 'refuse' });
    await shopper.visit('payment', { rows: bill(1299), frames });
    expect(await recording()).toMatchObject({ ask: null, refused: [PAY], origins: [SHOP] });
  });

  test('a yes counts only when the browser has given the permission', async () => {
    await shopper.start();
    await shopper.visit('cart', { rows: bill(1299), frames });
    await shopper.tell({ ask: 'allow' });
    expect((await recording())?.origins).toEqual([SHOP]);
    browser.pages.allowed.add(PAY);
    await shopper.tell({ ask: 'allow' });
    expect(await recording()).toMatchObject({ ask: null, origins: [SHOP, PAY] });
    expect(browser.pages.followed.at(-1)).toEqual([SHOP, PAY]);
    expect(browser.pages.join).toHaveBeenCalledWith(TAB);
  });

  test('a frame that is quicker than the page around it waits, and then they are one step', async () => {
    await shopper.start();
    browser.pages.allowed.add(PAY);
    const now = await recording();
    if (now) await browser.session.write({ recording: { ...now, origins: [SHOP, PAY] } });
    const inFrame = { origin: PAY, url: `${PAY}/code`, frameId: 4, documentId: 'doc code' };
    const code = pageAt('otp', { path: '/code', rows: [{ label: 'Total', amount: rupees(1328) }] });
    await shopper.worker.message({ is: 'hello' }, from('/cart'));
    await shopper.see(code, inFrame);
    expect(await stepsNow()).toEqual([]);
    const page = pageAt('cart', { rows: bill(1299), frames });
    await shopper.worker.message({ is: 'seen', nth: 1, observation: page }, from('/cart'));
    expect(await stepsNow()).toMatchObject([{ stage: 'otp', path: '/cart', frames: [{ readable: true }] }]);
    // The next page has no such frame, so what was in it is gone.
    await shopper.visit('payment', { rows: bill(1328) });
    expect((await stepsNow())[1]).toMatchObject({ stage: 'payment', frames: [] });
  });

  test('an answer to a question that is gone changes nothing', async () => {
    await shopper.start();
    const before = await recording();
    await shopper.tell({ ask: 'refuse' });
    await shopper.tell({ ask: 'allow' });
    expect(await recording()).toEqual(before);
  });

  test('a tab that moves to a site nobody allowed needs a click, and then a yes', async () => {
    await shopper.start();
    await shopper.worker.loaded({ tab: 99, address: undefined });
    expect((await recording())?.needsClick).toBe(false);
    await shopper.worker.loaded({ tab: TAB, address: undefined });
    expect((await recording())?.needsClick).toBe(true);
    await shopper.worker.pressed({ tab: TAB, window: 1, address: `${PAY}/checkout` });
    expect(await recording()).toMatchObject({ needsClick: false, ask: { origin: PAY, about: 'site' } });
    await shopper.tell({ ask: 'refuse' });
    await shopper.worker.loaded({ tab: TAB, address: undefined });
    expect(await recording()).toMatchObject({ needsClick: false, ask: null });
  });

  test('a result is put away when the shopper goes on in the same tab', async () => {
    await shopOnce(shopper);
    await shopper.tell({ ask: 'finish' });
    await shopper.worker.loaded({ tab: 99, address: undefined });
    expect(await browser.session.read('outcome')).not.toBeNull();
    await shopper.worker.loaded({ tab: TAB, address: undefined });
    expect(await browser.session.read('outcome')).toBeNull();
  });
});

describe('pictures', () => {
  const nthOf = (nth: number) => () => measuredAs({ nth, areas: [{ x: 1, y: 2, w: 30, h: 40 }] });

  test('are kept with the observation they belong to', async () => {
    browser.pages.measures.set(0, nthOf(1));
    await shopOnce(shopper);
    await shopper.tell({ ask: 'finish' });
    const { pack, dossier } = await theBook();
    const last = dossier.purchase?.observations.at(-1);
    expect(last?.shot).toMatchObject({ id: 's3', ...{ w: 1000, h: 700, scale: 1 } });
    expect(last?.shot?.painted).toEqual([{ x: 1, y: 2, w: 30, h: 40 }]);
    expect(pack.shots.map(({ id }) => id)).toContain('s3');
    expect(await verifyPack(canonical(pack), sha256)).toMatchObject({ ok: true });
  });

  test('that the browser refuses wait for a click, and the facts are kept', async () => {
    browser.pages.measures.set(0, nthOf(1));
    browser.pages.shot = 'refused';
    await shopper.start();
    await shopper.visit('product');
    await vi.waitFor(async () => expect((await recording())?.needsClick).toBe(true));
    expect(await stepsNow()).toHaveLength(1);
    browser.pages.shot = new Blob(['picture']);
    await shopper.worker.pressed({ tab: TAB, window: 1, address: `${SHOP}/product` });
    await vi.waitFor(async () => expect((await stepsNow())[0]?.shot?.id).toBe('s1'));
    expect((await recording())?.wanted).toBeNull();
  });

  test('of a page that has changed in the meantime are not kept, and the next one is taken', async () => {
    browser.pages.measures.set(0, nthOf(1));
    await shopper.start();
    vi.mocked(browser.pages.capture).mockImplementationOnce(async () => {
      browser.pages.measures.set(0, nthOf(2));
      return new Blob(['picture']);
    });
    await shopper.visit('product');
    await vi.waitFor(async () => expect((await recording())?.wanted).toBeNull());
    expect((await stepsNow())[0]?.shot).toBeUndefined();
    await shopper.see(pageAt('product', { path: '/product', rows: bill(1328) }));
    await vi.waitFor(async () => expect((await stepsNow())[1]?.shot?.id).toBe('s2'));
  });

  test('are asked for again after the worker was stopped', async () => {
    browser.pages.shot = 'refused';
    browser.pages.measures.set(0, nthOf(1));
    await shopper.start();
    await shopper.visit('product');
    await vi.waitFor(async () => expect((await recording())?.needsClick).toBe(true));
    const now = await recording();
    if (now) await browser.session.write({ recording: { ...now, needsClick: false } });
    browser.pages.shot = new Blob(['picture']);
    await shopper.restart();
    await vi.waitFor(async () => expect((await stepsNow())[0]?.shot).toBeDefined());
  });
});

describe('without room', () => {
  test('the recording is given up and the merchant is told', async () => {
    await shopper.start();
    await shopper.visit('product');
    browser.database.fill();
    await shopper.visit('cart', { rows: bill(1299) }).catch(() => undefined);
    browser.database.empty();
    await vi.waitFor(async () => expect(await browser.session.read('outcome')).toMatchObject({ at: 'full' }));
    expect(await recording()).toBeNull();
  });

  test('any other trouble while finishing leaves the recording as it was', async () => {
    await shopOnce(shopper);
    browser.database.tables.get('steps')?.set('broken', { key: [(await recording())?.id ?? '', 9], value: {} });
    await shopper.tell({ ask: 'finish' });
    expect(await recording()).toMatchObject({ phase: 'recording', failed: true, count: 3 });
  });
});

describe('the shelf', () => {
  test('a cancellation joins the purchase of the same shop, and a second purchase gets a book of its own', async () => {
    await shopOnce(shopper);
    await shopper.tell({ ask: 'finish' });
    browser.pages.measures.set(0, () => measuredAs({ nth: 1 }));
    await shopper.start();
    await shopper.visit('account', { path: '/account' });
    await shopper.visit('cancel', { path: '/cancel' });
    await shopper.tell({ ask: 'finish' });
    const { dossier, pack } = await theBook();
    expect(Object.keys(dossier).toSorted()).toEqual(['answers', 'cancel', 'purchase']);
    expect(pack.shots.map(({ id }) => id)).toContain('cancel:s2');
    expect(await verifyPack(canonical(pack), sha256)).toMatchObject({ ok: true });
    await shopOnce(shopper);
    await shopper.tell({ ask: 'finish' });
    expect(await browser.host.shelf.covers()).toHaveLength(2);
  });

  test('an answer is sealed with the rest, in place of an older one', async () => {
    await shopOnce(shopper);
    await shopper.tell({ ask: 'finish' });
    const { cover } = await theBook();
    const answer = (text: string) => shopper.tell({ ask: 'answer', book: cover.id, pattern: 'rogue-malware', text });
    await answer('Not yet.');
    await answer('Every script was reviewed.');
    const { pack, dossier } = await theBook();
    expect(dossier.answers).toMatchObject([{ pattern: 'rogue-malware', text: 'Every script was reviewed.' }]);
    expect(await verifyPack(canonical(pack), sha256)).toMatchObject({ ok: true });
    await shopper.tell({ ask: 'answer', book: 'j-gone', pattern: 'rogue-malware', text: 'To nobody.' });
  });

  test('books are deleted one by one or all at once', async () => {
    await shopOnce(shopper);
    await shopper.tell({ ask: 'finish' });
    await shopOnce(shopper);
    await shopper.tell({ ask: 'finish' });
    const { cover } = await theBook();
    await shopper.tell({ ask: 'remove', book: cover.id });
    expect(await browser.host.shelf.covers()).toHaveLength(1);
    await shopper.tell({ ask: 'removeAll' });
    expect([...browser.database.tables.values()].map(({ size }) => size)).toEqual([0, 0, 0, 0, 0]);
  });

  test('a recording the browser was closed on is swept away, and one that is under way is not', async () => {
    await shopper.start();
    await shopper.visit('product');
    await shopper.worker.tidy();
    expect(await stepsNow()).toHaveLength(1);
    expect(browser.pages.leaveAll).not.toHaveBeenCalled();
    browser.area.values.clear();
    await shopper.worker.tidy();
    expect(browser.pages.leaveAll).toHaveBeenCalledOnce();
    expect(browser.database.tables.get('steps')?.size).toBe(0);
  });
});
