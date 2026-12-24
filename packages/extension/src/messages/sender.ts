// Who sent a message. The browser fills this in, so it cannot be forged by a page.

export interface Sender {
  readonly id?: string | undefined;
  readonly url?: string | undefined;
  readonly origin?: string | undefined;
  readonly frameId?: number | undefined;
  readonly documentId?: string | undefined;
  readonly tab?: { readonly id?: number | undefined; readonly url?: string | undefined } | undefined;
}

/** This extension, as the browser names it. `root` is the start of the address of each of its pages. */
export interface Self {
  readonly id: string;
  readonly root: string;
}

/** The panel, the report or the library. A content script has the address of its page, so it is not one. */
export const isDesk = (sender: Sender, self: Self): boolean =>
  sender.id === self.id && (sender.url?.startsWith(self.root) ?? false);

export interface PageSource {
  readonly frame: number;
  readonly document: string;
  readonly origin: string;
  readonly address: string;
}

interface Expected {
  readonly tab: number;
  readonly origins: readonly string[];
}

/** A page of the tab that is being recorded, on a site the merchant allowed. Anybody else is not heard. */
export const pageSource = (sender: Sender, self: Self, { tab, origins }: Expected): PageSource | null => {
  const { frameId: frame, documentId: document, origin, url } = sender;
  if (sender.id !== self.id || sender.tab?.id !== tab) return null;
  if (frame === undefined || document === undefined || origin === undefined || !origins.includes(origin)) return null;
  // A single-page shop changes its address without loading, and only the tab knows about that.
  const address = frame === 0 ? (sender.tab.url ?? url) : url;
  return address === undefined ? null : { frame, document, origin, address };
};
