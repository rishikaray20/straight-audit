// Serves the built site the way GitHub Pages does: under its base path, with its own 404 page.

import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
};
export const BASE = '/straight-audit/';

const resolveFile = (root, pathname) => {
  if (!pathname.startsWith(BASE)) return null;
  const path = join(root, normalize(decodeURIComponent(pathname.slice(BASE.length))));
  if (!path.startsWith(root) || !existsSync(path)) return null;
  return statSync(path).isDirectory() ? join(path, 'index.html') : path;
};

export const serveSite = async (root, port = 0) => {
  const server = createServer((request, response) => {
    const found = resolveFile(root, new URL(request.url ?? '/', 'http://localhost').pathname);
    const file = found && existsSync(found) ? found : join(root, '404.html');
    response.writeHead(file === found ? 200 : 404, {
      'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
    });
    response.end(readFileSync(file));
  });
  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve));
  return {
    url: `http://localhost:${server.address().port}${BASE}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
};
