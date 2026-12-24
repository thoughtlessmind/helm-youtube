import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { storage } from 'wxt/utils/storage';
import { serveLocks } from '../src/lib/locked';

/**
 * Each context (a YouTube tab, the popup) loads its own copy of `locked`, like in Chrome; only storage
 * and the service worker are shared. A tab has no `browser.tabs`, so it goes through the worker.
 */
async function context(kind: 'tab' | 'popup') {
  vi.resetModules();
  const browser = Object.create(fakeBrowser, {
    tabs: { value: kind === 'tab' ? undefined : fakeBrowser.tabs },
    runtime: { value: { connect } },
  });
  vi.doMock('wxt/browser', () => ({ browser }));
  const { locked } = await import('../src/lib/locked');
  return {
    locked,
    add: (id: string) =>
      locked(async () => {
        const list = await read();
        await new Promise((r) => setTimeout(r, 1)); // a slow read makes any overlap certain
        await storage.setItem('local:helm:test', [...list, id]);
      }),
  };
}
const read = async () => (await storage.getItem<string[]>('local:helm:test')) ?? [];

let onConnect: ((port: unknown) => void) | undefined;
let openPorts: { disconnect(): void }[] = [];

/** Two ends of a `runtime.connect` port; closing one end tells the other. */
function connect({ name }: { name: string }) {
  const end = () => {
    const message: ((m: unknown) => void)[] = [];
    const close: (() => void)[] = [];
    return { message, close, onMessage: { addListener: (f: never) => message.push(f) }, onDisconnect: { addListener: (f: never) => close.push(f) } };
  };
  const [tab, sw] = [end(), end()];
  const link = (me: typeof tab, other: typeof tab) => ({
    name,
    onMessage: me.onMessage,
    onDisconnect: me.onDisconnect,
    postMessage: (m: unknown) => queueMicrotask(() => other.message.forEach((f) => f(m))),
    disconnect: () => queueMicrotask(() => other.close.forEach((f) => f())),
  });
  const port = link(tab, sw);
  openPorts.push(port);
  queueMicrotask(() => onConnect?.(link(sw, tab)));
  return port;
}

beforeEach(() => {
  fakeBrowser.reset();
  openPorts = [];
  vi.spyOn(fakeBrowser.runtime.onConnect, 'addListener').mockImplementation(((f: never) => (onConnect = f)) as never);
  serveLocks();
});
afterEach(() => vi.useRealTimers());

describe('locked', () => {
  it('keeps every change made at once in two tabs and the popup', async () => {
    const contexts = [await context('tab'), await context('tab'), await context('popup')];
    await Promise.all([1, 2, 3].flatMap((round) => contexts.map((c, i) => c.add(`${i}-${round}`))));
    expect((await read()).sort()).toEqual(['0-1', '0-2', '0-3', '1-1', '1-2', '1-3', '2-1', '2-2', '2-3']);
    expect(openPorts).toHaveLength(6) /* the two tabs' */;
  });

  it('goes on after a tab closes in the middle of a change', async () => {
    const [closing, other] = [await context('tab'), await context('tab')];
    void closing.locked(() => new Promise(() => {}));
    await vi.waitFor(() => expect(openPorts).toHaveLength(1));
    const added = other.add('b');
    await vi.waitFor(() => expect(openPorts).toHaveLength(2));
    openPorts[0].disconnect();
    await added;
    expect(await read()).toEqual(['b']);
  });

  it('goes on after a change fails', async () => {
    const popup = await context('popup');
    await expect(popup.locked(() => Promise.reject(new Error('full')))).rejects.toThrow('full');
    await popup.add('a');
    expect(await read()).toEqual(['a']);
  });

  it('still saves, in order, when the service worker never answers', async () => {
    onConnect = undefined;
    const tab = await context('tab');
    vi.useFakeTimers();
    const both = Promise.all([tab.add('a'), tab.add('b')]);
    await vi.advanceTimersByTimeAsync(7000);
    await both;
    expect(await read()).toEqual(['a', 'b']);
  });
});
