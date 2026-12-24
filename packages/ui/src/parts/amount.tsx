import { formatRupees, type Paise } from '@straight-audit/core';
import './amount.css';

interface AmountProps {
  readonly value: Paise;
  /** `added` puts a plus sign in front. */
  readonly as?: 'price' | 'added';
}

const isDigit = (character: string) => character >= '0' && character <= '9';

/** A large rupee amount. Rozha One has no figures of equal width, so each digit gets a slot of its own
 *  and the amount does not shift when it changes. Read aloud and copied, it is one piece of text. */
export const Amount = ({ value, as = 'price' }: AmountProps) => {
  const text = `${as === 'added' ? '+' : ''}${formatRupees(value)}`;
  const characters = [...text];
  return (
    <span class="amount">
      <span class="amount-text">{text}</span>
      <span class="amount-drawn" aria-hidden="true">
        {characters.map((character, index) => {
          const place = characters.length - index;
          return (
            <span key={`${place}:${character}`} class={isDigit(character) ? 'amount-digit' : 'amount-sign'}>
              {character}
            </span>
          );
        })}
      </span>
    </span>
  );
};
