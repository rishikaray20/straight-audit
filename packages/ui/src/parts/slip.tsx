import type { Paise } from '@straight-audit/core';
import { Amount } from './amount.tsx';
import './slip.css';

export interface SlipProps {
  /** Names the slip for whatever moves it. It becomes `data-slip`. */
  readonly id: string;
  readonly amount: Paise;
  /** One plain sentence about what was added. */
  readonly says: string;
  /** One sentence that names who put it there. */
  readonly by: string;
}

/** A slip of yellow paper that hangs from a knot. It is ordinary text, moved with `transform`. */
export const Slip = ({ id, amount, says, by }: SlipProps) => (
  <article class="slip" data-slip={id} data-on="page">
    <span class="slip-string" aria-hidden="true" />
    <div class="slip-paper">
      <strong class="slip-amount">
        <Amount value={amount} as="added" />
      </strong>
      <p class="slip-says">{says}</p>
      <p class="slip-by">{by}</p>
    </div>
  </article>
);
