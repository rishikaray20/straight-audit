// Turns a recording into a sealed audit on the shelf, and seals it again when an answer is added.
import {
  type Answer,
  assess,
  buildPack,
  type Dossier,
  openPack,
  type PackData,
  refIn,
  type Shot,
} from '@straight-audit/core';
import { type Audit, type Earlier, placeRecording } from '../finish/audit.ts';
import type { Outcome, Recording } from '../recording/state.ts';
import { type Cover, sizeOf } from '../store/book.ts';
import { openBook } from '../store/shelf.ts';
import type { Host } from './host.ts';

const summarise = (dossier: Dossier) => {
  const { sections, findings } = assess(dossier);
  const loose = sections.filter(({ verdict }) => verdict === 'loose-end').length;
  return {
    found: findings.filter(({ strength }) => strength === 'found').length,
    eyes: findings.filter(({ strength }) => strength === 'needs-eyes').length,
    tested: sections.length - loose,
    loose,
  };
};

const coverOf = ({ id, site, at, dossier }: Audit, pack: PackData): Cover => {
  const { found, loose } = summarise(dossier);
  return { id, site, at, found, loose, bytes: sizeOf(pack) };
};

export interface Finisher {
  readonly finish: (recording: Recording) => Promise<Outcome>;
  readonly answer: (book: string, answer: Answer) => Promise<void>;
}

export const createFinisher = ({ shelf, sha256, version, now }: Host): Finisher => {
  /** Only the audits of this shop are opened, and their pictures are left where they are. */
  const earlierAt = async (site: string): Promise<Earlier[]> => {
    const covers = (await shelf.covers()).filter((cover) => cover.site === site);
    const packs = await Promise.all(covers.slice(0, 1).map(({ id }) => shelf.pack(id)));
    return covers.flatMap(({ id }, index) => {
      const pack = packs[index];
      return pack ? [{ id, site, dossier: openPack(pack).dossier }] : [];
    });
  };

  const bind = async (audit: Audit, shots: readonly Shot[], journey: string | null) => {
    const pack = await buildPack({ dossier: audit.dossier, shots, version }, sha256);
    await shelf.bind({ cover: coverOf(audit, pack), pack }, journey);
  };

  return {
    async finish({ id, tab, site, startedAt, count, readings }) {
      const [observations, own, earlier] = await Promise.all([shelf.steps(id), shelf.shots(id), earlierAt(site)]);
      const audit = placeRecording({ id, site, startedAt, finishedAt: now(), count, observations, readings }, earlier);
      if (!audit) {
        await shelf.forget(id);
        return { at: 'short', tab, book: '', found: 0, eyes: 0, tested: 0, loose: 0 };
      }
      const purpose = (['purchase', 'subscribe', 'cancel'] as const).find((name) => audit.dossier[name]?.id === id);
      const taken = purpose ? own.map((shot) => ({ ...shot, id: refIn(purpose, shot.id) })) : [];
      const before = audit.id === id ? [] : await shelf.shotsOf(audit.id);
      await bind(audit, [...before, ...taken], id);
      return { at: 'finished', tab, book: audit.id, ...summarise(audit.dossier) };
    },
    async answer(book, answer) {
      const cover = (await shelf.covers()).find(({ id }) => id === book);
      const pack = cover && (await openBook(shelf, book));
      if (!cover || !pack) return;
      const { dossier } = openPack(pack);
      const answers = [...dossier.answers.filter(({ pattern }) => pattern !== answer.pattern), answer];
      await bind({ ...cover, dossier: { ...dossier, answers } }, pack.shots, null);
    },
  };
};
