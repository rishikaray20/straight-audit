// The browser's functions as the worker uses them, and the files the extension is made of.
import { readFile } from 'node:fs/promises';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { zip } from '../build/zip.mjs';
import { createPages } from '../src/worker/browser.ts';
import { createFakeDatabase, FakeKeyRange } from './fake-database.ts';
import { createFakeArea, DESK, PAY, SELF, SHOP, TAB } from './fake-host.ts';

const listeners = () => {
  const heard: ((...all: unknown[]) => unknown)[] = [];
  return { heard, addListener: (listener: (...all: unknown[]) => unknown) => heard.push(listener) };
};

const createFakeApi = () => {
  const registered: { id: string }[] = [];
  const image = `data:image/png;base64,${btoa('x')}`;
  return {
    registered,
    permissions: {
      contains: vi.fn(async () => true),
      remove: vi.fn(async () => true),
      getAll: async () => ({ permissions: [], origins: [`${PAY}/*`] }),
    },
    scripting: {
      getRegisteredContentScripts: async () => registered,
      unregisterContentScripts: vi.fn(async () => {
        registered.length = 0;
      }),
      registerContentScripts: vi.fn(async (scripts: { id: string }[]) => {
        registered.push(...scripts);
      }),
      executeScript: vi.fn(async () => []),
    },
    tabs: {
      ...{
        sendMessage: vi.fn(async () => null),
        reload: vi.fn(async () => undefined),
        create: vi.fn(async () => ({})),
      },
      get: vi.fn(async () => ({ active: true, windowId: 1 })),
      captureVisibleTab: vi.fn(async () => image),
      onUpdated: listeners(),
    },
    runtime: {
      ...{ id: SELF.id, getURL: (path: string) => SELF.root + path, getManifest: () => ({ version: '0.1.0' }) },
      ...{ onMessage: listeners(), onStartup: listeners(), onInstalled: listeners() },
    },
    action: { onClicked: listeners() },
    sidePanel: { open: vi.fn(async () => undefined) },
    storage: { session: createFakeArea() },
  };
};
type FakeApi = ReturnType<typeof createFakeApi>;
const pagesOf = (api: FakeApi) => createPages(api as unknown as typeof chrome);
afterEach(() => vi.unstubAllGlobals());

describe('pages', () => {
  test('are followed by the hook first and the reader after it, in every frame and only on allowed sites', async () => {
    const api = createFakeApi();
    const pages = pagesOf(api);
    await pages.follow([SHOP]);
    await pages.follow([SHOP, 'http://localhost:4600']);
    expect(api.registered).toMatchObject([
      { js: ['hook.js'], world: 'MAIN', matches: [`${SHOP}/*`, 'http://localhost:4600/*'] },
      { js: ['content.js'], world: 'ISOLATED', runAt: 'document_start', allFrames: true, persistAcrossSessions: false },
    ]);
    expect(api.scripting.unregisterContentScripts).toHaveBeenCalledOnce();
  });

  test('are left alone afterwards, and the permission is given back', async () => {
    const api = createFakeApi();
    api.permissions.remove.mockRejectedValue(new Error('You cannot remove required permissions.'));
    const pages = pagesOf(api);
    await pages.follow([SHOP]);
    await pages.leave([SHOP]);
    expect(api.registered).toEqual([]);
    expect(api.permissions.remove).toHaveBeenCalledWith({ origins: [`${SHOP}/*`] });
    await pages.leaveAll();
    expect(api.permissions.remove).toHaveBeenLastCalledWith({ origins: [`${PAY}/*`] });
  });

  test('are spoken to as a whole or frame by frame', async () => {
    const api = createFakeApi();
    const pages = pagesOf(api);
    await pages.send(TAB, { do: 'stop' });
    await pages.send(TAB, { do: 'measure' }, 4);
    expect(api.tabs.sendMessage.mock.calls).toEqual([
      [TAB, { do: 'stop' }],
      [TAB, { do: 'measure' }, { frameId: 4 }],
    ]);
    await pages.join(TAB);
    expect(api.scripting.executeScript).toHaveBeenCalledWith({
      ...{ target: { tabId: TAB, allFrames: true }, files: ['content.js'] },
    });
    await pages.reload(TAB);
    await pages.openReport('j-a');
    expect(api.tabs.create).toHaveBeenCalledWith({ url: `${SELF.root}report.html#j-a` });
    expect(await pages.may(SHOP)).toBe(true);
  });

  test.each([
    ["Either the '<all_urls>' or 'activeTab' permission is required.", 'refused'],
    ['This request exceeds the MAX_CAPTURE_VISIBLE_TAB_CALLS_PER_SECOND quota.', 'busy'],
    ['No tab with id: 7.', 'gone'],
  ])('that cannot be pictured say why: %s', async (words, reason) => {
    const api = createFakeApi();
    api.tabs.captureVisibleTab.mockRejectedValue(new Error(words));
    expect(await pagesOf(api).capture(TAB)).toBe(reason);
  });

  test('are pictured only while they are in front, before and after', async () => {
    const api = createFakeApi();
    expect(await pagesOf(api).capture(TAB)).toBeInstanceOf(Blob);
    api.tabs.get
      .mockResolvedValueOnce({ active: true, windowId: 1 })
      .mockResolvedValueOnce({ active: false, windowId: 1 });
    expect(await pagesOf(api).capture(TAB)).toBe('gone');
    api.tabs.captureVisibleTab.mockClear();
    api.tabs.get.mockResolvedValue({ active: false, windowId: 1 });
    expect(await pagesOf(api).capture(TAB)).toBe('gone');
    expect(api.tabs.captureVisibleTab).not.toHaveBeenCalled();
  });
});

test('the worker is listening before it does anything else', async () => {
  const api = createFakeApi();
  vi.stubGlobal('chrome', api);
  vi.stubGlobal('indexedDB', createFakeDatabase().factory);
  vi.stubGlobal('IDBKeyRange', FakeKeyRange);
  await import('../src/worker/main.ts');
  const [press] = api.action.onClicked.heard;
  press?.({ id: TAB, windowId: 3, url: SHOP });
  // In the press itself, or the browser refuses to open the panel.
  expect(api.sidePanel.open).toHaveBeenCalledWith({ windowId: 3 });
  const reply = vi.fn();
  expect(api.runtime.onMessage.heard[0]?.({ ask: 'start', tab: TAB, window: 3, site: SHOP }, DESK, reply)).toBe(true);
  await vi.waitFor(() => expect(reply).toHaveBeenCalledWith({ ok: true }));
  expect(api.tabs.reload).toHaveBeenCalledWith(TAB);
  api.tabs.onUpdated.heard[0]?.(TAB, { status: 'complete' }, { url: `${SHOP}/` });
  api.tabs.onUpdated.heard[0]?.(TAB, { status: 'loading' }, {});
  api.runtime.onStartup.heard[0]?.();
  api.runtime.onInstalled.heard[0]?.();
  await vi.waitFor(() => expect(api.storage.session.values.get('recording')).toMatchObject({ site: SHOP, tab: TAB }));
});

describe('the manifest', () => {
  const read = async () => JSON.parse(await readFile('packages/extension/public/manifest.json', 'utf8'));

  test('forbids every request and every script from elsewhere', async () => {
    const policy: string = (await read()).content_security_policy.extension_pages;
    const rules = new Map(policy.split('; ').map((rule) => [rule.split(' ')[0], rule.split(' ').slice(1).join(' ')]));
    expect(rules.get('connect-src')).toBe("'none'");
    expect(rules.get('default-src')).toBe("'none'");
    expect(rules.get('script-src')).toBe("'self'");
    expect(rules.get('style-src')).toBe("'self'");
    expect(policy).not.toMatch(/unsafe|https?:|\*/);
  });

  test('asks for four permissions and for no site when it is installed', async () => {
    const manifest = await read();
    expect(manifest.permissions).toEqual(['activeTab', 'scripting', 'sidePanel', 'storage']);
    expect(manifest).not.toHaveProperty('host_permissions');
    expect(manifest).not.toHaveProperty('content_scripts');
    expect(manifest).not.toHaveProperty('web_accessible_resources');
    expect(manifest).not.toHaveProperty('externally_connectable');
  });
});

test('nothing that is put on a page presses, types, sends or writes there', async () => {
  const names = ['main', 'follow', 'frames', 'hidden'];
  const sources = names.map((name) => readFile(`packages/extension/src/content/${name}.ts`, 'utf8'));
  for (const source of await Promise.all(sources))
    expect(source).not.toMatch(
      /\.click\(|dispatchEvent|\.submit\(|\.value\s*=|innerHTML|append|fetch\(|XMLHttp|WebSocket/,
    );
});

describe('the zip', () => {
  const files = [
    { name: 'worker.js', data: Buffer.from('work') },
    { name: 'icons/16.png', data: Buffer.from('picture') },
  ];
  test('is the same whatever order the files come in', () => {
    expect(zip(files).equals(zip([...files].reverse()))).toBe(true);
  });

  test('has every file as it is, with the listing at the end', () => {
    const bytes = zip(files);
    expect(bytes.subarray(0, 4).toString('latin1')).toBe('PK\u0003\u0004');
    const end = bytes.length - 22;
    expect(bytes.readUInt32LE(end)).toBe(0x06054b50);
    expect(bytes.readUInt16LE(end + 10)).toBe(2);
    const listing = bytes.readUInt32LE(end + 16);
    expect(bytes.readUInt32LE(listing)).toBe(0x02014b50);
    const first = bytes.readUInt16LE(listing + 28);
    expect(bytes.subarray(listing + 46, listing + 46 + first).toString()).toBe('icons/16.png');
    // The number every reader checks the bytes with, as published for this word.
    expect(zip([{ name: 'a', data: Buffer.from('123456789') }]).readUInt32LE(14)).toBe(0xcbf43926);
  });
});
