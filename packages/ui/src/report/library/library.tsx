import { signal } from '@preact/signals';
import { say } from '@straight-audit/core/copy';
import { QuietButton } from '../../parts/quiet-button.tsx';
import { EvenPair } from '../even-pair.tsx';
import type { JourneyStop } from '../journey-thread.ts';
import { showDay, showSite, showSize } from '../show.ts';
import { BookThread } from './book.tsx';
import '../ground.css';
import './library.css';

export interface ShelvedJourney {
  readonly id: string;
  readonly site: string;
  /** When it was recorded, as a UTC time. */
  readonly at: string;
  readonly stops: readonly JourneyStop[];
  readonly found: number;
  readonly loose: number;
}

interface LibraryProps {
  readonly journeys: readonly ShelvedJourney[];
  readonly bytesUsed: number;
  readonly onOpen: (id: string) => void;
  readonly onDelete: (id: string) => void;
  readonly onDeleteAll: () => void;
}

/** The journey a person is about to delete, or all of them. Asked once, then forgotten. */
const asking = signal<{ readonly id: string } | 'all' | null>(null);
const stopAsking = () => {
  asking.value = null;
};

interface AskProps {
  readonly question: string;
  readonly yes: string;
  readonly no: string;
  readonly onYes: () => void;
}

/** Takes the keyboard to the question, because the button that asked it is gone. */
const focusOnce = (box: HTMLElement | null) => box?.focus();

const Ask = ({ question, yes, no, onYes }: AskProps) => (
  // biome-ignore lint/a11y/useSemanticElements: a fieldset cannot take the focus the question needs
  <div class="shelf-ask" role="group" aria-label={question} tabIndex={-1} ref={focusOnce}>
    <p>{question}</p>
    <EvenPair
      first={{
        label: yes,
        onPress: () => {
          stopAsking();
          onYes();
        },
      }}
      second={{ label: no, onPress: stopAsking }}
    />
  </div>
);

interface BookProps {
  readonly journey: ShelvedJourney;
  readonly onOpen: () => void;
  readonly onDelete: () => void;
}

/** A closed book. The whole cover opens it. */
const Book = ({ journey: { id, site, at, stops, found, loose }, onOpen, onDelete }: BookProps) => {
  const day = showDay(at);
  const name = showSite(site);
  const current = asking.value;
  return (
    <li class="shelf-book">
      <button type="button" class="book" onClick={onOpen}>
        <span class="book-cord" aria-hidden="true" />
        <BookThread stops={stops} />
        <span class="book-words">
          <span class="book-site">{name}</span>
          <span>{day}</span>
          <span>{say('library.found', { found, loose })}</span>
        </span>
      </button>
      {typeof current === 'object' && current?.id === id ? (
        <Ask
          question={say('library.deleteAsk')}
          yes={say('library.delete')}
          no={say('library.keep')}
          onYes={onDelete}
        />
      ) : (
        <QuietButton
          label={say('library.delete')}
          name={say('library.delete.named', { site: name, day })}
          onPress={() => {
            asking.value = { id };
          }}
        />
      )}
    </li>
  );
};

const DeleteAll = ({ count, onDeleteAll }: { readonly count: number; readonly onDeleteAll: () => void }) =>
  asking.value === 'all' ? (
    <Ask
      question={say('library.deleteAll.ask', { count })}
      yes={say('library.deleteAll')}
      no={say('library.keepAll')}
      onYes={onDeleteAll}
    />
  ) : (
    <QuietButton
      label={say('library.deleteAll')}
      onPress={() => {
        asking.value = 'all';
      }}
    />
  );

const EmptyShelf = () => (
  <div class="shelf-empty">
    <span class="shelf-holes" aria-hidden="true" />
    <p>{say('library.empty')}</p>
  </div>
);

/** Past journeys as closed books, newest first as given, each tied with the thread of that journey. */
export const Library = ({ journeys, bytesUsed, onOpen, onDelete, onDeleteAll }: LibraryProps) => (
  <main class="ground shelf">
    <header class="shelf-head">
      <h1>{say('library.title')}</h1>
      {journeys.length > 0 && <p>{say('library.space', { size: showSize(bytesUsed) })}</p>}
    </header>
    {journeys.length === 0 ? (
      <EmptyShelf />
    ) : (
      <>
        <ul class="shelf-books">
          {journeys.map((journey) => (
            <Book
              key={journey.id}
              journey={journey}
              onOpen={() => onOpen(journey.id)}
              onDelete={() => onDelete(journey.id)}
            />
          ))}
        </ul>
        <DeleteAll count={journeys.length} onDeleteAll={onDeleteAll} />
      </>
    )}
  </main>
);
