import { effect, signal } from '@preact/signals';
import { PATTERNS } from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import { StitchRow } from '@straight-audit/ui';
import { type ComponentChildren, render } from 'preact';
import { ApartScene } from '../apart/apart-scene.tsx';
import { BookScene } from '../ledger/book-scene.tsx';
import { countOf, toRows } from '../ledger/rows.ts';
import { RELEASES } from '../links.ts';
import '../styles/site.css';
import '../styles/home.css';
import '../styles/apart.css';
import '../styles/book.css';
import '../styles/rest.css';
import { type Assess, createDemo, type Demo } from './demo.ts';
import { loadAudit } from './live.ts';
import { followShop } from './shop-frame.ts';
import { PriceStrip, StepTabs, ThreadScene } from './thread-scene.tsx';
import { followScroll, pullInSight } from './tour.ts';
import { createView, WIDE } from './view.ts';

const find = <T extends HTMLElement>(id: string, kind: new () => T): T => {
  const element = document.getElementById(id);
  if (!(element instanceof kind)) throw new Error(`#${id} is missing from the page`);
  return element;
};

const audit = signal<Assess | null>(null);
const demo = createDemo({
  assess: (dossier) => audit.value?.(dossier) ?? null,
  now: () => new Date(),
  wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
});
const view = createView();

const Binding = ({ demo: { assessment } }: { readonly demo: Demo }) => {
  const rows = assessment.value ? toRows(assessment.value) : [];
  const loose = countOf(rows, 'loose-end');
  const tested = rows.length - loose;
  return <StitchRow tested={tested} total={PATTERNS.length} label={say('book.count', { tested, loose })} />;
};
const Apart = () => (demo.story.value ? <ApartScene story={demo.story.value} view={view} /> : null);

const mount = (id: string, scene: ComponentChildren) => {
  const host = find(id, HTMLElement);
  host.replaceChildren();
  render(scene, host);
};

const watchWindow = () => {
  const wide = matchMedia(WIDE);
  const pin = find('apart-pin', HTMLElement);
  const fit = () => {
    view.wide.value = wide.matches;
    // A scene taller than the window is pinned further up, so that more of its labels are in sight.
    pin.parentElement?.style.setProperty('--pin-height', `${pin.offsetHeight}px`);
    pin.parentElement?.style.setProperty('--lede-height', `${find('layers', HTMLElement).offsetTop}px`);
    const room = wide.matches ? pin : (pin.querySelector('.world') ?? pin);
    view.room.value = { width: room.clientWidth, height: room.clientHeight };
  };
  wide.addEventListener('change', fit);
  new ResizeObserver(fit).observe(pin);
  effect(() => {
    if (demo.story.value) fit();
  });
  fit();
};

watchWindow();
mount('binding', <Binding demo={demo} />);
mount('steps', <StepTabs demo={demo} />);
const pull = () => {
  view.table.value = false;
  pullInSight(find('thread', HTMLElement), demo.pull);
};
mount('thread', <ThreadScene demo={demo} view={view} onPull={pull} />);
mount('strip', <PriceStrip demo={demo} view={view} onPull={pull} />);
mount('layers', <Apart />);
mount('book', <BookScene demo={demo} view={view} installAt={RELEASES} />);
followScroll({
  tour: find('tour', HTMLElement),
  thread: find('shopping', HTMLElement),
  apart: find('apart', HTMLElement),
  onLeave: demo.finish,
});
/** Nothing on the first screen waits for the audit. It reads what the shopper did before it came. */
const fetchAudit = async () => {
  audit.value = await loadAudit();
};
if (document.readyState === 'complete') void fetchAudit();
else addEventListener('load', () => void fetchAudit(), { once: true });
const frame = find('shop', HTMLIFrameElement);
followShop(frame, frame.src, { opened: demo.opened, stepped: demo.stepped, paid: demo.pull });
