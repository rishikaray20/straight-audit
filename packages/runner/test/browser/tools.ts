// What the tests with a browser share: one browser and one build of the page scripts for each file.
import { type Browser, chromium } from 'playwright';
import { afterAll, beforeAll } from 'vitest';
import type { Kit } from '../../src/audit/kit.ts';
import { buildKit } from '../kit.ts';

export interface Tools {
  readonly browser: () => Browser;
  readonly kit: () => Kit;
}

export const openTools = (): Tools => {
  let browser: Browser | undefined;
  let kit: Kit | undefined;
  beforeAll(async () => {
    kit = buildKit();
    browser = await chromium.launch();
  }, 60_000);
  afterAll(async () => {
    await browser?.close();
  });
  const present = <T>(value: T | undefined): T => {
    if (value === undefined) throw new Error('asked for before the tests began');
    return value;
  };
  return { browser: () => present(browser), kit: () => present(kit) };
};
