// The report tab: one audit from the shelf, with everything that can be done with it.
import { signal } from '@preact/signals';
import { paysWhenPressed } from '@straight-audit/capture';
import { assess, canonical, openPack, type PackData, PURPOSES, verifyPack } from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import { Report, showSite } from '@straight-audit/ui';
import { render } from 'preact';
import { askWorker, readShelf } from '../desk/ask.ts';
import { packName, saveFile } from '../desk/save.ts';
import { replayName, replayOf } from '../finish/replay.ts';
import { sha256 } from '../store/sha256.ts';
import { openBook } from '../store/shelf.ts';
import { packPage, type ViewerFiles } from './packing.ts';
import '@straight-audit/ui/tokens.css';
import '../desk/page.css';

/** Put here when the extension is built. */
declare const VIEWER: ViewerFiles;

const shelf = readShelf();
const pack = signal<PackData | null>(null);
const book = () => location.hash.slice(1);

const load = async () => {
  const found = await openBook(shelf, book());
  // It was deleted since, or the address was typed by hand.
  if (!found) return location.replace('library.html');
  pack.value = found;
};

const firstJourney = (data: PackData) => {
  const { dossier } = openPack(data);
  return dossier.purchase ?? dossier.subscribe ?? dossier.cancel;
};

const tie = (data: PackData) => {
  const { site = '', startedAt = '' } = firstJourney(data) ?? {};
  saveFile(document, packName(site, startedAt), 'text/html', packPage(data, site, VIEWER));
};

const saveSteps = (data: PackData) => {
  const { dossier } = openPack(data);
  for (const purpose of PURPOSES) {
    const journey = dossier[purpose];
    if (!journey) continue;
    const steps = `${JSON.stringify(replayOf(journey, paysWhenPressed), null, 2)}\n`;
    saveFile(document, replayName(purpose), 'application/json', steps);
  }
};

const ReportOf = ({ data }: { readonly data: PackData }) => {
  const { dossier, assessment } = openPack(data);
  return (
    <Report
      pack={data}
      dossier={dossier}
      assessment={assessment ?? assess(dossier)}
      shots={data.shots}
      onAnswer={async (pattern, text) => {
        await askWorker({ ask: 'answer', book: book(), pattern, text });
        await load();
      }}
      onCheck={() => verifyPack(canonical(data), sha256)}
      onTie={() => tie(data)}
      onSaveSteps={() => saveSteps(data)}
    />
  );
};

const App = () => (pack.value ? <ReportOf data={pack.value} /> : null);

pack.subscribe((data) => {
  const site = data && firstJourney(data)?.site;
  if (site) document.title = say('report.title', { site: showSite(site) });
});
window.addEventListener('hashchange', () => void load());
void load();

const root = document.getElementById('root');
if (root) render(<App />, root);
