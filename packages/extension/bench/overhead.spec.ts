// What recording costs the shop. Taken from the browser's record of the page's main thread, so it is the
// extension's own time and not the difference between two noisy runs.
import { expect, test } from '@playwright/test';
import { CASES, startLab } from '@straight-audit/lab';
import { startOn, stepsAreIn } from '../e2e/rig/audit.ts';
import { openRecorder } from '../e2e/rig/recorder.ts';
import { doStep, screensOf } from '../e2e/rig/shopper.ts';
import { busyWith, type Time } from '../e2e/rig/tasks.ts';

const LONG_TASK_MS = 50;

test('recording keeps the page busy for less than one long task at a time', async () => {
  test.setTimeout(120_000);
  const [lab, recorder] = await Promise.all([startLab(), openRecorder()]);
  try {
    const { page, context, id } = recorder;
    const journey = CASES.find(({ style, pattern }) => style === 'pages' && pattern === 'drip-pricing')?.journeys[0];
    if (!journey) throw new Error('The lab has no journey to walk.');
    await page.goto(lab.url + journey.start);
    const browser = context.browser();
    await browser?.startTracing(page, { categories: ['devtools.timeline', 'toplevel'] });
    await startOn(recorder, page);
    await stepsAreIn(recorder);
    for (const screen of screensOf({ ...journey, steps: journey.steps.slice(1) })) {
      for (const step of screen) await doStep(page, lab.url, step);
      await stepsAreIn(recorder);
    }
    const scripts = ['content.js', 'hook.js'].map((name) => `chrome-extension://${id}/${name}`);
    const busy = busyWith((await browser?.stopTracing()) ?? Buffer.from('{}'), scripts);
    const [longest] = busy;
    const total = busy.reduce((sum, { own }) => sum + own.worked, 0);
    const show = ({ worked, passed }: Time) => `${worked.toFixed(1)} ms (${passed.toFixed(1)} ms on the clock)`;
    const few = busy.slice(0, 3).map(({ own, task, did }) => `${show(own)} of ${show(task)}, ${did}`);
    const story = `${busy.length} tasks, ${total.toFixed(1)} ms in all. The longest: ${few.join('; ')}`;
    test.info().annotations.push({ type: 'time in the page', description: story });
    console.log(story);
    // Nothing found would mean that nothing was measured.
    expect(busy.length).toBeGreaterThan(5);
    // Time of the processor: on a busy machine the clock also counts what other programs do.
    expect(longest?.own.worked).toBeLessThan(LONG_TASK_MS);
  } finally {
    await recorder.close();
    await lab.close();
  }
});
