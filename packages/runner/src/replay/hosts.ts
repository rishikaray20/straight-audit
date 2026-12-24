// The runner opens only the hosts the merchant listed. The browser stops at every document it is about to ask
// for, each hop of a redirect included, and goes on only when the host is on the list.
import type { CDPSession, Page } from 'playwright';

/** A host is compared with its port, so "localhost:4600" does not let the runner into another service. */
export const isListed = (hosts: readonly string[], address: string): boolean => {
  if (!URL.canParse(address)) return false;
  const { protocol, host } = new URL(address);
  return /^https?:$/.test(protocol) && hosts.some((listed) => listed.toLowerCase() === host);
};

/** Where a page is that has not been asked for anywhere. */
const isNowhere = (address: string) => address === '' || address.startsWith('about:');

export const mayStay = (hosts: readonly string[], address: string): boolean =>
  isNowhere(address) || isListed(hosts, address);

/** The host alone. The rest of an address can carry tokens, so it is never printed. */
export const hostOf = (address: string): string => (URL.canParse(address) ? new URL(address).host : '');

export interface Gate {
  /** The first host that was refused since the last time this was asked. */
  readonly refused: () => string | null;
}

/**
 * Frames of other companies are let through, as in any browser: a shop without them would be another shop.
 * They are never read and nothing in them is ever used, unless their host is listed too.
 */
export const guardHosts = async (page: Page, session: CDPSession, hosts: readonly string[]): Promise<Gate> => {
  let refused: string | null = null;
  const { frameTree } = await session.send('Page.getFrameTree');
  const answer = async (id: string, isAllowed: boolean) => {
    if (isAllowed) await session.send('Fetch.continueRequest', { requestId: id });
    else await session.send('Fetch.failRequest', { requestId: id, errorReason: 'BlockedByClient' });
  };
  session.on('Fetch.requestPaused', ({ requestId, request, frameId }) => {
    const isAllowed = frameId !== frameTree.frame.id || isListed(hosts, request.url);
    if (!isAllowed) refused ??= hostOf(request.url);
    // The page can be closed while an answer is on its way. Then there is nobody left to answer.
    answer(requestId, isAllowed).catch(() => undefined);
  });
  await session.send('Fetch.enable', { patterns: [{ resourceType: 'Document', requestStage: 'Request' }] });
  return {
    refused() {
      const last = refused ?? (mayStay(hosts, page.url()) ? null : hostOf(page.url()));
      refused = null;
      return last;
    },
  };
};
