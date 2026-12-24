// How the panel, the report and the library reach the worker and the shelf.
import type { FromDesk } from '../messages/from-desk.ts';
import { openTables } from '../store/database.ts';
import { createShelf, type Shelf } from '../store/shelf.ts';

export const DATABASE = 'straight-audit';

/** Only the worker writes. The pages read for themselves, so that large packs are not copied through a message. */
export const readShelf = (): Shelf => createShelf(openTables(indexedDB, DATABASE));

export const askWorker = async (message: FromDesk): Promise<void> => {
  await chrome.runtime.sendMessage(message);
};

const openPage = async (page: string): Promise<void> => {
  await chrome.tabs.create({ url: chrome.runtime.getURL(page) });
};
export const openReport = (book: string): Promise<void> => openPage(`report.html#${book}`);
export const openLibrary = (): Promise<void> => openPage('library.html');
