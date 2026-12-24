import type { Paise, Verdict } from '@straight-audit/core';
import { type ComponentChildren, render } from 'preact';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  Amount,
  GlidingTabs,
  glideFrames,
  leanOver,
  Mark,
  PrimaryButton,
  PrimaryLink,
  Slip,
  StitchRow,
  stepByKey,
  ThreadToggle,
} from '../../src/parts/index.ts';
import '../../src/tokens.css';

const rupees = (amount: number) => (amount * 100) as Paise;
const host = document.createElement('div');
document.body.append(host);
const show = (view: ComponentChildren) => render(view, host);
const find = <T extends Element = HTMLElement>(selector: string): T => {
  const element = host.querySelector<T>(selector);
  if (!element) throw new Error(`nothing matches ${selector}`);
  return element;
};
afterEach(() => render(null, host));

describe('amount', () => {
  test('is one piece of text to a reader, and keeps its width when digits change', () => {
    show(<Amount value={rupees(1427)} />);
    expect(find('.amount-text').textContent).toBe('\u20b91,427');
    expect(find('.amount-drawn').getAttribute('aria-hidden')).toBe('true');
    const width = find('.amount').offsetWidth;
    show(<Amount value={rupees(1111)} />);
    expect(find('.amount').offsetWidth).toBe(width);
  });
  test('shows an addition with its sign', () => {
    show(<Amount value={rupees(99)} as="added" />);
    expect(find('.amount-text').textContent).toBe('+\u20b999');
  });
});

describe('marks', () => {
  test.each<[Verdict, number]>([
    ['found', 1],
    ['needs-eyes', 1],
    ['straight', 0],
    ['loose-end', 0],
  ])('%s has its own shape', (verdict, crossings) => {
    show(<Mark verdict={verdict} />);
    expect(find('.mark').getAttribute('aria-hidden')).toBe('true');
    expect(find('.cord').querySelectorAll('.cord-outline').length > 1).toBe(crossings > 0);
    expect(host.querySelector('.mark-fray') !== null).toBe(verdict === 'loose-end');
  });
});

describe('slip', () => {
  test('shows hostile text as the text it is', () => {
    const says = '<img src=x onerror=alert(1)>';
    show(<Slip id="s1" amount={rupees(29)} says={says} by="Put there by checkout-fees.js." />);
    expect(find('.slip').dataset.slip).toBe('s1');
    expect(find('.slip-says').textContent).toBe(says);
    expect(host.querySelector('img')).toBeNull();
  });
  test('does not let a long file name run out of the paper', () => {
    show(<Slip id="s1" amount={rupees(29)} says="Fee." by={`Put there by ${'checkout'.repeat(12)}.js.`} />);
    expect(find('.slip-paper').scrollWidth).toBeLessThanOrEqual(find('.slip-paper').clientWidth);
  });
});

describe('primary button', () => {
  const box = { left: 100, top: 100, width: 200, height: 60 };
  const move = (x: number, y: number, pointerType = 'mouse') =>
    document.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, pointerType }));

  test('leans at most 22% of the way, and only within 70 px', () => {
    expect(leanOver(box, { x: 300, y: 130 })).toEqual({ x: 22, y: 0 });
    expect(leanOver(box, { x: 200, y: 80 })).toEqual({ x: 0, y: -11 });
    expect(leanOver(box, { x: 371, y: 130 })).toEqual({ x: 0, y: 0 });
  });

  test('moves its face, never the button, and springs back', () => {
    const onPress = vi.fn();
    show(<PrimaryButton label="Pull it straight" onPress={onPress} />);
    const button = find<HTMLButtonElement>('button');
    const before = button.getBoundingClientRect();
    move(before.right + 20, before.bottom + 20, 'touch');
    expect(button.hasAttribute('data-leaning')).toBe(false);
    move(before.right + 20, before.bottom + 20);
    expect(find('.primary-face').style.translate).not.toBe('');
    expect(button.getBoundingClientRect()).toEqual(before);
    move(before.right + 400, 900);
    expect(find('.primary-face').style.translate).toBe('');
    button.click();
    expect(onPress).toHaveBeenCalledOnce();
  });

  test('stays still in the side panel, and stops listening once it is gone', () => {
    show(<PrimaryButton label="Record" onPress={() => {}} feel="still" />);
    const { right, top } = find('button').getBoundingClientRect();
    move(right, top);
    expect(find('.primary-face').style.translate).toBe('');
    show(<PrimaryLink label="Get it" href="#there" />);
    const face = find('.primary-face');
    render(null, host);
    move(right, top);
    expect(face.style.translate).toBe('');
  });
});

describe('toggle', () => {
  test('is a switch with a name, big enough for a finger', () => {
    const onChange = vi.fn();
    show(<ThreadToggle on label="Keep what a.js added" onChange={onChange} />);
    const button = find<HTMLButtonElement>('[role="switch"]');
    expect(button.getAttribute('aria-checked')).toBe('true');
    expect(button.getAttribute('aria-label')).toBe('Keep what a.js added');
    expect(button.offsetHeight).toBeGreaterThanOrEqual(44);
    button.click();
    expect(onChange).toHaveBeenCalledWith(false);
    expect(find('.toggle-bead').getAnimations().length).toBeGreaterThan(0);
  });
});

describe('gliding tabs', () => {
  const options = [
    { id: 'all', label: 'All 13' },
    { id: 'found', label: 'Found 2' },
    { id: 'loose', label: 'Loose ends 4' },
  ] as const;
  type Id = (typeof options)[number]['id'];
  const draw = (chosen: Id, onChoose: (id: Id) => void = () => {}) =>
    show(<GlidingTabs label="Show" options={options} chosen={chosen} onChoose={onChoose} look="pill" />);
  const markerBox = () => find('.tabs-marker').getBoundingClientRect();
  const boxOf = (id: Id) => find(`[data-option="${id}"]`).getBoundingClientRect();

  test('the marker stretches over both options on its way', () => {
    expect(glideFrames({ start: 0, size: 50, top: 0 }, { start: 120, size: 80, top: 0 })).toEqual([
      { start: 0, size: 50, top: 0 },
      { start: 0, size: 200, top: 0 },
      { start: 120, size: 80, top: 0 },
    ]);
  });

  test('the marker goes straight to an option on another row', async () => {
    const [, middle] = glideFrames({ start: 0, size: 50, top: 0 }, { start: 120, size: 80, top: 46 });
    expect(middle).toEqual({ start: 60, size: 65, top: 23 });
    host.style.width = '120px';
    draw('all');
    draw('loose');
    await find('.tabs-marker').getAnimations().at(-1)?.finished;
    expect(boxOf('loose').top).toBeGreaterThan(boxOf('all').top);
    expect(markerBox().top).toBeCloseTo(boxOf('loose').top, 0);
    host.style.width = '';
  });

  test('starts under the chosen option and glides to the next', async () => {
    draw('all');
    expect(markerBox().width).toBeCloseTo(boxOf('all').width, 0);
    expect(find('.tabs-marker').getAnimations()).toHaveLength(0);
    draw('loose');
    const [glide] = find('.tabs-marker').getAnimations();
    expect(glide).toBeDefined();
    draw('found');
    const last = find('.tabs-marker').getAnimations().at(-1);
    await last?.finished;
    expect(markerBox().left).toBeCloseTo(boxOf('found').left, 0);
  });

  test('works with the arrow keys and holds one place in the tab order', () => {
    const chosen: Id[] = [];
    draw('all', (id) => chosen.push(id));
    const press = (key: string) =>
      find('[aria-checked="true"]').dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
      );
    press('ArrowLeft');
    press('End');
    press('ArrowRight');
    press('x');
    expect(chosen).toEqual(['loose', 'loose', 'found']);
    expect(document.activeElement).toBe(find('[data-option="found"]'));
    expect(host.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
    find('[data-option="found"]').click();
    expect(chosen.at(-1)).toBe('found');
  });

  test('knows where each key leads', () => {
    expect(['ArrowDown', 'ArrowUp', 'Home', 'End', 'a'].map((key) => stepByKey(key, 1, 4))).toEqual([2, 0, 0, 3, null]);
  });
});

describe('stitches', () => {
  test('are sewn only for what was tested, and say so', () => {
    show(<StitchRow tested={9} total={13} label="Nine tested. Four loose ends." />);
    expect(host.querySelectorAll('.stitch')).toHaveLength(13);
    expect(host.querySelectorAll('.stitch[data-sewn]')).toHaveLength(9);
    expect(host.querySelectorAll('.stitch[data-tight]')).toHaveLength(3);
    expect(find('[role="img"]').getAttribute('aria-label')).toBe('Nine tested. Four loose ends.');
  });
});
