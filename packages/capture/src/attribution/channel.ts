// The extension's script and the page's scripts share the page but no variables, so the hook answers
// questions through events. The name of the event is random and is agreed before any page script runs.
import { uncurried } from '../page/dom.ts';

const HELLO = 'straight-audit:hello';
const answerName = (channel: string) => `${channel}:answer`;

/** What the hook knows: a stack, `null` when the element came with the page. */
export type Ask = (node: Node) => string | null;

const FROM_PAGE = 'page';
const FROM_SCRIPT = 'script\n';

type Win = Window & typeof globalThis;

/** The page's side. The browser's own functions are kept, because a page may replace them later. */
export const answerQuestions = (win: Win, ask: Ask): void => {
  const { CustomEvent: PageEvent } = win;
  const listen = win.addEventListener.bind(win);
  const send = win.dispatchEvent.bind(win);
  const pathOf = uncurried<(self: Event) => EventTarget[]>(win.Event.prototype.composedPath);

  const answer = (channel: string) => (event: Event) => {
    event.stopImmediatePropagation();
    const [node] = pathOf(event);
    const stack = ask(node as Node);
    send(new PageEvent(answerName(channel), { detail: stack === null ? FROM_PAGE : FROM_SCRIPT + stack }));
  };
  // Only the first hello counts: the extension's script runs before any script of the page.
  listen(
    HELLO,
    (event) => {
      const channel: unknown = (event as CustomEvent).detail;
      if (typeof channel === 'string' && channel !== '') listen(channel, answer(channel), { capture: true });
    },
    { once: true },
  );
};

/** `undefined` means nobody answered: the hook is not there, or the page fought it. */
export const openChannel = (win: Win, channel: string): ((node: Node) => string | null | undefined) => {
  let heard: unknown;
  win.addEventListener(answerName(channel), (event) => {
    heard = (event as CustomEvent).detail;
  });
  win.dispatchEvent(new CustomEvent(HELLO, { detail: channel }));
  return (node) => {
    heard = undefined;
    node.dispatchEvent(new CustomEvent(channel, { composed: true }));
    if (typeof heard !== 'string') return undefined;
    if (heard === FROM_PAGE) return null;
    return heard.startsWith(FROM_SCRIPT) ? heard.slice(FROM_SCRIPT.length) : undefined;
  };
};

export const randomChannel = (): string =>
  `x${Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) => part.toString(36)).join('')}`;
