import type { Signal } from '@preact/signals';
import { formatRupees, type Paise, type PriceRow } from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import { isFrom, type Layer } from '../journey/story.ts';

/** Rows are told apart by what they say, because the page is drawn from the same facts as the report. */
export const rowKey = ({ label, amount }: Pick<PriceRow, 'label' | 'amount'>) => `${label}:${amount}`;

const sameTops = (left: ReadonlyMap<string, number>, right: ReadonlyMap<string, number>) =>
  left.size === right.size && [...left].every(([key, top]) => right.get(key) === top);

/** Notes where each row was drawn. The sheets and the cords are placed from this. */
export const measureTops = (tops: Signal<ReadonlyMap<string, number>>) => (page: HTMLElement) => {
  const rows = [...page.querySelectorAll<HTMLElement>('[data-key]')];
  const found = new Map(rows.map((row) => [row.dataset.key ?? '', row.offsetTop]));
  if (!sameTops(found, tops.peek())) tops.value = found;
};

interface PayPageProps {
  readonly rows: readonly PriceRow[];
  readonly layers: readonly Layer[];
  readonly total: Paise;
  readonly onDrawn: (page: HTMLElement) => void;
}

const WAYS = ['shop.upi', 'shop.card', 'shop.cash'] as const;

/** The practice shop's payment page, drawn again from what was recorded. A row that a script added is
 *  left out of it as an empty place, because it lies on that script's sheet. */
export const PayPage = ({ rows, layers, total, onDrawn }: PayPageProps) => (
  <div
    class="sheet-in kapas"
    ref={(page) => {
      if (page) onDrawn(page);
    }}
  >
    <div class="kapas-bar">
      <strong>{say('shop.name')}</strong>
      <span>{say('shop.bag')}</span>
    </div>
    <div class="kapas-step">
      <p class="kapas-title">{say('shop.pay')}</p>
      <div class="kapas-choices">
        {WAYS.map((way, index) => (
          <span key={way} class="kapas-way" data-chosen={index === 0 ? '' : undefined}>
            {say(way)}
          </span>
        ))}
      </div>
      <div class="kapas-bill">
        {rows.map((row, index) => (
          <div
            key={rowKey(row)}
            class="kapas-row"
            data-key={rowKey(row)}
            data-lifted={layers.some((layer) => isFrom(row, layer)) ? '' : undefined}
          >
            <span>
              {index === 0 && <img src={`${import.meta.env.BASE_URL}shop/kurta.svg`} width="40" height="40" alt="" />}
              {row.label}
            </span>
            <b>{row.shown}</b>
          </div>
        ))}
        <div class="kapas-row kapas-total">
          <span>{say('shop.total')}</span>
          <b>{formatRupees(total)}</b>
        </div>
      </div>
    </div>
    <span class="kapas-next">{say('shop.stop')}</span>
  </div>
);
