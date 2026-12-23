// The part of the hook that lives in the page's own world. It is all the extension puts there, so it
// brings nothing else with it.
import { answerQuestions } from './channel.ts';
import { installHook } from './hook.ts';
import { createRecords, type Trace } from './records.ts';

type Win = Window & typeof globalThis;

/** A page may format stacks its own way, for its error reports. This reads the plain text and leaves no trace. */
const plainStack = (win: Win, trace: Trace): string => {
  const { Error: PageError } = win;
  const theirs = Object.getOwnPropertyDescriptor(PageError, 'prepareStackTrace');
  try {
    if (theirs) Object.defineProperty(PageError, 'prepareStackTrace', { value: undefined, configurable: true });
    return typeof trace.stack === 'string' ? trace.stack : '';
  } catch {
    return '';
  } finally {
    if (theirs?.configurable) Object.defineProperty(PageError, 'prepareStackTrace', theirs);
  }
};

/** Starts recording. The answer is a stack, or null for a node that came with the page. */
export const watchPage = (win: Win) => {
  const records = createRecords();
  installHook(win, records);
  return (node: Node): string | null => {
    const trace = records.traceOf(node);
    return trace && plainStack(win, trace);
  };
};

/** The same hook for the extension, answering its content script through events. */
export const installLinkedHook = (win: Win): void => {
  answerQuestions(win, watchPage(win));
};
