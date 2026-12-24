import type { Evidence, Observation, ShopperAction } from '../contract/index.ts';
import { type Draft, defineDetector, folded, quote, WHOLE_PURCHASE } from './define.ts';
import { measure } from './measures.ts';
import { type Place, placesOf, type Seen, seenIn } from './reading/places.ts';
import { THRESHOLDS } from './thresholds.ts';

type Dialog = Observation['dialogs'][number];

/** Dialogs that ask for something. Any other, such as a bag or a size chart, opens because the shopper opens it. */
const REQUESTS = new Set<Dialog['asks']>(['signup', 'app', 'notifications', 'cookies', 'offer', 'upsell', 'login']);

/** Its words may be unknown, in any language. A question over the page, with a yes and a no under it, still asks. */
const isRequest = ({ part, observation }: Seen<Dialog>) => {
  const kinds = observation.controls.filter(({ id }) => part.controls.includes(id)).map(({ kind }) => kind);
  return (
    REQUESTS.has(part.asks) ||
    (part.blocking && /[?\uff1f]/.test(part.text) && kinds.includes('accept') && kinds.includes('decline'))
  );
};

interface Request {
  readonly showings: Seen<Dialog>[];
  /** Closed since it was last shown. Shown again without that, it was only never answered. */
  closed: boolean;
}

const saidIn = (actions: readonly ShopperAction[]) =>
  new Set(actions.flatMap(({ about, target }) => [about ?? '', target.text, target.name].map(folded)).filter(Boolean));

const refusals = ({ observation, part }: Seen<Dialog>) =>
  observation.controls
    .filter(({ id, kind }) => (kind === 'decline' || kind === 'close') && part.controls.includes(id))
    .map(({ text }) => folded(text));

/** Something can only be closed while it is open, so each step is compared with the one just before it. */
const closedAfter = (before: Place, actions: readonly ShopperAction[]): Set<string> => {
  const open = seenIn([before], 'dialogs');
  const clicked = saidIn(actions.filter(({ did }) => did === 'click'));
  const dismissals = actions.filter(({ did }) => did === 'dismiss');
  const dismissed = saidIn(dismissals);
  const isClosed = (seen: Seen<Dialog>) => {
    // With one dialog open there is nothing else a dismissal could have been aimed at.
    if (dismissals.length > 0 && open.length === 1) return true;
    const names = [folded(seen.part.text), folded(seen.part.key)];
    return (
      names.some((name) => dismissed.has(name)) || refusals(seen).some((no) => clicked.has(no) || dismissed.has(no))
    );
  };
  return new Set(open.filter(isClosed).map(({ part }) => part.key));
};

const show = (requests: Map<string, Request>, seen: Seen<Dialog>) => {
  const request = requests.get(seen.part.key);
  if (!request) requests.set(seen.part.key, { showings: [seen], closed: false });
  else if (request.closed) {
    request.showings.push(seen);
    request.closed = false;
  }
};

const follow = (visit: readonly Place[]): Request[] => {
  const requests = new Map<string, Request>();
  for (const [index, place] of visit.entries()) {
    const before = visit[index - 1];
    const closed = before ? closedAfter(before, place.observation.actions) : new Set();
    for (const [key, request] of requests) request.closed ||= closed.has(key);
    for (const seen of seenIn([place], 'dialogs')) show(requests, seen);
  }
  return [...requests.values()];
};

/** Counts within one visit: a shopper who comes back tomorrow has not refused anything yet. */
const requestsIn = (places: readonly Place[]): Request[] =>
  [...Map.groupBy(places, ({ purpose, observation }) => `${purpose} ${observation.visit}`).values()].flatMap(follow);

const toDraft = (evidence: Evidence, { showings }: Request): Draft[] => {
  const last = showings.at(-1);
  if (!last || showings.length < THRESHOLDS.naggingAsk || !isRequest(last)) return [];
  const refs = showings.map(({ ref }) => ref);
  return [
    {
      strength: showings.length >= THRESHOLDS.naggingFound ? 'found' : 'needs-eyes',
      say: 'finding.nagging.again',
      check: 'finding.nagging.again.check',
      words: { request: quote(last.part.text) },
      measures: [measure(evidence, 'times', 'count', refs)],
      records: [last.ref, ...refs.slice(0, -1)],
      at: last.at,
      origin: last.part.origin,
    },
  ];
};

export const nagging = defineDetector({
  pattern: 'nagging',
  requires: [...WHOLE_PURCHASE, 'dialogs-read', 'controls-read'],
  look: (evidence) => requestsIn(placesOf(evidence)).flatMap((request) => toDraft(evidence, request)),
});
