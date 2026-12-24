// The program the Action runs. Its parts lie next to it in one committed folder.
import { chromium } from 'playwright';
import manifest from '../package.json' with { type: 'json' };
import { act } from './action/act.ts';
import { sha256 } from './hash.ts';
import { REAL_CLOCK } from './timers/clock.ts';

const beside = (name: string) => new URL(name, import.meta.url);

// The step after the upload fails the job, so that the pack is kept when something new was found.
await act(process.env, {
  print: (text) => void process.stdout.write(text),
  places: {
    collector: beside('page.js'),
    helper: beside('helper.js'),
    painter: beside('painter.js'),
    viewerScript: beside('viewer.js'),
    viewerStyle: beside('viewer.css'),
    viewerHashes: beside('viewer.json'),
  },
  lab: beside('lab'),
  version: manifest.version,
  sha256,
  launch: () => chromium.launch(),
  clock: REAL_CLOCK,
  wait: (ms) => new Promise((done) => setTimeout(done, ms)),
});
