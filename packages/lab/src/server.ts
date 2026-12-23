// Serves the fictional shop. Nothing here reaches the network beyond this machine.
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface Lab {
  readonly url: string;
  readonly close: () => Promise<void>;
}

const page = (title: string, body: string) =>
  `<!doctype html><html lang="en-IN"><meta charset="utf-8"><title>${title}</title><body>${body}</body></html>`;
const row = (label: string, amount: string) => `<div><dt>${label}</dt><dd>${amount}</dd></div>`;

const ROUTES: Readonly<Record<string, readonly [string, string]>> = {
  '/product': ['text/html', page('Block print kurta', `<dl>${row('Block print kurta', '\u20b91,299')}</dl>`)],
  '/cart': [
    'text/html',
    page('Your bag', `<dl>${row('Block print kurta', '\u20b91,299')}${row('Total', '\u20b91,299')}</dl>`),
  ],
  '/payment': [
    'text/html',
    page(
      'Pay',
      `<dl>${row('Block print kurta', '\u20b91,299')}<div id="total"><dt>Total</dt><dd>\u20b91,299</dd></div></dl><script src="/scripts/checkout-fees.js"></script>`,
    ),
  ],
  '/scripts/checkout-fees.js': [
    'text/javascript',
    `(function addFee() {
  const total = document.getElementById('total');
  const row = document.createElement('div');
  row.innerHTML = '<dt>Platform fee</dt><dd>\u20b929</dd>';
  total.parentElement.insertBefore(row, total);
  total.lastElementChild.textContent = '\u20b91,328';
})();`,
  ],
};

export const startLab = async (port = 0): Promise<Lab> => {
  const server = createServer((request, response) => {
    const [type, body] = ROUTES[new URL(request.url ?? '/', 'http://localhost').pathname] ?? [
      'text/plain',
      'Not in this shop.',
    ];
    response.setHeader('content-type', `${type}; charset=utf-8`);
    response.end(body);
  });
  await new Promise<void>((resolve) => server.listen(port, '127.0.0.1', resolve));
  return {
    url: `http://localhost:${(server.address() as AddressInfo).port}`,
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
};
