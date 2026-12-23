import { afterAll, beforeAll, expect, test } from 'vitest';
import { type Lab, startLab } from '../src/index.ts';

let lab: Lab;
beforeAll(async () => {
  lab = await startLab();
});
afterAll(() => lab.close());

test('serves the shop and says so when a page is not part of it', async () => {
  const [product, missing] = await Promise.all(
    ['/product', '/nothing'].map(async (path) => (await fetch(lab.url + path)).text()),
  );
  expect(product).toContain('Block print kurta');
  expect(missing).toBe('Not in this shop.');
});
