// Where the worker meets the browser. Every listener is added at once, because the browser starts the worker
// again for the event it was stopped before.
import { paintOut } from '@straight-audit/capture';
import { DATABASE } from '../desk/ask.ts';
import { openTables } from '../store/database.ts';
import { createSession } from '../store/session.ts';
import { sha256 } from '../store/sha256.ts';
import { createShelf } from '../store/shelf.ts';
import { createPages } from './browser.ts';
import { createWorker } from './worker.ts';

const randomHex = (digits: number) =>
  Array.from(crypto.getRandomValues(new Uint8Array(Math.ceil(digits / 2))), (byte) =>
    byte.toString(16).padStart(2, '0'),
  )
    .join('')
    .slice(0, digits);

const worker = createWorker(
  {
    now: () => new Date().toISOString(),
    random: randomHex,
    session: createSession(chrome.storage.session),
    shelf: createShelf(openTables(indexedDB, DATABASE)),
    pages: createPages(chrome),
    paint: paintOut,
    wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    sha256,
    version: chrome.runtime.getManifest().version,
  },
  { id: chrome.runtime.id, root: chrome.runtime.getURL('') },
);

chrome.action.onClicked.addListener(({ id, windowId, url }) => {
  // Asked for before anything waits: the browser opens the panel only as part of the press.
  void chrome.sidePanel.open({ windowId });
  if (id !== undefined) void worker.pressed({ tab: id, window: windowId, address: url });
});
chrome.runtime.onMessage.addListener((message: unknown, sender, reply) => {
  void worker.message(message, sender).then(reply);
  return true;
});
chrome.tabs.onUpdated.addListener((tab, { status }, { url }) => {
  if (status === 'complete') void worker.loaded({ tab, address: url });
});
chrome.runtime.onStartup.addListener(() => void worker.tidy());
chrome.runtime.onInstalled.addListener(() => void worker.tidy());

void worker.wake();
