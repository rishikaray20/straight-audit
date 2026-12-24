// Anyone can build the extension again and compare it with the one in the store, so two builds are the same
// to the last byte.
import { execFile } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { expect, test } from '@playwright/test';

const ZIP = 'straight-audit-chromium.zip';

test('a second build gives the same file', async () => {
  const again = test.info().outputPath('again');
  await promisify(execFile)(process.execPath, ['packages/extension/build.mjs', again]);
  const [first, second] = await Promise.all([readFile(`packages/extension/dist/${ZIP}`), readFile(`${again}/${ZIP}`)]);
  expect(second.equals(first)).toBe(true);
});

test('no page of the extension loads anything from outside, and no code is made from words', async () => {
  const folder = 'packages/extension/dist/chromium';
  const names = (await readdir(folder)).filter((name) => /\.(?:html|js|css)$/.test(name));
  expect(names.length).toBeGreaterThan(8);
  for (const name of names) {
    const text = await readFile(`${folder}/${name}`, 'utf8');
    expect(text, name).not.toMatch(
      /\b(?:src|href)=["']?https?:|url\(["']?https?:|\beval\(|new Function\(|importScripts/,
    );
    expect(text, name).not.toMatch(/\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource/);
  }
});
