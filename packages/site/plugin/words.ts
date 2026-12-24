// The copy deck holds every word of the project. A visitor does not need those of the command line, the panel
// and the report, and the words of the pages themselves are already in their HTML.
import { en } from '@straight-audit/core/copy';
import type { Plugin } from 'vite';

const DECK = /\/packages\/core\/src\/copy\/en\.ts$/;
const NOT_ASKED_FOR =
  /^(?:action|change|cli|diff|how|pack|panel|privacy|problem|replay|report|verify|viewer)\.|^site\.(?!demo\.|install$)/;

const wordsWith = (isWanted: (key: string) => boolean) =>
  Object.fromEntries(Object.entries(en).filter(([key]) => isWanted(key)));

export const wordsForScripts = () => wordsWith((key) => !NOT_ASKED_FOR.test(key));

/** The collector only has words for where a script came from. */
export const wordsForCollector = () => wordsWith((key) => key.startsWith('origin.'));

const QUOTES = ['"', "'", '`'];

/** Any word a script asks for by name must be there. One that is missing stops the build, not the page. */
export const missingWords = (code: string, words: Readonly<Record<string, string>>): string[] =>
  Object.keys(en).filter((key) => !(key in words) && QUOTES.some((quote) => code.includes(quote + key + quote)));

export const fewerWords = (words = wordsForScripts()): Plugin => {
  return {
    name: 'site-words',
    load: (id) => (DECK.test(id) ? `export const en = ${JSON.stringify(words)};` : null),
    generateBundle(_, bundle) {
      for (const file of Object.values(bundle)) {
        const missing = file.type === 'chunk' ? missingWords(file.code, words) : [];
        if (missing.length > 0) this.error(`${file.fileName} asks for words that were left out: ${missing.join(', ')}`);
      }
    },
  };
};
