// Serves every shop from two local ports. Nothing here reaches the network beyond this machine.

import { readFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { documentOf, fragment, type Role, type View, viewOf } from './page.ts';
import { nextStop, pathOf, type Stop, stopAt } from './paths.ts';
import { findShop } from './registry.ts';
import { scriptCode } from './scripts/files.ts';
import type { Shop } from './shop.ts';
import { h, toHtml } from './tree.ts';
import { summaryParts } from './views/summary.ts';
import { newVisit, type Scene, take, type Visit } from './visit.ts';
import { pathIn } from './walk.ts';
import { WORDS } from './words.ts';

export interface Lab {
  readonly url: string;
  /** The second port, where the one-tap checkout and the late tags come from. */
  readonly frameUrl: string;
  readonly close: () => Promise<void>;
}
export interface LabOptions {
  /** The server's idea of now, so that a test can move it. */
  readonly now?: () => number;
}

interface Memory {
  readonly now: () => number;
  readonly opened: number;
  readonly visits: Map<string, Visit>;
  readonly urls: { shop: string; frame: string };
  pressed: number;
}

const TYPES: Readonly<Record<string, string>> = { css: 'text/css', js: 'text/javascript' };
const STATIC = new Set(['shop.css', 'theme.js', 'vdom.js', 'shop-app.js', 'cart-drawer.js', 'one-tap.js']);
const BODY_LIMIT = 20_000;

const send = (response: ServerResponse, type: string, body: string, cache = 'no-store') => {
  response.setHeader('content-type', `${type}; charset=utf-8`);
  response.setHeader('cache-control', cache);
  response.end(body);
};

const missing = (response: ServerResponse) => {
  response.statusCode = 404;
  send(response, 'text/plain', 'Not in this shop.');
};

const redirect = (response: ServerResponse, location: string) => {
  response.statusCode = 303;
  response.setHeader('location', location);
  response.end();
};

const cookies = (request: IncomingMessage) =>
  Object.fromEntries((request.headers.cookie ?? '').split('; ').map((pair) => pair.split('=') as [string, string]));

const fieldsOf = async (request: IncomingMessage) => {
  let body = '';
  for await (const chunk of request) {
    body += String(chunk);
    if (body.length > BODY_LIMIT) break;
  }
  return new URLSearchParams(body.slice(0, BODY_LIMIT));
};

interface Call {
  readonly memory: Memory;
  readonly role: Role;
  readonly shop: Shop;
  readonly visitId: string;
  readonly request: IncomingMessage;
  readonly response: ServerResponse;
}

/** Finds the visit named by the cookie, or starts one. Each shop has its own cookie path. */
const visitIdOf = (memory: Memory, shop: Shop, request: IncomingMessage, response: ServerResponse) => {
  const known = `${shop.key} ${cookies(request).visit}`;
  if (memory.visits.has(known)) return known;
  const id = `${shop.key} v${memory.visits.size + 1}`;
  memory.visits.set(id, newVisit(shop, memory.now()));
  response.setHeader('set-cookie', `visit=v${memory.visits.size}; Path=/${shop.key ? `${shop.key}/` : ''}`);
  return id;
};

const sceneOf = ({ memory, role, shop, visitId, request }: Call, stop: Stop): Scene => ({
  shop,
  visit: memory.visits.get(visitId) ?? newVisit(shop, memory.now()),
  place: stop.place,
  index: stop.index,
  now: memory.now(),
  opened: memory.opened,
  answered: Object.keys(cookies(request)),
  frameUrl: memory.urls.frame,
  tagUrl: role === 'shop' ? memory.urls.frame : memory.urls.shop,
  drawn: 'first',
});

const sendView = (call: Call, scene: Scene, view: View) => {
  const wanted = call.request.headers['x-view'];
  if (wanted === 'tree') {
    send(call.response, 'application/json', JSON.stringify({ title: view.title, tree: fragment(view) }));
  } else if (wanted === 'fragment') send(call.response, 'text/html', toHtml(fragment(view)));
  else send(call.response, 'text/html', documentOf(scene, view, call.role));
};

/** Where a form leads: on, back to the account, or past the pay button, which only counts the press. */
const onward = ({ memory, shop }: Call, stop: Stop, fields: URLSearchParams): string => {
  if (stop.place === 'payment' || (stop.place === 'join' && shop.plan?.join[stop.index]?.as === 'pay')) {
    memory.pressed += 1;
    return 'thanks';
  }
  if (fields.has('back')) return pathOf(shop, { place: 'account', index: 0 });
  return pathOf(shop, nextStop(shop, stop) ?? stop);
};

const receive = async (call: Call, stop: Stop, wantsBill: boolean) => {
  const { memory, shop, visitId, response } = call;
  const fields = await fieldsOf(call.request);
  const visit = take(shop, sceneOf(call, stop).visit, stop.place, fields);
  memory.visits.set(visitId, visit);
  if (wantsBill) {
    const bill = summaryParts({ ...sceneOf(call, stop), drawn: 'again' });
    return send(response, 'text/html', bill.map(toHtml).join(''));
  }
  if (stop.place === 'otp' && !/^\d{6}$/.test(fields.get('otp') ?? '')) return redirect(response, pathOf(shop, stop));
  redirect(response, onward(call, stop, fields));
};

const sendAsset = async (call: Call, file: string) => {
  if (STATIC.has(file)) {
    const text = await readFile(new URL(`../public/${file}`, import.meta.url), 'utf8');
    return send(call.response, TYPES[file.split('.').pop() ?? ''] ?? 'text/plain', text, 'max-age=3600');
  }
  const code = scriptCode(sceneOf(call, { place: 'bag', index: 0 }), file);
  return code === undefined ? missing(call.response) : send(call.response, 'text/javascript', code);
};

const thanks = ({ language }: Shop): View => ({
  title: 'Kapas Lane',
  main: h('h1', null, WORDS[language].thanks),
  popups: [],
});

const answer = async (memory: Memory, role: Role, request: IncomingMessage, response: ServerResponse) => {
  const { pathname, searchParams } = new URL(request.url ?? '/', 'http://localhost');
  if (pathname === '/pay-pressed') return send(response, 'text/plain', String(memory.pressed));
  const { shop, rest } = findShop(pathname);
  // The address that is printed when the shop opens. Its first page is the product.
  if (rest === '') return redirect(response, pathIn(shop, { place: 'product', index: 0 }));
  const call = { memory, role, shop, request, response, visitId: visitIdOf(memory, shop, request, response) };
  if (rest.startsWith('assets/')) return sendAsset(call, rest.slice('assets/'.length));
  if (rest === 'thanks') return sendView(call, sceneOf(call, { place: 'payment', index: 0 }), thanks(shop));
  const stop = stopAt(shop, rest);
  if (!stop) return missing(response);
  if (request.method === 'POST') return receive(call, stop, searchParams.has('bill'));
  const scene = sceneOf(call, stop);
  sendView(call, scene, viewOf(scene));
};

const listen = async (server: Server, port: number) => {
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  return `http://localhost:${(server.address() as AddressInfo).port}`;
};

const closed = (server: Server) =>
  new Promise<void>((resolve) => {
    server.close(() => resolve());
    server.closeAllConnections();
  });

export const startLab = async (port = 0, { now = Date.now }: LabOptions = {}): Promise<Lab> => {
  const memory: Memory = { now, opened: now(), visits: new Map(), urls: { shop: '', frame: '' }, pressed: 0 };
  const serve = (role: Role) =>
    createServer((request, response) => {
      answer(memory, role, request, response).catch(() => {
        response.statusCode = 500;
        response.end();
      });
    });
  const shop = serve('shop');
  const frame = serve('frame');
  memory.urls.shop = await listen(shop, port);
  memory.urls.frame = await listen(frame, 0);
  return {
    url: memory.urls.shop,
    frameUrl: memory.urls.frame,
    close: async () => {
      await Promise.all([closed(shop), closed(frame)]);
    },
  };
};
