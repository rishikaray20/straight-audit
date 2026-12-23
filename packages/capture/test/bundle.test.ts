// The bundle that is put in a page. Its names are relied on by the runner and by the demo.
import { observation } from '@straight-audit/core';
import { expect, test } from 'vitest';

test('one global takes snapshots, finds their elements, covers what is private and follows a shopper', async () => {
  await import('../src/page.ts');
  const { straightAudit } = globalThis;
  const order = { seq: 2, host: 'runner', visit: 'v1', at: '2026-12-23T10:00:00.000Z' } as const;
  expect(straightAudit.elementOf('o3.r1')).toBeNull();
  document.body.innerHTML = '<div><p>Delivery ₹49</p><p>Total ₹49</p></div><p id=who>Meenakshi</p><input>';
  const seen = observation.parse(straightAudit.snapshot({ ...order, typed: ['Meenakshi'] }));
  expect(seen).toMatchObject({ id: 'o3', seq: 2, host: 'runner' });
  expect(straightAudit.elementOf('o3.r1')?.textContent).toBe('Delivery ₹49');
  expect(straightAudit.privateAreas()).toHaveLength(1);
  expect(straightAudit.privateAreas(['Meenakshi'])).toHaveLength(2);

  const reports: unknown[] = [];
  const options = { ...order, seq: 0, typed: ['Meenakshi'], report: (one: unknown) => reports.push(one) };
  straightAudit.watch(options);
  const watcher = straightAudit.watch(options);
  watcher.look();
  expect(reports).toHaveLength(1);
  expect(straightAudit.elementOf('o1.r1')?.textContent).toBe('Delivery ₹49');
  expect(straightAudit.privateAreas()).toHaveLength(2);
  watcher.stop();
});
