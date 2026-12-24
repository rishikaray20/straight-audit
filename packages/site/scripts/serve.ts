// Serves a built folder the way the site's host does: under the base path, compressed, and with the
// 404 page for anything else. Used by tests, the frame bench and the preview images.
import { createReadStream, statSync } from 'node:fs';
import { createServer, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize } from 'node:path';
import { createGzip } from 'node:zlib';
import { BASE } from '../plugin/pages.ts';

const TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};
const PACKED = new Set(['.png', '.jpg', '.webp', '.woff2']);

const isFile = (path: string) => statSync(path, { throwIfNoEntry: false })?.isFile() ?? false;

const fileFor = (folder: string, path: string) => {
  if (!path.startsWith(BASE)) return null;
  const inside = normalize(`/${path.slice(BASE.length)}`);
  const file = join(folder, inside.endsWith('/') ? `${inside}index.html` : inside);
  return isFile(file) ? file : null;
};

const send = (response: ServerResponse, status: number, file: string) => {
  const kind = extname(file);
  const packed = PACKED.has(kind);
  response.writeHead(status, {
    'content-type': TYPES[kind] ?? 'application/octet-stream',
    'cache-control': 'max-age=600',
    ...(packed ? {} : { 'content-encoding': 'gzip' }),
  });
  const source = createReadStream(file);
  (packed ? source : source.pipe(createGzip())).pipe(response);
};

export interface Site {
  /** Address of the first page. */
  readonly url: string;
  readonly close: () => Promise<void>;
}

const closeAll = (server: Server) =>
  new Promise<void>((resolve) => {
    server.close(() => resolve());
    server.closeAllConnections();
  });

export const serveSite = async (folder: string): Promise<Site> => {
  const server = createServer(({ url = '/' }, response) => {
    const found = fileFor(folder, decodeURIComponent(new URL(url, 'http://localhost').pathname));
    if (found) return send(response, 200, found);
    const missing = join(folder, '404.html');
    if (isFile(missing)) return send(response, 404, missing);
    response.writeHead(404).end();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}${BASE}`, close: () => closeAll(server) };
};
