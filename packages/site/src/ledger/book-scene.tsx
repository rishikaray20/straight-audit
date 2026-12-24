import { PATTERNS } from '@straight-audit/core';
import type { ComponentChildren } from 'preact';
import type { Demo } from '../journey/demo.ts';
import type { View } from '../journey/view.ts';
import { LedgerPage } from './ledger-page.tsx';
import { countOf, toRows } from './rows.ts';
import { TiedBook } from './tied-book.tsx';

interface BookSceneProps {
  readonly demo: Demo;
  readonly view: View;
  readonly installAt: string;
}

interface ShutterProps {
  readonly view: View;
  /** The page of the book. */
  readonly children: ComponentChildren;
  /** What lies there once the book is shut. */
  readonly shut: ComponentChildren;
}

/** Shuts and opens. It reads that state alone, so the page is not drawn again while it is closing. */
const Shutter = ({ view, children, shut }: ShutterProps) => (
  <div class="book" data-tied={view.tied.value ? '' : undefined}>
    <div class="book-open" inert={view.tied.value}>
      {children}
    </div>
    {view.tied.value && shut}
  </div>
);

/** The ledger page, then the tied book in the same place. */
export const BookScene = ({ demo, view, installAt }: BookSceneProps) => {
  const assessment = demo.assessment.value;
  const story = demo.story.value;
  if (!assessment || !story) return null;
  const tie = () => {
    view.tied.value = true;
  };
  const untie = () => {
    view.tied.value = false;
    requestAnimationFrame(() => document.querySelector<HTMLElement>('.page-foot button')?.focus());
  };
  const loose = countOf(toRows(assessment), 'loose-end');
  const shut = (
    <TiedBook
      story={story}
      tested={PATTERNS.length - loose}
      loose={loose}
      total={PATTERNS.length}
      onUntie={untie}
      installAt={installAt}
      wide={view.wide.value}
    />
  );
  return (
    <Shutter view={view} shut={shut}>
      <LedgerPage assessment={assessment} view={view} onTie={tie} />
    </Shutter>
  );
};
