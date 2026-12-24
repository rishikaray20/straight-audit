// The last word before money moves. It hears each press first, before any script of the page, at the moment it
// happens. A button that was renamed after the runner looked at it is therefore read as it is now.
import { refusalOf } from '../paying.ts';
import { closedIn, type Known, NOTHING_KNOWN, tellOf } from './controls.ts';

const PRESSES = [
  ...['pointerdown', 'mousedown', 'touchstart', 'pointerup', 'mouseup', 'touchend'],
  ...['click', 'auxclick', 'dblclick'],
];
const KEYS = new Set(['Enter', ' ']);
const SENDS = 'button:not([type="button"]):not([type="reset"]), input[type="submit"], input[type="image"]';

const { preventDefault, stopImmediatePropagation, composedPath } = Event.prototype;

/** A page can hold a box around the thing that was hit. The first element on the way is what a finger is on. */
const hitBy = (event: Event): Element | null => {
  const [hit] = Reflect.apply(composedPath, event, []) as EventTarget[];
  return hit instanceof Element ? hit : null;
};

const isField = (element: Element) =>
  element.matches('input:not([type="submit"]):not([type="button"]):not([type="image"]), textarea, select');

/** The button a form would be sent with, or all its buttons when none is marked for sending. */
const sendersOf = (form: Element, submitter: Element | null): Element[] => {
  if (submitter) return [submitter];
  const [first] = form.querySelectorAll(SENDS);
  return first ? [first] : [...form.querySelectorAll('button')];
};

export interface Guard {
  readonly stopped: () => string[];
}

export const installGuard = (win: Window, known: (hit: Element) => Known = () => NOTHING_KNOWN): Guard => {
  const stopped: string[] = [];
  const stopIf = (event: Event, elements: readonly Element[]) => {
    for (const element of elements) {
      const refusal = refusalOf({ ...tellOf(element, known(element)), holds: closedIn(element) });
      if (refusal === null) continue;
      Reflect.apply(preventDefault, event, []);
      Reflect.apply(stopImmediatePropagation, event, []);
      if (!stopped.includes(refusal)) stopped.push(refusal);
      return;
    }
  };
  const first = { capture: true, passive: false };
  const onPress = (event: Event) => {
    const hit = hitBy(event);
    if (hit) stopIf(event, [hit]);
  };
  for (const name of PRESSES) win.addEventListener(name, onPress, first);
  win.addEventListener(
    'keydown',
    (event) => {
      const hit = hitBy(event);
      if (!hit || !KEYS.has(event.key)) return;
      if (!isField(hit)) stopIf(event, [hit]);
      else if (event.key === 'Enter' && hit instanceof HTMLInputElement && hit.form)
        stopIf(event, sendersOf(hit.form, null));
    },
    first,
  );
  win.addEventListener(
    'submit',
    (event) => {
      if (event.target instanceof Element) stopIf(event, sendersOf(event.target, (event as SubmitEvent).submitter));
    },
    first,
  );
  return { stopped: () => [...stopped] };
};
