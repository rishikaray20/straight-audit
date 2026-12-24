// Past journeys as closed books.
import { signal } from '@preact/signals';
import { say } from '@straight-audit/core/copy';
import { Library } from '@straight-audit/ui';
import { render } from 'preact';
import { askWorker, openReport, readShelf } from '../desk/ask.ts';
import { readView, type ShelfView } from './shelf-view.ts';
import '@straight-audit/ui/tokens.css';
import '../desk/page.css';

const shelf = readShelf();
const view = signal<ShelfView | null>(null);
const load = async () => {
  view.value = await readView(shelf);
};

const App = () =>
  view.value && (
    <Library
      {...view.value}
      onOpen={(id) => void openReport(id)}
      onDelete={async (book) => {
        await askWorker({ ask: 'remove', book });
        await load();
      }}
      onDeleteAll={async () => {
        await askWorker({ ask: 'removeAll' });
        await load();
      }}
    />
  );

document.title = say('library.title');
void load();

const root = document.getElementById('root');
if (root) render(<App />, root);
