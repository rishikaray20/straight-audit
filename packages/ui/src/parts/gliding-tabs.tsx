import { followChosen } from './glide.ts';
import './gliding-tabs.css';

export interface TabOption<Id extends string> {
  readonly id: Id;
  readonly label: string;
}
interface GlidingTabsProps<Id extends string> {
  /** What is being chosen, for people who hear the page. */
  readonly label: string;
  readonly options: readonly TabOption<Id>[];
  readonly chosen: Id;
  readonly onChoose: (id: Id) => void;
  /** A red pill between filters, or a yellow tag under the current step. */
  readonly look: 'pill' | 'tag';
}

const STEP_BY_KEY: Readonly<Record<string, (index: number, count: number) => number>> = {
  ArrowRight: (index, count) => (index + 1) % count,
  ArrowDown: (index, count) => (index + 1) % count,
  ArrowLeft: (index, count) => (index - 1 + count) % count,
  ArrowUp: (index, count) => (index - 1 + count) % count,
  Home: () => 0,
  End: (_, count) => count - 1,
};

/** The option a key leads to, or null when the key means nothing here. */
export const stepByKey = (key: string, index: number, count: number): number | null =>
  STEP_BY_KEY[key]?.(index, count) ?? null;

export const GlidingTabs = <Id extends string>({ label, options, chosen, onChoose, look }: GlidingTabsProps<Id>) => {
  const onKeyDown = (event: KeyboardEvent & { readonly currentTarget: HTMLElement }) => {
    const index = options.findIndex(({ id }) => id === chosen);
    const next = stepByKey(event.key, index, options.length);
    const option = next === null ? undefined : options[next];
    if (!option) return;
    event.preventDefault();
    onChoose(option.id);
    event.currentTarget.querySelector<HTMLElement>(`[data-option="${CSS.escape(option.id)}"]`)?.focus();
  };
  return (
    <div
      class="tabs"
      role="radiogroup"
      aria-label={label}
      data-look={look}
      onKeyDown={onKeyDown}
      // A new function each time, so the marker follows whenever the choice is drawn again.
      ref={(group) => (group ? followChosen(group) : undefined)}
    >
      <span class="tabs-marker" aria-hidden="true" />
      {options.map((option) => (
        // biome-ignore lint/a11y/useSemanticElements: a radio input cannot hold a label that glides
        <button
          key={option.id}
          type="button"
          role="radio"
          aria-checked={option.id === chosen}
          tabIndex={option.id === chosen ? 0 : -1}
          data-option={option.id}
          onClick={() => onChoose(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
};
