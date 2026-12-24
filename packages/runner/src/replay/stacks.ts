// Turns what the browser remembers about a node into the same answer capture gives.
import { readStack } from '@straight-audit/capture';
import type { Origin } from '@straight-audit/core';

/** The part of the debugging protocol's answer that is used here. */
export interface StackTrace {
  readonly callFrames: readonly { readonly url: string; readonly lineNumber: number; readonly columnNumber: number }[];
  readonly parent?: StackTrace;
}

const DEEPEST = 12;

/** The call itself first, then whatever had put it off to run later, such as a promise or a timer. */
const framesOf = (trace: StackTrace | undefined, depth = 0): StackTrace['callFrames'] =>
  trace === undefined || depth === DEEPEST ? [] : [...trace.callFrames, ...framesOf(trace.parent, depth + 1)];

/** Written as a browser prints a stack, so that one reader serves both ways of asking. */
const asText = (trace: StackTrace): string =>
  framesOf(trace)
    .filter(({ url }) => url !== '')
    .map(({ url, lineNumber, columnNumber }) => `at ${url}:${lineNumber + 1}:${columnNumber + 1}`)
    .join('\n');

/** `page` is the address of the document, whose own scripts are named after it. */
export const originFrom = (trace: StackTrace, page: string): Origin | null => {
  const chain = readStack(asText(trace), '', page);
  return chain.length === 0 ? null : { from: 'script', chain };
};
