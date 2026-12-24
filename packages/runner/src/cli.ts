#!/usr/bin/env node
// The command line. In the repository its parts are in the build folders of three packages.
import { chromium } from 'playwright';
import manifest from '../package.json' with { type: 'json' };
import type { Places } from './audit/kit.ts';
import { main } from './cli/main.ts';
import { sha256 } from './hash.ts';
import { REAL_CLOCK } from './timers/clock.ts';

const at = (path: string) => new URL(path, import.meta.url);

const places: Places = {
  collector: at('../../capture/dist/page.js'),
  helper: at('../dist/helper.js'),
  painter: at('../dist/painter.js'),
  viewerScript: at('../../ui/dist/viewer.js'),
  viewerStyle: at('../../ui/dist/viewer.css'),
  viewerHashes: at('../../ui/dist/viewer.json'),
};

process.exitCode = await main(process.argv.slice(2), {
  print: (text) => void process.stdout.write(text),
  places,
  lab: at('../../lab/src/index.ts'),
  version: manifest.version,
  sha256,
  launch: () => chromium.launch(),
  clock: REAL_CLOCK,
  wait: (ms) => new Promise((done) => setTimeout(done, ms)),
});
