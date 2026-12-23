// Runs each package's own build script when it has one, two at a time.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

const STAGES = [['capture', 'ui'], ['lab', 'runner'], ['extension'], ['site']];

const run = (name) =>
  new Promise((resolve, reject) => {
    const script = `packages/${name}/build.mjs`;
    if (!existsSync(script)) return resolve();
    const child = spawn(process.execPath, [script], { stdio: 'inherit' });
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`${name} build failed`))));
  });

for (const stage of STAGES) await Promise.all(stage.map(run));
console.log('build: ok');
