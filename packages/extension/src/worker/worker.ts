// The worker as a whole: who may ask for what, and what happens when something goes wrong.
import type { Answer } from '@straight-audit/core';
import { type FromDesk, fromDesk } from '../messages/from-desk.ts';
import { fromPage } from '../messages/from-page.ts';
import { isDesk, pageSource, type Self, type Sender } from '../messages/sender.ts';
import { createTurns } from '../messages/turns.ts';
import { isFull } from '../store/database.ts';
import { createAwake } from './awake.ts';
import { createFinisher } from './finisher.ts';
import type { Host, Tab } from './host.ts';
import { createPhotographer } from './photographer.ts';
import { createControls, createListener, createTabs } from './recorder.ts';

export interface Worker {
  readonly message: (raw: unknown, sender: Sender) => Promise<unknown>;
  readonly pressed: (tab: Tab) => Promise<void>;
  readonly loaded: (tab: Pick<Tab, 'tab' | 'address'>) => Promise<void>;
  /** Called each time the browser starts the worker, which may be in the middle of something. */
  readonly wake: () => Promise<void>;
  /** Called when the browser itself starts. A recording does not outlive it. */
  readonly tidy: () => Promise<void>;
}

const assemble = (host: Host) => {
  const { session, shelf, pages } = host;
  const turns = createTurns();
  const controls = createControls(host, turns);

  const giveUp = async () => {
    const recording = await session.read('recording');
    if (!recording) return;
    await controls.stop(recording);
    const none = { book: '', found: 0, eyes: 0, tested: 0, loose: 0 };
    await session.write({ outcome: { at: 'full', tab: recording.tab, ...none } });
    // Last, because a full disk can refuse this too. What stays is swept away when the browser starts again.
    await shelf.forget(recording.id);
  };
  /** What was stored so far is safe, and the merchant is asked what to do. Without room there is nothing to ask. */
  const trouble = (error: unknown): Promise<void> => (isFull(error) ? turns(giveUp) : controls.fail());

  const photographer = createPhotographer(host, turns, trouble);
  const finisher = createFinisher(host);

  const close = async () => {
    const recording = await session.read('recording');
    if (recording?.phase !== 'finishing') return;
    const outcome = await finisher.finish(recording);
    await session.write({ outcome });
    await controls.stop(recording);
    if (outcome.at === 'finished') await pages.openReport(outcome.book);
  };
  const setPhase = (phase: 'recording' | 'finishing') =>
    turns(async () => {
      const recording = await session.read('recording');
      if (recording) await session.write({ recording: { ...recording, phase, failed: false } });
    });
  const finish = async () => {
    await setPhase('finishing');
    await photographer.idle();
    try {
      await turns(close);
    } catch (error) {
      await setPhase('recording');
      await trouble(error);
    }
  };
  return { turns, controls, photographer, finisher, finish, trouble };
};

type Parts = ReturnType<typeof assemble>;

const answerDesk = (host: Host, { turns, controls, finisher, finish }: Parts) => {
  const { shelf, now } = host;
  const answers: { [K in FromDesk['ask']]: (message: Extract<FromDesk, { ask: K }>) => Promise<void> } = {
    ...{ start: controls.start, allow: controls.allow, refuse: controls.refuse, goOn: controls.goOn },
    ...{ finish, discard: controls.discard, dismiss: controls.dismiss },
    answer: ({ book, pattern, text }) => {
      const answer: Answer = { pattern, text, at: now() };
      return turns(() => finisher.answer(book, answer));
    },
    remove: ({ book }) => turns(() => shelf.remove([book])),
    removeAll: () => turns(async () => shelf.remove((await shelf.covers()).map(({ id }) => id))),
  };
  return (message: FromDesk) => (answers[message.ask] as (message: FromDesk) => Promise<void>)(message);
};

export const createWorker = (host: Host, self: Self): Worker => {
  const { session, shelf } = host;
  const parts = assemble(host);
  const { turns, photographer, finish, trouble } = parts;
  const desk = answerDesk(host, parts);
  const stayAwake = createAwake(host);
  const listen = createListener(host, photographer.start);
  const tabs = createTabs(host, turns, photographer.start);

  const fromTab = (raw: unknown, sender: Sender) =>
    turns(async () => {
      const recording = await session.read('recording');
      const source = recording && pageSource(sender, self, recording);
      // Another tab of the same shop, or a page that has nothing to do with this.
      return source ? listen(recording, source, fromPage.parse(raw)) : null;
    });

  return {
    async message(raw, sender) {
      try {
        if (!isDesk(sender, self)) return await fromTab(raw, sender);
        await desk(fromDesk.parse(raw));
        stayAwake();
        return { ok: true };
      } catch (error) {
        await trouble(error);
        return isDesk(sender, self) ? { ok: false } : null;
      }
    },
    ...tabs,
    async wake() {
      stayAwake();
      const recording = await session.read('recording');
      if (recording?.phase === 'finishing') await finish();
      else photographer.start();
    },
    tidy: () =>
      turns(async () => {
        const recording = await session.read('recording');
        await shelf.sweep(recording?.id ?? null);
        if (!recording) await host.pages.leaveAll();
      }),
  };
};
