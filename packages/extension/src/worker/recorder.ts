// Follows one shopper through one tab. Each message is one turn: read what is known, work out what is known
// now, write it back. The browser may stop the worker after any of them.
import type { Observation } from '@straight-audit/core';
import type { FromDesk } from '../messages/from-desk.ts';
import type { FromPage } from '../messages/from-page.ts';
import type { PageSource } from '../messages/sender.ts';
import type { Orders } from '../messages/to-page.ts';
import type { Turns } from '../messages/turns.ts';
import { siteOf } from '../recording/address.ts';
import { allowed, arrivedAt, refused } from '../recording/question.ts';
import { type Hidden, NO_VIEWS, type Recording, startRecording } from '../recording/state.ts';
import { afterClosing, newPage, numbered, takeStep } from '../recording/step.ts';
import type { Host, Tab } from './host.ts';

type Message<K extends FromPage['is']> = Extract<FromPage, { is: K }>;
type Start = Extract<FromDesk, { ask: 'start' }>;

const MOST = 400;
const allDigests = ({ digests }: Hidden, except = ''): string[] => [
  ...new Set(Object.entries(digests).flatMap(([document, found]) => (document === except ? [] : found))),
];

/** What a page of the recorded tab has to say. */
export const createListener = (host: Host, picture: () => void) => {
  const { session, shelf, pages, now } = host;

  const hello = async (recording: Recording, { frame }: PageSource): Promise<Orders | null> => {
    const hidden = await session.read('hidden');
    if (!hidden || recording.phase !== 'recording') return null;
    if (frame === 0) await session.write({ views: newPage((await session.read('views')) ?? NO_VIEWS) });
    const { count, pending, touched, id } = recording;
    return {
      ...{ seq: count, visit: id, touched, key: hidden.key, digests: allDigests(hidden) },
      actions: numbered(pending, count),
    };
  };

  const did = async (recording: Recording, source: PageSource, { is, ...what }: Message<'did'>) => {
    const isAnswer = what.did === 'choose' || what.did === 'untick';
    const touched = isAnswer ? [...new Set([...recording.touched, what.target.name])].slice(-MOST) : recording.touched;
    const pending = [...recording.pending, { ...what, at: now() }].slice(-MOST);
    const views = what.did === 'dismiss' ? await session.read('views') : null;
    await session.write({
      recording: { ...recording, pending, touched },
      ...(views && { views: afterClosing(views, source) }),
    });
  };

  const typed = async (recording: Recording, { document }: PageSource, { digests }: Message<'typed'>) => {
    const hidden = await session.read('hidden');
    if (!hidden) return;
    const next: Hidden = { ...hidden, digests: { ...hidden.digests, [document]: digests } };
    await session.write({ hidden: next });
    // A page around a frame can show at once what was typed inside it.
    const others = ((await session.read('views'))?.frames ?? []).filter((view) => view.document !== document);
    const tell = (frame: number, other: string) =>
      pages.send(recording.tab, { do: 'hide', digests: allDigests(next, other) }, frame).catch(() => null);
    await Promise.all(others.map((view) => tell(view.frame, view.document)));
  };

  const seen = async (recording: Recording, source: PageSource, message: { nth: number; observation: Observation }) => {
    if (recording.phase !== 'recording') return;
    const views = (await session.read('views')) ?? NO_VIEWS;
    const { nth, observation } = message;
    const step = takeStep(recording, views, { source, nth, observation, at: now() });
    // Stored first: a worker that stops here writes the same place again.
    if (step.stored) await shelf.keepStep(recording.id, step.stored.seq, step.stored);
    await session.write({ recording: step.recording, views: step.views });
    if (step.stored) picture();
  };

  return (recording: Recording, source: PageSource, message: FromPage): Promise<unknown> => {
    if (message.is === 'hello') return hello(recording, source);
    if (message.is === 'did') return did(recording, source, message);
    return message.is === 'typed' ? typed(recording, source, message) : seen(recording, source, message);
  };
};

const newId = ({ now, random }: Host) => `j-${now().slice(0, 10)}-${random(8)}`;

/** Starting, stopping, and the answers to what the recording asks. */
export const createControls = (host: Host, turns: Turns) => {
  const { session, shelf, pages } = host;

  const stop = async (recording: Recording) => {
    await session.clear(['recording', 'views', 'hidden']);
    await pages.leave(recording.origins);
    await pages.send(recording.tab, { do: 'stop' }).catch(() => null);
  };
  const discard = async () => {
    const recording = await session.read('recording');
    if (!recording) return;
    await stop(recording);
    await shelf.forget(recording.id);
  };
  const start = async ({ tab, window, site }: Start) => {
    if (!(await pages.may(site))) return;
    await discard();
    const recording = startRecording({ id: newId(host), tab, window, site, startedAt: host.now() });
    await session.clear(['outcome']);
    await session.write({ recording, views: NO_VIEWS, hidden: { key: host.random(32), digests: {} } });
    await pages.follow([site]);
    // From its first line on, or nobody could say who added what to this page.
    await pages.reload(tab);
  };
  const change = (next: (recording: Recording) => Recording) => async () => {
    const recording = await session.read('recording');
    if (recording) await session.write({ recording: next(recording) });
  };
  const allow = async () => {
    const recording = await session.read('recording');
    if (!recording?.ask || !(await pages.may(recording.ask.origin))) return;
    const next = allowed(recording);
    await session.write({ recording: next });
    await pages.follow(next.origins);
    await pages.join(next.tab);
  };
  return {
    stop,
    discard: () => turns(discard),
    start: (message: Start) => turns(() => start(message)),
    allow: () => turns(allow),
    refuse: () => turns(change(refused)),
    goOn: () => turns(change((recording) => ({ ...recording, failed: false }))),
    fail: () => turns(change((recording) => ({ ...recording, failed: true }))),
    dismiss: () => turns(() => session.clear(['outcome'])),
  };
};

/** What the browser says about the recorded tab. */
export const createTabs = ({ session, now }: Host, turns: Turns, picture: () => void) => {
  const withRecording = (tab: number, next: (recording: Recording) => Recording) =>
    turns(async () => {
      const recording = await session.read('recording');
      if (recording?.tab !== tab || recording.phase !== 'recording') return;
      await session.write({ recording: next(recording) });
    });
  return {
    /** The page is loaded. Its address is only there when its site is allowed. */
    loaded: async ({ tab, address }: Pick<Tab, 'tab' | 'address'>) => {
      await turns(async () => {
        for (const name of ['outcome', 'pressed'] as const)
          if ((await session.read(name))?.tab === tab) await session.clear([name]);
      });
      await withRecording(tab, (recording) => arrivedAt(recording, siteOf(address)));
    },
    /** The toolbar button was pressed, which allows pictures and tells the site once more. */
    pressed: async ({ tab, address }: Tab) => {
      await turns(async () => {
        await session.clear(['outcome']);
        await session.write({ pressed: { tab, at: now() } });
      });
      await withRecording(tab, (recording) => arrivedAt({ ...recording, needsClick: false }, siteOf(address)));
      picture();
    },
  };
};
