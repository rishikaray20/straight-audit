// The browser's own functions, in the shape the worker asks for them.
import type { ToPage } from '../messages/to-page.ts';
import type { Pages } from './host.ts';

type Api = Pick<typeof chrome, 'permissions' | 'scripting' | 'tabs' | 'runtime'>;

const patternOf = (site: string) => `${site}/*`;
const SCRIPTS = ['straight-audit-hook', 'straight-audit-reader'];

/** Not `fetch`, which the extension's own policy forbids. */
export const toBlob = (dataUrl: string): Blob => {
  const [head = '', data = ''] = dataUrl.split(',');
  const bytes = Uint8Array.from(atob(data), (character) => character.charCodeAt(0));
  return new Blob([bytes], { type: /^data:([^;]+)/.exec(head)?.[1] ?? 'image/png' });
};

const whyNot = (error: unknown): 'refused' | 'busy' | 'gone' => {
  const words = error instanceof Error ? error.message : '';
  if (/MAX_CAPTURE_VISIBLE_TAB_CALLS_PER_SECOND/.test(words)) return 'busy';
  return /permission/i.test(words) ? 'refused' : 'gone';
};

const capturer =
  ({ tabs }: Api) =>
  async (tab: number): Promise<Blob | 'refused' | 'busy' | 'gone'> => {
    try {
      const { active, windowId } = await tabs.get(tab);
      // The picture is of whatever tab is in front, so another one in front must not be taken.
      if (!active) return 'gone';
      const image = await tabs.captureVisibleTab(windowId, { format: 'png' });
      return (await tabs.get(tab)).active ? toBlob(image) : 'gone';
    } catch (error) {
      return whyNot(error);
    }
  };

const reader = (matches: string[]): chrome.scripting.RegisteredContentScript[] => {
  const shared = { matches, allFrames: true, matchOriginAsFallback: true, persistAcrossSessions: false };
  const [hook = '', content = ''] = SCRIPTS;
  // In this order: the reader has to find the hook in place.
  return [
    { ...shared, id: hook, js: ['hook.js'], runAt: 'document_start', world: 'MAIN' },
    { ...shared, id: content, js: ['content.js'], runAt: 'document_start', world: 'ISOLATED' },
  ];
};

export const createPages = (api: Api): Pages => {
  const { permissions, scripting, tabs, runtime } = api;
  const takeOff = async () => {
    const there = await scripting.getRegisteredContentScripts({ ids: SCRIPTS });
    if (there.length > 0) await scripting.unregisterContentScripts({ ids: there.map(({ id }) => id) });
  };
  /** Only while it records, as the merchant was told. A site that was given for good cannot be given back. */
  const giveBack = (origins: string[]) => permissions.remove({ origins }).catch(() => false);
  return {
    send: (tab, request: ToPage, frame) =>
      frame === undefined ? tabs.sendMessage(tab, request) : tabs.sendMessage(tab, request, { frameId: frame }),
    may: (site) => permissions.contains({ origins: [patternOf(site)] }),
    async follow(sites) {
      await takeOff();
      await scripting.registerContentScripts(reader(sites.map(patternOf)));
    },
    join: async (tab) => {
      await scripting.executeScript({ target: { tabId: tab, allFrames: true }, files: ['content.js'] });
    },
    async leave(sites) {
      await takeOff();
      await giveBack(sites.map(patternOf));
    },
    async leaveAll() {
      await takeOff();
      await giveBack((await permissions.getAll()).origins ?? []);
    },
    reload: async (tab) => {
      await tabs.reload(tab);
    },
    capture: capturer(api),
    openReport: async (book) => {
      await tabs.create({ url: runtime.getURL(`report.html#${book}`) });
    },
  };
};
