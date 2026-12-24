// A small site for one test: a page for each path, and a list of everything that was asked of it.
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

export type Answer = string | { readonly to: string };
export interface Site {
  readonly url: string;
  readonly host: string;
  /** Method and path of every request, in order. */
  readonly asked: string[];
  readonly close: () => Promise<void>;
}

export const serve = async (pages: Readonly<Record<string, Answer>>): Promise<Site> => {
  const asked: string[] = [];
  const server = createServer((request, response) => {
    const path = (request.url ?? '').split('?')[0] ?? '';
    asked.push(`${request.method} ${path}`);
    const answer = pages[path];
    if (answer === undefined) return void response.writeHead(404).end();
    if (typeof answer !== 'string') return void response.writeHead(303, { location: answer.to }).end();
    const type = path.endsWith('.js') ? 'text/javascript' : 'text/html';
    response.writeHead(200, { 'content-type': `${type}; charset=utf-8` }).end(answer);
  });
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
  const host = `localhost:${(server.address() as AddressInfo).port}`;
  return {
    ...{ url: `http://${host}`, host, asked },
    close: () =>
      new Promise((done) => {
        server.close(() => done());
        server.closeAllConnections();
      }),
  };
};
