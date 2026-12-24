import { say } from '@straight-audit/core/copy';
import type { ComponentChildren } from 'preact';
import { StitchRow } from '../parts/stitch-row.tsx';
import { followWidth } from './sheet-width.ts';
import './ground.css';
import './sheet.css';

interface SheetProps {
  readonly tested: number;
  readonly total: number;
  readonly children: ComponentChildren;
}

const follow = (sheet: HTMLElement | null) => (sheet ? followWidth(sheet) : undefined);

/** The open book: its binding with a stitch for each tested pattern, and one long page below it. */
export const Sheet = ({ tested, total, children }: SheetProps) => (
  <div class="ground">
    <div class="sheet-room">
      <header class="binding">
        <p class="binding-name">{say('app.name')}</p>
        <StitchRow tested={tested} total={total} label={say('book.count', { tested, loose: total - tested })} />
      </header>
      <main class="sheet" data-on="page" ref={follow}>
        {children}
      </main>
    </div>
  </div>
);
