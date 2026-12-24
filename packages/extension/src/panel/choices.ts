// What each button of the panel does. The browser's own question has to be asked in the press itself.
import type { PanelActions } from '@straight-audit/ui';
import type { FromDesk } from '../messages/from-desk.ts';
import { siteOf } from '../recording/address.ts';
import type { PanelFacts } from './present.ts';

export interface PanelDesk {
  readonly facts: () => PanelFacts & { readonly window: number };
  readonly ask: (message: FromDesk) => Promise<void>;
  /** The browser's own question. It answers with what the merchant said. */
  readonly permit: (site: string) => Promise<boolean>;
  readonly wish: (wantsToRecord: boolean) => void;
  readonly openReport: (book: string) => Promise<void>;
  readonly openLibrary: () => Promise<void>;
}

const allowSite = async ({ facts, ask, permit, wish }: PanelDesk) => {
  const { recording, tab, window } = facts();
  const site = recording ? recording.ask?.origin : siteOf(tab?.address);
  if (!site) return;
  const isAllowed = await permit(site);
  if (recording) return ask({ ask: isAllowed ? 'allow' : 'refuse' });
  if (isAllowed && tab) await ask({ ask: 'start', tab: tab.id, window, site });
  wish(false);
};

export const createChoices = (desk: PanelDesk): PanelActions => {
  const { facts, ask, wish } = desk;
  const run = (work: () => Promise<void>) => () => void work();
  return {
    onRecord: run(async () => {
      // A result that was read makes room for the next journey.
      if (facts().outcome) await ask({ ask: 'dismiss' });
      wish(true);
    }),
    onAllow: run(() => allowSite(desk)),
    onNotNow: run(async () => (facts().recording ? ask({ ask: 'refuse' }) : wish(false))),
    onFinish: run(() => ask({ ask: 'finish' })),
    onDiscard: run(() => ask({ ask: 'discard' })),
    onGoOn: run(() => ask({ ask: 'goOn' })),
    onOpenReport: run(async () => {
      const book = facts().outcome?.book;
      if (book) await desk.openReport(book);
      await ask({ ask: 'dismiss' });
    }),
    onLibrary: run(async () => {
      await desk.openLibrary();
      if (facts().outcome) await ask({ ask: 'dismiss' });
    }),
  };
};
