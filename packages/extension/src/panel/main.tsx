// The side panel. It reads what the worker wrote down and draws it again each time that changes.
import { signal } from '@preact/signals';
import { Panel } from '@straight-audit/ui';
import { render } from 'preact';
import { askWorker, openLibrary, openReport, readShelf } from '../desk/ask.ts';
import { createSession } from '../store/session.ts';
import { createChoices } from './choices.ts';
import { createStops } from './journey.ts';
import { type PanelFacts, present } from './present.ts';
import '@straight-audit/ui/tokens.css';
import '../desk/page.css';

/** What the browser knows. The wish to record is only known here. */
type Facts = Omit<PanelFacts, 'wantsToRecord'> & { readonly window: number };

const facts = signal<Facts | null>(null);
const wantsToRecord = signal(false);
const session = createSession(chrome.storage.session);
const stopsFor = createStops(readShelf());

const readFacts = async (): Promise<Facts> => {
  const [recording, outcome, pressed, [front]] = await Promise.all([
    session.read('recording'),
    session.read('outcome'),
    session.read('pressed'),
    chrome.tabs.query({ active: true, currentWindow: true }),
  ]);
  return {
    ...{ recording, outcome, pressed, stops: await stopsFor(recording, outcome) },
    tab: front?.id === undefined ? null : { id: front.id, address: front.url },
    window: front?.windowId ?? chrome.windows.WINDOW_ID_CURRENT,
  };
};

let asked = 0;
/** Several changes come at once. Only the last answer is drawn. */
const refresh = async () => {
  asked += 1;
  const mine = asked;
  const read = await readFacts();
  if (mine === asked) facts.value = read;
};

const NOTHING: Facts = { recording: null, outcome: null, pressed: null, stops: [], tab: null, window: 0 };
const now = () => ({ ...(facts.value ?? NOTHING), wantsToRecord: wantsToRecord.value });

const actions = createChoices({
  facts: now,
  ask: askWorker,
  permit: (site) => chrome.permissions.request({ origins: [`${site}/*`] }).catch(() => false),
  wish: (value) => {
    wantsToRecord.value = value;
  },
  openReport,
  openLibrary,
});

const App = () => (facts.value ? <Panel state={present(now())} actions={actions} /> : null);

chrome.storage.session.onChanged.addListener(() => void refresh());
chrome.tabs.onActivated.addListener(() => {
  wantsToRecord.value = false;
  void refresh();
});
chrome.tabs.onUpdated.addListener((_, { status, url }) => {
  if (status === 'complete' || url) void refresh();
});
void refresh();

const root = document.getElementById('root');
if (root) render(<App />, root);
