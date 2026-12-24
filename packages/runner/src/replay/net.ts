// Counts what a page is still waiting for. Pictures and fonts change nothing that is read, so they are left out.
import type { BrowserContext, Request } from 'playwright';

const MATTERS = new Set(['document', 'script', 'stylesheet', 'xhr', 'fetch']);

export interface Net {
  readonly isQuiet: () => boolean;
  /** Resolves when no answer is outstanding, or after `longest` milliseconds. */
  readonly quiet: (longest: number) => Promise<void>;
}

export const watchNet = (context: BrowserContext): Net => {
  const open = new Set<Request>();
  const waiting = new Set<() => void>();
  const end = (request: Request) => {
    open.delete(request);
    if (open.size > 0) return;
    for (const wake of waiting) wake();
    waiting.clear();
  };
  context.on('request', (request) => {
    if (MATTERS.has(request.resourceType())) open.add(request);
  });
  context.on('requestfinished', end);
  context.on('requestfailed', end);
  return {
    isQuiet: () => open.size === 0,
    quiet: (longest) =>
      new Promise((done) => {
        if (open.size === 0) return done();
        const late = setTimeout(() => {
          // An answer that never comes, such as an open event stream, must not hold up every later step.
          open.clear();
          done();
        }, longest);
        waiting.add(() => {
          clearTimeout(late);
          done();
        });
      }),
  };
};
