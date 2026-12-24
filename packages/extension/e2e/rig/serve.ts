// Serves the small pages next to this folder, on a port the system picks.
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

const ROOT = new URL('../pages/', import.meta.url);

export interface Served {
  /** The shop. */
  readonly shop: string;
  /** The same files under another site's name, for the frame of another company. */
  readonly other: string;
  /** Every request, in order. */
  readonly asked: readonly string[];
  readonly close: () => Promise<void>;
}

export const servePages = async (): Promise<Served> => {
  const asked: string[] = [];
  const ports: { other: string } = { other: '' };
  const server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url ?? '/', 'http://localhost');
    asked.push(pathname);
    const name = pathname === '/' ? 'product.html' : pathname.slice(1);
    const text = /^[\w-]+\.(?:html|js)$/.test(name) && (await readFile(new URL(name, ROOT), 'utf8').catch(() => null));
    response.writeHead(text ? 200 : 404, {
      'content-type': name.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8',
    });
    response.end(text ? text.replaceAll('OTHER_SITE', ports.other) : '');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  ports.other = `http://127.0.0.1:${port}`;
  return {
    ...{ shop: `http://localhost:${port}`, other: ports.other, asked },
    close: () =>
      new Promise((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
};
