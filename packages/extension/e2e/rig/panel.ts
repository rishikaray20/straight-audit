// Works the side panel like a person. The browser shows it beside the page and not as a tab, so it is reached
// through the debugging protocol, with real presses.
import { type CDPSession, expect } from '@playwright/test';

export interface PanelDriver {
  readonly evaluate: <T>(expression: string) => Promise<T>;
  readonly text: () => Promise<string>;
  readonly press: (name: string) => Promise<void>;
  readonly resize: (width: number, height: number) => Promise<void>;
  readonly picture: () => Promise<Buffer>;
}

interface Answer {
  readonly id: number;
  readonly result?: Record<string, unknown>;
  readonly error?: { readonly message: string };
}

const attach = async (browser: CDPSession, targetId: string) => {
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: false });
  const waiting = new Map<number, (answer: Answer) => void>();
  browser.on('Target.receivedMessageFromTarget', (event) => {
    if (event.sessionId !== sessionId) return;
    const answer: Answer = JSON.parse(event.message);
    waiting.get(answer.id)?.(answer);
    waiting.delete(answer.id);
  });
  let sent = 0;
  return async (method: string, params: object = {}): Promise<Record<string, unknown>> => {
    sent += 1;
    const id = sent;
    const answered = new Promise<Answer>((resolve) => waiting.set(id, resolve));
    await browser.send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id, method, params }) });
    const { result, error } = await answered;
    if (error) throw new Error(`${method}: ${error.message}`);
    return result ?? {};
  };
};

interface Place {
  readonly x: number;
  readonly y: number;
}
const middleOf = (name: string) => `(() => {
  const wanted = ${JSON.stringify(name)};
  const button = [...document.querySelectorAll('button, a, [role=button]')]
    .find((one) => one.getClientRects().length > 0 && (one.getAttribute('aria-label') ?? one.textContent).trim() === wanted);
  if (!button) return null;
  button.scrollIntoView({ block: 'center' });
  const { x, y, width, height } = button.getBoundingClientRect();
  return { x: x + width / 2, y: y + height / 2 };
})()`;

export const drivePanel = async (browser: CDPSession, targetId: string): Promise<PanelDriver> => {
  const send = await attach(browser, targetId);
  const evaluate = async <T>(expression: string): Promise<T> => {
    const { result, exceptionDetails } = (await send('Runtime.evaluate', {
      ...{ expression, returnByValue: true, awaitPromise: true, userGesture: true },
    })) as { result: { value: T }; exceptionDetails?: { text: string } };
    if (exceptionDetails) throw new Error(exceptionDetails.text);
    return result.value;
  };
  return {
    evaluate,
    text: () => evaluate<string>('document.body.innerText'),
    press: async (name) => {
      let place: Place | null = null;
      const find = async () => {
        place = await evaluate<Place | null>(middleOf(name));
        return place ? 'there' : evaluate<string>('document.body.innerText');
      };
      await expect.poll(find, { message: `the panel has a button "${name}"` }).toBe('there');
      const mouse = { ...(place ?? { x: 0, y: 0 }), button: 'left', clickCount: 1 };
      await send('Input.dispatchMouseEvent', { ...mouse, type: 'mousePressed' });
      await send('Input.dispatchMouseEvent', { ...mouse, type: 'mouseReleased' });
    },
    resize: async (width, height) => {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    },
    picture: async () => {
      const { data } = (await send('Page.captureScreenshot', { format: 'png' })) as { data: string };
      return Buffer.from(data, 'base64');
    },
  };
};
